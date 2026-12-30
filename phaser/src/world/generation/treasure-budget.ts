import {inSecret as hiddenRoom} from '../secret-room';
import type {Landmark,Region} from '../region';
import {WorldRandom} from './random';
import {px, type Room} from './room';

type Place={x:number;y:number;difficult:boolean;object?:Landmark};
/** Keep old object ordinals: opened chest IDs and guarded vault indices in
 * older checkpoints must still refer to the same objects. */
export function treasureBudget(room:Room,r:Region,stage?:number){
  const max=stage===undefined?7:stage===0?2:stage===4&&!r.next.length?2:1;
  // Before the fork there are two early treasure types, then one per
  // stage. The optional long route splits the last two across two biomes.
  const emberSlots=stage===undefined?2:stage===1||stage===3?1:0;
  const curseAllowed=stage===undefined||stage===1||stage===3;
  const rando=new WorldRandom(r.seed*6779+(r.id+1)*10181);
  const enemies=r.enemies;
  const nearby=(x:number,y:number,xx:number,yy:number,w:number,h:number)=>Math.abs(x-xx)<w&&Math.abs(y-yy)<h;
  const inSecret=(x:number,y:number)=>r.secrets.some(s=>(s.areas??[s.bounds]).some(([a,b,w,h])=>
    x>=(a-1)*32&&x<=(a+w+1)*32&&y>=(b-1)*32&&y<=(b+h+1)*32));
  const legacy=r.objects.filter(o=>o.kind==='chest'&&!o.reward?.pillars&&o.reward?.vault_guard===undefined&&!o.reward?.vortex_annex&&!r.secrets.some(s=>hiddenRoom(s,o.x/32,(o.y-1)/32)));
  const blockers=r.objects.filter(o=>!legacy.includes(o));
  const points=[...r.features??[],...r.events??[],...r.sites??[]];
  const restricted=(x:number,y:number)=>inSecret(x,y)||room.nearShaft(x,y,96)||
    nearby(x,y,...r.start,135,90)||nearby(x,y,...r.portal,135,90)||
    !!(r.exitKey&&nearby(x,y,r.exitKey.x,r.exitKey.y,115,90))||
    blockers.some(o=>o.reward?.pillars
      ?o.reward.pillars.xs.some(xx=>nearby(x,y,xx,o.reward!.pillars!.y,100,80))
      :o.kind==='boss'||o.kind==='ambush'
        ?x>=(o.left??o.x)-85&&x<=(o.right??o.x)+85&&y>(o.ceiling??o.y-190)-12&&y<o.y+75
        :nearby(x,y,o.x,o.y,85,85))||
    points.some(o=>nearby(x,y,o.x,o.y,84,66))||
    !!r.mainHazard?.ys.some((yy,i)=>nearby(x,y,r.mainHazard!.start+r.mainHazard!.dir*i*32,yy,74,98));
  const native:Place[]=[];
  for(const s of room.paths)for(let i=3;i<s.cols.length-3;i++){
    const col=s.cols[i],f=s.floors[i],x=px(col),y=f*32;
    if(room.flat(col,f,1)&&!restricted(x,y))native.push({x,y,difficult:s.optional});
  }
  const eligible=legacy.filter(o=>!restricted(o.x,o.y)&&room.flat(Math.floor(o.x/32),o.y/32,1))
    .map(o=>({x:o.x,y:o.y,object:o,difficult:!!(o.reward?.vortex_gallery||native.some(n=>n.difficult&&nearby(o.x,o.y,n.x,n.y,100,45)))}));
  const chosen:Place[]=[];
  const place=(p:Place,dx:number)=>!chosen.some(n=>nearby(p.x,p.y,n.x,n.y,dx,112));
  // Keep the existing cursed/guarded positions first, then spread in world X.
  eligible.sort((a,b)=>Number(curseAllowed&&!!b.object.reward?.curse)-Number(curseAllowed&&!!a.object.reward?.curse)||
    Number(emberSlots>0&&b.difficult)-Number(emberSlots>0&&a.difficult)||a.x-b.x);
  for(const p of eligible)if(chosen.length<max&&place(p,300))chosen.push(p);
  for(const limit of [300,250,200,155]){
    if(chosen.length>=max)break;
    const pool=rando.shuffle([...native]);
    while(chosen.length<max){
      let next:Place|undefined,score=-Infinity;
      for(const p of pool){
        if(!place(p,limit))continue;
        const spread=Math.min(1000,...chosen.map(n=>Math.abs(p.x-n.x)+.5*Math.abs(p.y-n.y)));
        const rating=spread+(p.difficult?80:0)-(enemies.some(e=>nearby(p.x,p.y,e.x,e.y,62,64))?130:0);
        if(rating>score){score=rating;next=p}
      }
      if(!next)break;
      chosen.push(next);
    }
  }
  if(chosen.length<max)for(const p of eligible)
    if(!chosen.includes(p)&&place(p,155)&&chosen.length<max)chosen.push(p);
  const used=new Set(chosen.flatMap(p=>p.object?[p.object]:[]));
  const empty=legacy.filter(o=>!used.has(o));
  for(const o of empty)o.kind='retired-cache';
  const bag=rando.shuffle(chosen.slice());
  // 4 weapons on one map in ten, 5 in the rest: exactly 70% in expectation.
  const weaponCount=rando.random()<.1?4:5;
  const bonuses=new Set(bag.filter(p=>p.difficult).slice(0,emberSlots));
  for(const [i,p] of bag.entries()){
    const o=p.object??empty.shift(),kind=(stage===undefined?i<weaponCount:rando.random()<.70)?'weapon':'skill';
    const id=rando.choice(kind==='weapon'?room.rules.weapons:room.rules.skills);
    const keepCurse=curseAllowed&&!!p.object?.reward?.curse,guard=p.object?.reward?.guard;
    const reward={kind,id,expeditionCache:true as const,...(keepCurse?{curse:true,guard}:{}),
      ...(bonuses.has(p)?{bonusEmbers:rando.int(85,145)+r.id*8}:{})};
    const item:Landmark={kind:'chest',x:p.x,y:p.y,id,name:room.rules.names[id]??'Cofre',reward};
    if(o)Object.assign(o,item);else {
      r.objects.push(item);
      r.extraCacheSlots=(r.extraCacheSlots??0)+1;
    }
  }
  // Existing floor props may not hide the newly chosen box.
  r.decor=r.decor.filter(([,x,y,where])=>where!=='floor'||!chosen.some(p=>nearby(p.x,p.y,x,y,48,44)));
}

