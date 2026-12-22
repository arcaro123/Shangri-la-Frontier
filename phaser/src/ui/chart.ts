import {parseSeed,seeds,TILE,isCompact,type MapVariant,type Point,type Region,type Landmark} from '../world/region';
import styles from './chart.css?inline';
import {chartShape,overviewFrame,type Edge,type Zone} from './chart-shape';

type Controls={
  campaign?:boolean;
  close:()=>void;
  travel:(id:number,seed:number,variant:MapVariant)=>void;
  arena:()=>void;
  cleared:Set<number>;
};
const biomes=['Les Profunditats','Les Mines Oblidades','El Pantà Fosc','Les Coves de Gel',
  'Les Coves de Cristall','El Camí cap a la Llum','La Fortalesa Carmesina','La Ciutat Enfonsada'];
type Symbol=Landmark['kind']|'player'|'entry'|'secret'|'lift'|'climb'|'branch'|'ladder'|'locked';
const symbols:Record<Symbol,[string,string,string]>={
  player:['Tu','#87f4b8','M0 -7L6 6L0 3L-6 6Z'],
  boss:['Guardià','#f77170','M-7 -5L-3 -1L0 -7L3 -1L7 -5L5 5H-5Z'],
  portal:['Sortida','#6ed9f0','M-5 6V-1L0 -6L5 -1V6Z'],
  locked:['Porta tancada','#aab4c3','M-5 6V-1L0 -6L5 -1V6ZM-2 0L2 4M2 0L-2 4'],
  bench:['Foguera','#ffa25e','M-6 4L-4 -1L-2 1L1 -7L5 -2L6 4L0 6Z'],
  lift:['Ascensor','#b6d1ea','M-6 -7H6V7H-6ZM-3 -2L0 -5L3 -2M-3 2L0 5L3 2'],
  climb:['Pas de salt','#f4be81','M-7 6H2M-3 1H7M-7 -4H2M5 -4L7 -7L9 -4'],
  branch:['Bifurcació','#85efd6','M0 7V0L-6 -5M0 0L6 -5M-6 -1V-5H-2M2 -5H6V-1'],
  ladder:['Escala','#eabc8b','M-4 -7V7M4 -7V7M-4 -4H4M-4 0H4M-4 4H4'],
  chest:['Cofre','#f7cd6f','M-6 -4H6V5H-6ZM-6 0H6M0 -1V2'],
  secret:['Secret','#cea6ef','M0 -7L6 0L0 7L-6 0Z'],
  heart:['Vida','#ff899c','M0 6L-6 0Q-8 -8 0 -4Q8 -8 6 0Z'],
  lore:['Inscripció','#ddc695','M-4 6V-5Q0 -8 4 -5V6ZM-2 -2H2M-2 1H2'],
  ambush:['Emboscada','#ed9c73','M-5 -6L5 6M5 -6L-5 6M-6 3L-3 6M3 6L6 3'],
  entry:['Entrada','#a2cbb1','M-6 -6V6H6M-3 0H6L2 -4M6 0L2 4'],
  trap:['Trampa','#f08f77','M0 -7L7 6H-7ZM0 -2V1M0 3V4']
};
type Marker={kind:Symbol;x:number;y:number;name?:string};
const order=Object.keys(symbols) as Symbol[];
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi));
const passable=(tile:string)=>tile==='.'||tile==='=';

