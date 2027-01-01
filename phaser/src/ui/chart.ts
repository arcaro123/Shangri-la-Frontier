import {parseSeed,seeds,TILE,isCompact,mapVariant,type MapVariant,type Point,type Region} from '../world/region';
import styles from './chart.css?inline';
import {translate} from './preferences';
import {Tiles} from '../physics/tiles';
import {inSecret} from '../world/secret-room';
import type {HoistState} from '../world/guild-hoist';
import {chartShape,chartStrokeWidths,clampChartCenter,overviewFrame,separatePin,type Edge,type Zone} from './chart-shape';

type Controls={stoneBlocksExit?:boolean;
  campaign?:boolean;
  close:()=>void;
  travel:(id:number,seed:number,variant:MapVariant)=>void;
  cleared:Set<number>;
  hasExitKey?:boolean;
  radius?:number;
};
const biomes=['Les Profunditats','Les Mines Oblidades','El Pantà Fosc','Les Coves de Gel',
  'Les Coves de Cristall','El Camí cap a la Llum','La Fortalesa Carmesina','La Ciutat Enfonsada'];
type Symbol='player'|'entry'|'locked'|'exit'|'chest'|'opened'|'bench'|'pillars'|'pillarsUsed'|'hoistClosed'|'hoistOpen';
const symbols:Record<Symbol,[string,string,string]>={
  player:['Tu','#87f4b8','M0 -7L6 6L0 3L-6 6Z'],
  entry:['Porta d’entrada','#a2cbb1','M-6 -6V6H6M-3 0H6L2 -4M6 0L2 4'],
  locked:['Porta del següent nivell · Tancada','#ffc574','M-5 6V-1L0 -6L5 -1V6ZM-2 0L2 4M2 0L-2 4'],
  exit:['Porta del següent nivell · Oberta','#71e2c1','M-6 6V-1L0 -6L6 -1V6M-3 1H3L1 -1M3 1L1 3'],
  chest:['Cofre tancat','#f7cd6f','M-6 -4H6V5H-6ZM-6 0H6M0 -1V2'],
  opened:['Cofre obert','#b1a38f','M-6 0H6V5H-6ZM-6 0L-8 -5H4L6 0'],
  pillars:['Pilars d’armes','#d5dbf5','M-6 5H6M-5 5V0M0 5V-5M5 5V0M-2 -3L0 -5L2 -3'],
  pillarsUsed:['Pilars esgotats','#a5a9b5','M-6 5H6M-5 5V0M0 5V-2M5 5V0'],
  hoistClosed:['Muntacàrregues dels gremis · Barrat','#d6ae88','M-5 5V-5H5V5ZM-2 -2L2 2M2 -2L-2 2'],
  hoistOpen:['Muntacàrregues dels gremis · Obert','#b4c6ff','M-5 5V-5H5V5M0 -3V3M-2 -1L0 -3L2 -1M-2 1L0 3L2 1'],
  bench:['Foguera','#ffa25e','M-6 4L-4 -1L-2 1L1 -7L5 -2L6 4L0 6Z'],
};
type Marker={kind:Symbol;x:number;y:number};
const order=Object.keys(symbols) as Symbol[];
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi));
const passable=(tile:string)=>tile!==undefined&&tile!=='#';