/** One authored arena remains the usual case. Optional ambushes must never
 * conscript a main-route staircase, lift, or a tight side passage. */
export function ambushBudget(room:Room,r:Region,stage?:number){
  const first=r.objects.find(o=>o.kind==='ambush');
  if(!first||!first.wave?.length)return;
  if(stage!==undefined){
    const schedule=new WorldRandom(r.seed*51997+2711),amount=schedule.int(0,2);
    first.inactive=schedule.shuffle([0,1,2,3]).slice(0,amount).includes(stage)?undefined:true;
    return;
  }
  const rng=new WorldRandom(r.seed*31531+(r.id+1)*9151);
  const target=rng.random();
  if(target<.18){first.inactive=true;return}
  if(target>=.45)return;
  const near=(x:number,y:number,ox:number,oy:number,w:number,h:number)=>Math.abs(x-ox)<w&&Math.abs(y-oy)<h;
  const restricted=(x:number,y:number)=>{
    if(room.nearShaft(x,y,145)||near(x,y,...r.start,390,180)||near(x,y,...r.portal,390,180))return true;
    if(r.exitKey&&near(x,y,r.exitKey.x,r.exitKey.y,340,150))return true;
    if(r.mainHazard?.ys.some((yy,i)=>near(x,y,r.mainHazard!.start+r.mainHazard!.dir*i*32,yy,365,145)))return true;
    if(r.secrets.some(s=>(s.areas??[s.bounds]).some(([a,b,w,h])=>x>=(a-9)*32&&x<=(a+w+9)*32&&y>=(b-5)*32&&y<=(b+h+5)*32)))return true;
    return [...r.objects,...r.features??[],...r.events??[],...r.sites??[]]
      .some(o=>near(x,y,o.x,o.y,360+(('left' in o&&o.left!==undefined)?o.x-o.left:0),160));
  };
  for(const s of rng.shuffle(room.paths.filter(s=>s.optional)))for(let i=11;i<s.cols.length-11;i++){
    const col=s.cols[i],f=s.floors[i],x=px(col),y=f*32,half=7;
    if(restricted(x,y)||!room.flat(col,f,half))continue;
    // Open headroom and continuous walkable rock on both sides of the lock.
    if(!Array.from({length:half*2+1},(_,i)=>col-half+i).every(cx=>
      [1,2,3,4,5].every(n=>room.tile(cx,f-n)==='.')))continue;
    const wave=first.wave.slice(0,4).map((a,i)=>({...a,x:x+[-112,112,-146,146][i],y:y-Math.min(64,Math.max(0,first.y-a.y))}));
    const kind=rng.random()<.30?'skill':'weapon',id=rng.choice(kind==='skill'?room.rules.skills:room.rules.weapons);
    r.objects.push({kind:'ambush',x,y,left:x-half*32,right:x+half*32,ceiling:y-5*32,wave,reward:{kind,id},name:room.rules.names[id]??'Recompensa'});
    r.extraCacheSlots=(r.extraCacheSlots??0)+1;
    return;
  }
}