export class Chart{
  private readonly fog:Uint8Array;
  private total=0;
  private explored=0;
  private previous=-1;
  private secrets=-1;
  constructor(readonly r:Region){
    this.fog=new Uint8Array(r.w*r.h);
    for(const row of r.grid)for(const tile of row)if(passable(tile))this.total++;
  }
  save(){
    const rows:string[]=[];
    for(let y=0;y<this.r.h;y++){
      const offset=y*this.r.w;
      let row='';
      for(let x=0;x<this.r.w;x+=4){
        let nibble=0;
        for(let i=0;i<4&&x+i<this.r.w;i++)nibble|=this.fog[offset+x+i]<<i;
        row=nibble.toString(16)+row;
      }
      rows.push(row.replace(/^0+(?=.)/,''));
    }
    return rows;
  }
  restore(rows:string[]){
    for(let y=0;y<Math.min(this.r.h,rows.length);y++){
      const row=rows[y];
      for(let x=0;x<this.r.w;x++){
        const key=y*this.r.w+x;
        if(!this.fog[key]&&(parseInt(row[row.length-1-(x>>2)],16)&(1<<(x%4)))){
          this.fog[key]=1;
          if(passable(this.r.grid[y][x]))this.explored++;
        }
      }
    }
  }
  get percent(){return Math.round(100*this.explored/Math.max(1,this.total))}
  seen(tx:number,ty:number){
    return tx>=0&&tx<this.r.w&&ty>=0&&ty<this.r.h&&!!this.fog[ty*this.r.w+tx];
  }
  /** vortex_fast.spans uses an ellipse twice as wide as it is high. A new
   * secret may be discovered even without the player leaving their tile. */
  reveal(x:number,y:number,found:Set<number>,radius=14){
    const r=this.r,tx=Math.floor(x/TILE),ty=Math.floor(y/TILE),cell=ty*r.w+tx;
    if(cell===this.previous&&this.secrets===found.size)return;
    this.previous=cell;this.secrets=found.size;
    this.revealArea(x,y,found,radius);
  }
  revealArea(x:number,y:number,found:Set<number>,radius:number){
    const r=this.r,tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);
    const hidden=r.secrets.filter((_,i)=>!found.has(i));
    for(let dy=-radius;dy<=radius;dy++){
      const row=ty+dy;
      if(row<0||row>=r.h)continue;
      const span=Math.floor(Math.sqrt(4*(radius*radius-dy*dy)));
      for(let col=Math.max(0,tx-span);col<=Math.min(r.w-1,tx+span);col++){
        const key=row*r.w+col;
        if(this.fog[key]||hidden.some(({bounds:[a,b,w,h]})=>col>=a&&col<a+w&&row>=b&&row<b+h))continue;
        this.fog[key]=1;
        if(passable(r.grid[row][col]))this.explored++;
      }
    }
  }
  markers(x:number,y:number,found:Set<number>,cleared:Set<number>){
    const r=this.r,all:Marker[]=[{kind:'player',x:x/TILE,y:y/TILE}];
    const add=(kind:Symbol,px:number,py:number,name?:string)=>{
      if(this.seen(Math.floor(px/TILE),Math.floor(py/TILE)))all.push({kind,x:px/TILE,y:py/TILE,...(name?{name}:{})});
    };
    add('entry',r.start[0],r.start[1]-24);
    const locked=r.objects.some((o,i)=>o.kind==='boss'&&!cleared.has(i));
    add(locked?'locked':'portal',r.portal[0],r.portal[1]-24);
    r.objects.forEach((o,i)=>{
      if(o.kind!=='portal'&&(o.kind==='bench'||!cleared.has(i)))add(o.kind,o.x,o.y-16);
    });
    for(const o of r.features??[])if(o.effect==='event'||o.kind==='cart')add(o.kind==='cart'?'lift':'lore',o.x,o.y-18);
    for(const l of r.lifts)for(const stop of l.stops)add(l.ladder?'ladder':'lift',l.x,stop-16);
    for(const b of r.branches??[])for(const [x,y] of b.ends)add('branch',(x+.5)*TILE,y*TILE-16,b.name);
    for(const l of r.climbs??[])for(const stop of [l.high,l.low])add('climb',l.x,stop-16);
    r.secrets.forEach(({mouth:[a,b]},i)=>{if(found.has(i))add('secret',(a+.5)*TILE,(b-.5)*TILE)});
    return all.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind));
  }


  open(x:number,y:number,found:Set<number>,options:Controls){
    this.reveal(x,y,found);
    const r=this.r,marks=this.markers(x,y,found,options.cleared);
    const zones=marks.flatMap((m):Zone[]=>{
      const type=m.kind==='boss'||m.kind==='ambush'?'danger':m.kind==='bench'?'haven':m.kind==='portal'||m.kind==='locked'?'exit':null;
      return type?[{x:m.x,y:m.y,rx:type==='danger'?9:5,ry:4,type}]:[];
    });
    const map=chartShape(r,(x,y)=>this.seen(x,y),zones);
    const rects=(edges:Edge[])=>{const p=new Path2D();for(const [x,y,a,b] of edges)p.rect(x,y,a-x,b-y);return p};
    const lines=(edges:Edge[])=>{const p=new Path2D();for(const [x,y,a,b] of edges){p.moveTo(x,y);p.lineTo(a,b)}return p};
    const fills=[['#354b95',rects(map.fills.route)],['#94621a',rects(map.fills.haven)],
      ['#8a3367',rects(map.fills.danger)],['#245f69',rects(map.fills.exit)]] as const;
    const walls=lines(map.walls),decks=lines(map.decks),frontier=lines(map.frontier),hazards=rects(map.hazards);
    const glyphs=new Map(order.map(key=>[key,new Path2D(symbols[key][2])]));
    const priority=['player','portal','locked','boss','bench','chest','secret','lift','heart','entry','ambush','branch','climb','ladder','lore','trap'] as Symbol[];
    marks.sort((a,b)=>priority.indexOf(a.kind)-priority.indexOf(b.kind));
    const dialog=document.createElement('dialog');
    dialog.className='vx-chart';
    dialog.setAttribute('aria-labelledby','vx-chart-title');
    dialog.innerHTML=`
      <style>${styles}</style>
      <header>
        <div class="plate"><small>Vortex · Cartografia</small><h2 id="vx-chart-title"></h2></div>
        <div class="survey"><strong>${this.percent}% explorat</strong><progress value="${this.explored}" max="${Math.max(1,this.total)}" aria-label="Exploració"></progress></div>
        <button class="leave"><kbd>Esc</kbd> Torna</button>
      </header>
      <div class="viewport">
        <canvas tabindex="0" role="img" aria-label="Sales i passadissos explorats"></canvas>
        <div class="zoom">
          <button aria-label="Redueix" title="Redueix (2)">−</button><output></output><button aria-label="Amplia" title="Amplia (1)">+</button>
          <button class="overview" title="Enquadra tot el terreny explorat (0)">Tot el mapa</button>
          <button class="center" title="Centra el mapa al personatge (3)">On soc?</button>
        </div>
        <div class="how">Arrossega per moure · Roda per ampliar</div>
      </div>
      <div class="legend"></div>
      <footer>
        <label>Bioma<select aria-label="Bioma"></select></label>
        <label>Mapa<select aria-label="Mapa del bioma"><option value="1">Mapa 1</option><option value="2">Mapa 2</option></select></label>
        <label>Llavor<input aria-label="Llavor" list="vx-seeds" inputmode="numeric" autocomplete="off" spellcheck="false" required></label>
        <datalist id="vx-seeds"></datalist>
        <button class="randomize" title="Tria una llavor aleatòria">A l’atzar</button>
        <button class="travel" title="Comença una exploració nova">Explora</button>
        <button class="arena">Sala de combat</button>
      </footer>`;
    const get=<T extends HTMLElement=HTMLElement>(s:string)=>dialog.querySelector<T>(s)!;
    if(options.campaign)get('footer').style.display='none';
    get('h2').textContent=r.name;
    const variant=get<HTMLSelectElement>('[aria-label="Mapa del bioma"]');
    variant.value=r.routeLayout==='compact-alt'?'2':'1';
    if(isCompact(r.routeLayout))get('.plate small').textContent='Vortex · Cartografia · Mapa '+variant.value;
    const level=get<HTMLSelectElement>('[aria-label="Bioma"]'),seed=get<HTMLInputElement>('[aria-label="Llavor"]');
    biomes.forEach((name,i)=>level.add(new Option(name,String(i))));
    const choices=get<HTMLDataListElement>('#vx-seeds');
    for(const n of seeds)choices.append(new Option(String(n),String(n)));
    seed.oninput=()=>seed.setCustomValidity('');
    get('.randomize').onclick=()=>{
      let value;
      do value=String(1+Math.floor(Math.random()*1_000_000));while(value===seed.value);
      seed.value=value;
      seed.setCustomValidity('');
      seed.focus();seed.select();
    };
    level.value=String(r.id);seed.value=String(r.seed);
    const legend=get('.legend');
    for(const kind of new Set(marks.map(m=>m.kind))){
      const [label,color,path]=symbols[kind],item=document.createElement('span');
      if(kind==='climb')item.title='Puja saltant de replà en replà. Mantén S o fletxa avall per baixar.';
      item.innerHTML=`<svg aria-hidden="true" viewBox="-9 -9 18 18"><path stroke="${color}" fill="${kind==='player'||kind==='bench'?color:'none'}" stroke-width="1.7" stroke-linejoin="round" d="${path}"/></svg>${label}`;
      legend.append(item);
    }
    const canvas=get<HTMLCanvasElement>('canvas'),ctx=canvas.getContext('2d')!;
    const out=get('output'),minus=get<HTMLButtonElement>('.zoom button'),plus=get<HTMLButtonElement>('.zoom button:nth-child(3)');
    const tileX=x/TILE,tileY=y/TILE;
    let cx=tileX,cy=tileY,z=0,scale=1,fit=true,drag:Point|undefined;
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const ratio=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      ctx.scale(ratio,ratio);ctx.imageSmoothingEnabled=false;
      const frame=overviewFrame(w,h,map.bounds,[tileX,tileY]);
      if(fit){cx=frame.x;cy=frame.y}
      scale=frame.scale*2**z;
      const left=w/2-cx*scale,top=h/2-cy*scale;
      ctx.save();ctx.translate(left,top);ctx.scale(scale,scale);
      for(const [color,path] of fills){ctx.fillStyle=color;ctx.fill(path)}
      ctx.fillStyle='#be6e67';ctx.fill(hazards);
      const stroke=(path:Path2D,color:string,width:number)=>{ctx.strokeStyle=color;ctx.lineWidth=width/scale;ctx.stroke(path)};
      ctx.lineCap='square';ctx.lineJoin='miter';
      stroke(decks,'#9bafe8b0',Math.min(2.2,scale*.55));
      stroke(walls,'#180f2ad0',4.4);
      stroke(walls,'#f1dfd2',2);
      ctx.lineCap='butt';
      stroke(frontier,'#8fa6ee60',1.25);
      ctx.restore();
      const occupied:Point[]=[];
      for(const mark of marks){
        const px=left+mark.x*scale,py=top+mark.y*scale;
        if(px<0||px>w||py<0||py>h||occupied.some(([a,b])=>(px-a)**2+(py-b)**2<289))continue;
        occupied.push([px,py]);
        const [title,color]=symbols[mark.kind],label=mark.name??title;
        ctx.save();ctx.translate(px,py);
        if(mark.kind==='player'){ctx.shadowBlur=14;ctx.shadowColor=color;ctx.scale(1.25,1.25)}
        ctx.beginPath();ctx.fillStyle='#0c1520';ctx.arc(0,0,8.5,0,2*Math.PI);ctx.fill();
        ctx.shadowBlur=0;ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.lineJoin='round';
        const glyph=glyphs.get(mark.kind)!;
        if(mark.kind==='player'||mark.kind==='bench'){ctx.fillStyle=color;ctx.fill(glyph)}
        ctx.stroke(glyph);
        ctx.restore();
        if((mark.kind==='player'||mark.kind==='portal'||mark.kind==='locked'||mark.kind==='boss'||z>=1)&&['player','boss','portal','locked','bench','secret','lift','climb','branch','chest'].includes(mark.kind)){
          ctx.font='600 12px system-ui';ctx.textAlign='center';
          const width=ctx.measureText(label).width+14;
          if(px>width/2&&px<w-width/2&&py>37&&!occupied.some(([a,b])=>Math.abs(a-px)<width/2+9&&Math.abs(b-py+25)<18)){
            ctx.fillStyle='#0c1520ee';ctx.fillRect(px-width/2,py-36,width,19);
            ctx.fillStyle=color;ctx.fillText(label,px,py-22);
          }
        }
      }
      out.textContent=z===0?'Vista general':2**z+'×';minus.disabled=z===0;plus.disabled=z===3;
    }
    function zoom(delta:number){
      z=clamp(z+delta,0,3);
      if(!z)fit=true;
      else fit=false;
      draw();
    }
    function overview(){z=0;fit=true;draw()}
    function center(){cx=tileX;cy=tileY;z=Math.max(1,z);fit=false;draw()}
    minus.onclick=()=>zoom(-1);plus.onclick=()=>zoom(1);get('.center').onclick=center;get('.overview').onclick=overview;
    canvas.onwheel=ev=>{ev.preventDefault();zoom(-Math.sign(ev.deltaY))};
    canvas.onpointerdown=ev=>{
      if(ev.button!==0)return;
      canvas.setPointerCapture(ev.pointerId);drag=[ev.clientX,ev.clientY];
    };
    canvas.onlostpointercapture=()=>{drag=undefined};
    canvas.onpointermove=ev=>{
      if(!drag)return;
      fit=false;cx-=(ev.clientX-drag[0])/scale;cy-=(ev.clientY-drag[1])/scale;
      drag=[ev.clientX,ev.clientY];draw();
    };
    dialog.onkeydown=ev=>{
      ev.stopPropagation();
      if(ev.key==='Escape'||ev.code==='KeyM'){
        ev.preventDefault();if(!ev.repeat)dialog.close();return;
      }
      if(ev.target===seed){
        if(ev.key==='Enter'){ev.preventDefault();get('.travel').click()}
        return;
      }
      if(ev.target instanceof HTMLSelectElement)return;
      const step=36/scale;
      switch(ev.key){
        case '1':case '+':case '=':zoom(1);break;
        case '2':case '-':zoom(-1);break;
        case '3':center();break;
        case '0':overview();break;
        case 'ArrowLeft':fit=false;cx-=step;draw();break;
        case 'ArrowRight':fit=false;cx+=step;draw();break;
        case 'ArrowUp':fit=false;cy-=step;draw();break;
        case 'ArrowDown':fit=false;cy+=step;draw();break;
        default:return;
      }
      ev.preventDefault();
    };
    const observer=new ResizeObserver(draw);
    let finish=options.close;
    get('.leave').onclick=()=>dialog.close();
    get('.travel').onclick=()=>{
      const next=parseSeed(seed.value.trim());
      if(next===undefined){
        seed.setCustomValidity('Escriu un nombre enter entre 0 i 4294967295.');
        seed.reportValidity();return;
      }
      finish=()=>options.travel(Number(level.value),next,variant.value==='2'?2:1);dialog.close();
    };
    get('.arena').onclick=()=>{finish=options.arena;dialog.close()};
    dialog.onclose=()=>{observer.disconnect();dialog.remove();finish()};
    document.body.append(dialog);dialog.showModal();observer.observe(canvas);canvas.focus();draw();
  }
}