export class Chart{
  private readonly fog:Uint8Array;
  private readonly tiles:Tiles;
  private doorSeen=false;
  private total=0;
  private explored=0;
  private previous='';
  private revision=0;
  get version(){return this.revision}
  private secrets=-1;
  constructor(readonly r:Region,private readonly hoist?:()=>{ends:[Point,Point];state:HoistState}|undefined){
    this.fog=new Uint8Array(r.w*r.h);
    this.tiles=new Tiles(r.grid,TILE);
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
  restore(rows:string[],exitDiscovered=false){
    let changed=!this.doorSeen&&exitDiscovered;
    this.doorSeen||=exitDiscovered;
    for(let y=0;y<Math.min(this.r.h,rows.length);y++){
      const row=rows[y];
      for(let x=0;x<this.r.w;x++){
        const nibble=Number.parseInt(row[row.length-1-(x>>2)],16)||0;
        const key=y*this.r.w+x;
        if(!this.fog[key]&&(nibble&(1<<(x%4)))){
          changed=true;
          this.fog[key]=1;
          if(passable(this.r.grid[y][x]))this.explored++;
        }
      }
    }
    if(changed)this.revision++;
  }
  get exitDiscovered(){return this.doorSeen}
  get percent(){return this.explored>=this.total&&this.total>0?100:Math.min(99,Math.round(100*this.explored/Math.max(1,this.total)))}
  seen(tx:number,ty:number){
    return tx>=0&&tx<this.r.w&&ty>=0&&ty<this.r.h&&!!this.fog[ty*this.r.w+tx];
  }
  /** vortex_fast.spans uses an ellipse twice as wide as it is high. A new
   * secret may be discovered even without the player leaving their tile. */
  reveal(x:number,y:number,found:Set<number>,radius=14,stoneBlocksExit=false){
    const r=this.r,tx=Math.floor(x/TILE),ty=Math.floor(y/TILE),cell=tx+':'+ty+':'+radius;
    // Only the player's approach counts. Survey effects can reveal terrain
    // nearby, but do not reveal the exit through walls or from afar.
    const [exitX,floor]=r.portal,exitY=floor-28;
    if(!stoneBlocksExit&&!this.doorSeen&&r.id>=0&&Math.abs(exitX-x)<=TILE*5&&Math.abs(exitY-y)<=TILE*2&&
      !this.tiles.solid(exitX,exitY)&&this.tiles.clear(x,y,exitX,exitY))this.doorSeen=true;
    if(cell===this.previous&&this.secrets===found.size)return;
    this.previous=cell;this.secrets=found.size;
    this.survey(x,y,found,radius,true);
  }
  revealArea(x:number,y:number,found:Set<number>,radius:number){this.survey(x,y,found,radius,false)}
  private survey(x:number,y:number,found:Set<number>,radius:number,followCorridors:boolean){
    const r=this.r,tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);
    const hidden=r.secrets.filter((_,i)=>!found.has(i));
    const lo=Math.max(0,tx-radius*2),hi=Math.min(r.w-1,tx+radius*2);
    const top=Math.max(0,ty-radius),bottom=Math.min(r.h-1,ty+radius);
    let changed=false;
    const canReveal=(col:number,row:number)=>row>=top&&row<=bottom&&col>=lo&&col<=hi&&
      (col-tx)**2/4+(row-ty)**2<=radius**2&&!hidden.some(s=>inSecret(s,col,row));
    const reveal=(col:number,row:number)=>{
      const key=row*r.w+col;
      if(this.fog[key])return;
      this.fog[key]=1;changed=true;
      if(passable(r.grid[row][col]))this.explored++;
    };
    if(followCorridors){
      // A wall can be recorded from the near side. Do not copy the room on
      // its far side unless the surveyed air actually connects around it.
      const stride=hi-lo+1;
      if(stride<=0||bottom<top||!canReveal(tx,ty))return;
      const used=new Uint8Array(stride*(bottom-top+1));
      const todo:number[]=[];
      const add=(col:number,row:number)=>{
        if(!canReveal(col,row))return;
        const n=(row-top)*stride+col-lo;
        if(used[n])return;
        used[n]=1;
        reveal(col,row);
        if(passable(r.grid[row][col]))todo.push(n);
      };
      add(tx,ty);
      for(let i=0;i<todo.length;i++){
        const n=todo[i],col=lo+n%stride,row=top+Math.floor(n/stride);
        add(col-1,row);add(col+1,row);add(col,row-1);add(col,row+1);
      }
    }else{
      // A deliberate survey effect still marks its footprint, but cannot
      // reveal an exit or any undiscovered secret chamber.
      for(let row=top;row<=bottom;row++)for(let col=lo;col<=hi;col++)
        if(canReveal(col,row))reveal(col,row);
    }
    if(changed)this.revision++;
  }
  markers(x:number,y:number,cleared:Set<number>,hasExitKey=false){
    const r=this.r,all:Marker[]=[{kind:'player',x:x/TILE,y:y/TILE}];
    const add=(kind:Symbol,px:number,py:number)=>{
      if(this.seen(Math.floor(px/TILE),Math.floor(py/TILE)))all.push({kind,x:px/TILE,y:py/TILE});
    };
    add('entry',r.start[0],r.start[1]-24);
    const locked=!!r.exitKey&&!hasExitKey||r.objects.some((o,i)=>o.kind==='boss'&&!cleared.has(i));
    if(r.id>=0&&this.doorSeen)all.push({kind:locked?'locked':'exit',x:r.portal[0]/TILE,y:(r.portal[1]-24)/TILE});
    r.objects.forEach((o,i)=>{
      if(o.kind==='bench')add('bench',o.x,o.y-16);
      const pillars=o.reward?.pillars;
      if(pillars)add(cleared.has(i)?'pillarsUsed':'pillars',pillars.xs[1],pillars.y-16);
      else if(o.kind==='chest')add(cleared.has(i)?'opened':'chest',o.x,o.y-16);
    });
    const lift=this.hoist?.();
    lift?.ends.forEach(([px,py],i)=>{
      if(lift.state.seen&(1<<i))add(lift.state.open?'hoistOpen':'hoistClosed',px,py-28);
    });
    return all.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind));
  }

  private symbolLabel(kind:Symbol){
    if(this.r.kingPassage&&(kind==='locked'||kind==='exit'))return 'Sortida de la cova';
    if(!this.r.next.length&&(kind==='locked'||kind==='exit'))
      return kind==='locked'?'Porta final · Tancada':'Porta final · Oberta';
    return symbols[kind][0];
  }

  open(x:number,y:number,found:Set<number>,options:Controls){
    this.reveal(x,y,found,options.radius,options.stoneBlocksExit);
    const r=this.r,marks=this.markers(x,y,options.cleared,options.hasExitKey);
    const zones=marks.flatMap((m):Zone[]=>m.kind==='bench'||m.kind==='locked'||m.kind==='exit'?
      [{x:m.x,y:m.y,rx:5,ry:4,type:m.kind==='bench'?'haven':'exit'}]:[]);
    const map=chartShape(r,(x,y)=>this.seen(x,y),zones);
    const door=marks.find(m=>m.kind==='locked'||m.kind==='exit');
    const bounds=door&&map.bounds?{
      x0:Math.min(map.bounds.x0,door.x-4),y0:Math.min(map.bounds.y0,door.y-3),
      x1:Math.max(map.bounds.x1,door.x+4),y1:Math.max(map.bounds.y1,door.y+3)
    }:map.bounds;
    const rects=(edges:Edge[])=>{const p=new Path2D();for(const [x,y,a,b] of edges)p.rect(x,y,a-x,b-y);return p};
    const lines=(edges:Edge[])=>{const p=new Path2D();for(const [x,y,a,b] of edges){p.moveTo(x,y);p.lineTo(a,b)}return p};
    const colors=['#4c657d','#806553','#526e57','#587b97','#70638f','#8a6956','#865463','#477584'];
    const fills=[[r.biomeRooms?colors[r.id]??'#4c6872':'#4c6872',rects(map.fills.route)],['#86633b',rects(map.fills.haven)],
      ['#825258',rects(map.fills.danger)],['#3e665f',rects(map.fills.exit)]] as const;
    const walls=lines(map.walls),decks=lines(map.decks),frontier=lines(map.frontier);
    const glyphs=new Map(order.map(key=>[key,new Path2D(symbols[key][2])]));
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
        <div class="atlas-tools"><div class="zoom">
          <button aria-label="Redueix" title="Redueix (2)">−</button><output></output><button aria-label="Amplia" title="Amplia (1)">+</button>
          <button class="overview" title="Enquadra tot el terreny explorat (0)">Tot el mapa</button>
          <button class="center" title="Centra el mapa al personatge (3)">On soc?</button>
          <button class="exit-center" title="Centra el mapa a la sortida">Sortida</button>
        </div><div class="how">Arrossega per moure · Roda per ampliar</div></div>
        <div class="atlas-sheet"><canvas tabindex="0" role="img" aria-label="Sales i passadissos explorats"></canvas></div>
      </div>
      <div class="legend"></div>
      <footer>
        <label>Bioma<select aria-label="Bioma"></select></label>
        <label>Mapa<select aria-label="Mapa del bioma"><option value="1">Mapa 1</option><option value="2">Mapa 2</option></select></label>
        <label>Llavor<input aria-label="Llavor" list="vx-seeds" inputmode="numeric" autocomplete="off" spellcheck="false" required></label>
        <datalist id="vx-seeds"></datalist>
        <button class="randomize" title="Tria una llavor aleatòria">A l’atzar</button>
        <button class="travel" title="Comença una exploració nova">Explora</button>
      </footer>`;
    const get=<T extends HTMLElement=HTMLElement>(s:string)=>dialog.querySelector<T>(s)!;
    if(options.campaign)get('footer').style.display='none';
    get('h2').textContent=r.name;
    const variant=get<HTMLSelectElement>('[aria-label="Mapa del bioma"]');
    variant.value=String(mapVariant(r.routeLayout));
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
      const [,color,path]=symbols[kind],label=this.symbolLabel(kind),item=document.createElement('span');
      item.innerHTML=`<svg aria-hidden="true" viewBox="-9 -9 18 18"><path stroke="${color}" fill="${kind==='player'||kind==='bench'?color:'none'}" stroke-width="1.7" stroke-linejoin="round" d="${path}"/></svg>${label}`;
      legend.append(item);
    }
    const canvas=get<HTMLCanvasElement>('canvas'),ctx=canvas.getContext('2d')!;
    const out=get('output'),minus=get<HTMLButtonElement>('.zoom button'),plus=get<HTMLButtonElement>('.zoom button:nth-child(3)');
    const tileX=x/TILE,tileY=y/TILE;
    let cx=tileX,cy=tileY,z=0,scale=1,fit=true,local=false,drag:Point|undefined;
    const symbolLabel=(kind:Symbol)=>this.symbolLabel(kind);
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h)return;
      const ratio=Math.min(2,window.devicePixelRatio||1);
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
      ctx.scale(ratio,ratio);ctx.imageSmoothingEnabled=false;
      const frame=overviewFrame(w,h,bounds,[tileX,tileY]);
      if(fit){cx=frame.x;cy=frame.y}
      // A focused pin needs the surrounding corridor to be readable even
      // when the overview spans several hundred tiles.
      const localScale=Math.max(5,Math.min(10,w/55,h/35));
      scale=local?Math.max(frame.scale*2,localScale)*2**(z-1):frame.scale*2**z;
      [cx,cy]=clampChartCenter([cx,cy],bounds,[tileX,tileY]);
      const left=w/2-cx*scale,top=h/2-cy*scale;
      ctx.save();ctx.translate(left,top);ctx.scale(scale,scale);
      for(const [color,path] of fills){ctx.fillStyle=color;ctx.fill(path)}
      const stroke=(path:Path2D,color:string,width:number)=>{ctx.strokeStyle=color;ctx.lineWidth=width/scale;ctx.stroke(path)};
      ctx.lineCap='square';ctx.lineJoin='miter';
      const widths=chartStrokeWidths(scale);
      stroke(decks,'#a9baceb8',widths.deck);
      stroke(walls,'#121b1cdb',widths.outer);
      stroke(walls,'#ead1a8',widths.wall);
      ctx.lineCap='butt';
      stroke(frontier,'#8faebf85',widths.edge);
      ctx.restore();
      const occupied:Point[]=[];
      const labels:{x:number;y:number;label:string;color:string}[]=[];
      const priority=(m:Marker)=>m.kind==='player'?0:m.kind==='locked'||m.kind==='exit'?1:m.kind==='hoistClosed'||m.kind==='hoistOpen'?2:3;
      for(const mark of [...marks].sort((a,b)=>priority(a)-priority(b))){
        const door=mark.kind==='locked'||mark.kind==='exit';
        const hoist=mark.kind==='hoistClosed'||mark.kind==='hoistOpen';
        const anchorX=left+mark.x*scale,anchorY=top+mark.y*scale;
        if(anchorX<0||anchorX>w||anchorY<0||anchorY>h)continue;
        const placed=separatePin([anchorX,anchorY],occupied,w,h,door||hoist||mark.kind==='player');
        if(!placed)continue;
        const [px,py]=placed;
        occupied.push([px,py]);
        const [,color]=symbols[mark.kind],label=symbolLabel(mark.kind);
        if(px!==anchorX||py!==anchorY){
          ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=1;
          ctx.moveTo(anchorX,anchorY);ctx.lineTo(px,py);ctx.stroke();
          ctx.fillStyle=color;ctx.fillRect(anchorX-1,anchorY-1,3,3);
        }
        ctx.save();ctx.translate(px,py);
        if(mark.kind==='player'){ctx.shadowBlur=14;ctx.shadowColor=color;ctx.scale(1.25,1.25)}
        ctx.beginPath();ctx.fillStyle='#141b1e';ctx.arc(0,0,8.5,0,2*Math.PI);ctx.fill();
        ctx.shadowBlur=0;ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.lineJoin='round';
        const glyph=glyphs.get(mark.kind)!;
        if(mark.kind==='player'||mark.kind==='bench'){ctx.fillStyle=color;ctx.fill(glyph)}
        ctx.stroke(glyph);
        ctx.restore();
        if(mark.kind==='player'||door||z>=1)labels.push({x:px,y:py,label,color});
      }
      ctx.font='600 12px system-ui';ctx.textAlign='center';
      const textBoxes:{x:number;y:number;w:number;h:number}[]=[];
      for(const l of labels){
        const width=ctx.measureText(l.label).width+14,lh=19;
        if(width>w-8)continue;
        const x=clamp(l.x-width/2,4,w-width-4);
        for(const y of [l.y-34,l.y+15]){
          if(y<3||y+lh>h-3||occupied.some(([a,b])=>a+11>x&&a-11<x+width&&b+11>y&&b-11<y+lh)||
            textBoxes.some(p=>x<p.x+p.w+4&&x+width+4>p.x&&y<p.y+p.h+4&&y+lh+4>p.y))continue;
          ctx.fillStyle='#141b1eee';ctx.fillRect(x,y,width,lh);
          ctx.fillStyle=l.color;ctx.fillText(l.label,x+width/2,y+14);
          textBoxes.push({x,y,w:width,h:lh});break;
        }
      }
      out.textContent=z===0?'Vista general':Math.round(10*scale/frame.scale)/10+'×';minus.disabled=z===0;plus.disabled=z===3;
    }
    function zoom(delta:number){
      z=clamp(z+delta,0,3);
      if(!z){fit=true;local=false}
      else fit=false;
      draw();
    }
    function overview(){z=0;fit=true;local=false;draw()}
    function focusAt(x:number,y:number){cx=x;cy=y;z=1;fit=false;local=true;draw()}
    function center(){focusAt(tileX,tileY)}
    const exitCenter=get<HTMLButtonElement>('.exit-center');
    exitCenter.hidden=!door;
    exitCenter.onclick=()=>{if(door)focusAt(door.x,door.y)};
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
      if(ev.key==='Escape'||(ev.target!==seed&&!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&translate(ev.code)==='KeyQ')){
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
    dialog.onclose=()=>{observer.disconnect();dialog.remove();finish()};
    document.body.append(dialog);dialog.showModal();observer.observe(canvas);canvas.focus();draw();
  }
}
