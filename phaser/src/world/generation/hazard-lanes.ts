import {TILE as T,type Region} from '../region';
import {px,type Room} from './room';
import {cartRailProfile} from '../cart-track';

/** Authored encounters on the true main route. The cart picks the longest
 * protected-free gallery with a supported grade where it fits and the boulder keeps its reachable refuge shelf. */
export function mainHazardLane(room:Room,r:Region){
  if(![1,6].includes(r.id)||!r.biomeRooms?.length)return;
  const cart=r.id===1,paths=room.paths.filter(p=>p.kind==='tunnel'&&!p.optional);
  const primary=Object.values(r.points).map(p=>p[0]),center=(Math.min(...primary)+Math.max(...primary))/2;
  const protectedAt=(col:number,row:number)=>{
    const x=px(col),y=row*T,near=(xx:number,yy:number,w:number,h:number)=>Math.abs(x-xx)<w&&Math.abs(y-yy)<h;
    if(near(...r.start,192,104)||near(...r.portal,192,104)||r.exitKey&&near(r.exitKey.x,r.exitKey.y,128,100)||room.nearShaft(x,y,120))return true;
    if(room.arenas.some(o=>x>=o.left!-100&&x<=o.right!+100&&y>=o.ceiling!-45&&y<=o.y+80))return true;
    if(r.objects.some(o=>!['boss','ambush'].includes(o.kind)&&near(o.x,o.y,o.kind==='bench'?140:64,86)))return true;
    if(r.secrets.some(s=>(s.areas??[s.bounds]).some(([a,b,w,h])=>col>=a-2&&col<=a+w+2&&row>=b-2&&row<=b+h+2)))return true;
    return [...(r.features??[]),...(r.events??[]),...(r.sites??[])].some(o=>near(o.x,o.y,78,94));
  };
  let best:{score:number;dir:number;col:number;end:number;ys:number[];rail?:number[];shelf?:{x:number;y:number}}|undefined;
  const free=(x:number,y:number)=>r.grid[y]?.[x]==='.';
  const corridorCells=new Map<number,boolean>();
  const open=(x:number,y:number)=>{
    const k=x+y*r.w,known=corridorCells.get(k);
    if(known!==undefined)return known;
    const valid=r.grid[y]?.[x]==='#'&&[1,2,3].every(d=>free(x,y-d))&&!protectedAt(x,y);
    corridorCells.set(k,valid);return valid;
  };
  for(const p of paths){
    for(let i=2;i<p.cols.length-2;i++){
      const origin=p.floors[i],col=p.cols[i];
      for(const dir of [1,-1]){
        const rows:number[]=[];
        for(let j=0;j<(cart?48:20);j++){
          const k=i+j*dir,c=p.cols[k],f=p.floors[k],prev=rows.at(-1);
          if(c===undefined||k<1||k>=p.cols.length-1||!open(c,f)||
            prev!==undefined&&(cart?Math.abs(f-prev)>1:f<prev||f>prev+1))break;
          rows.push(f);
        }
        if(rows.length<(cart?8:9)||!cart&&rows.at(-1)!<=origin)continue;
        let shelf:{x:number;y:number}|undefined;
        if(!cart){
          for(let k=rows.length-4;k>=4;k--){
            const c=col+k*dir,y=rows[k]-4;
            if(rows[k]<=origin||![-1,0,1].every(d=>[0,1,2].every(h=>free(c+d,y-h))))continue;
            shelf={x:px(c),y:y*T};break;
          }
          if(!shelf)continue;
        }
        const consider=(floors:number[])=>{
          const end=col+(floors.length-1)*dir,ys=floors.map(f=>f*T);
          const grades=new Set(floors).size>1&&cart;
          const mid=(col+end)/2;
          const score=cart?Math.abs(center-mid)*.045-floors.length-(grades?9:0):Math.abs(center-mid)*1.5-floors.length*.55;
          if(best&&score>=best.score)return;
          let rail:number[]|undefined;
          if(grades){
            if(floors.length<13||Math.max(...floors)-Math.min(...floors)>2||
              floors.slice(0,3).some(y=>y!==floors[0])||floors.slice(-3).some(y=>y!==floors.at(-1)))return;
            rail=cartRailProfile(px(col),px(end),ys);
            // Do not put wheels through a ledge or the car body through a
            // low ceiling. Lanes that fail this fall back to a flat gallery.
            for(let i=0;i<rail.length;i++){
              const x=px(col)+i*4*dir,y=rail[i];
              const floor=ys[Math.round(i*4/T)];
              if(floor-y>42||y>floor+.01)return;
              for(const dx of [-28,-14,0,14,28]){
                const c=Math.floor((x+dx)/T);
                for(let row=Math.floor((y-53)/T);row<=Math.floor((y-21)/T);row++)
                  if(!free(c,row))return;
              }
            }
          }
          if(!best||score<best.score)best={score,dir,col,end,ys,rail,shelf};
        };
        if(cart){
          const firstStep=rows.findIndex(y=>y!==origin);
          const flat=firstStep<0?rows:rows.slice(0,firstStep);
          if(flat.length>=8)consider(flat);
          // Trim a gallery where the last columns don't leave a flat landing.
          if(firstStep>=0)for(let length=rows.length;length>=13;length--)consider(rows.slice(0,length));
        }else consider(rows);
      }
    }
  }
  if(!best)return;
  const {col,end,ys,rail,dir,shelf}=best;
  if(shelf){
    const row=shelf.y/T,c=Math.floor(shelf.x/T);
    const line=r.grid[row];
    r.grid[row]=line.slice(0,c-1)+'==='+line.slice(c+2);
  }
  r.mainHazard={start:px(col),end:px(end),ys,dir,shelf,...(rail?{rail}:{})};
}
