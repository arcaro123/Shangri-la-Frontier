import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {startFree} from '../src/campaign/free';
import {Journey} from '../src/campaign/journey';
import {Legacy} from '../src/narrative/history';
import {ioraGallery} from '../src/narrative/iora-gallery';
import {residentSpeech} from '../src/sanctuary/conversation';
import {fromQuery} from '../src/classes/loadout';
import {check,restore,revive,snapshot} from '../src/saves/snapshot';
import {type Resources} from '../src/saves/migrate';
import {Chart} from '../src/ui/chart';
import {addBlackSun} from '../src/weapons/black-sun';
import {addGuardianArms} from '../src/weapons/guardian-arms';
import {Expedition,worldFixture} from '../src/world/expedition';
import {generateRegion} from '../src/world/generation';
import {discoverHoist,guildHoist} from '../src/world/guild-hoist';
import {biomeLayout,TILE,type MapVariant} from '../src/world/region';

const fixture=(key:string)=>JSON.parse(readFileSync('public/fixture/'+key+'.json','utf8'));
const rules=fixture('world/rules');
const c:Resources={rules,data:rules.campaign,book:fixture('home/home'),f:addBlackSun(addGuardianArms(fixture('fixture')))};
const q=new URLSearchParams({classe:'tanc',lliure:'1'});
function run(seed:number,variant:MapVariant,j=startFree(c,'tanc',seed),events?:ReturnType<typeof snapshot>['run']){
  const r=generateRegion(rules,1,seed,j,biomeLayout(variant),{events:events?.events});
  const g=new Expedition(worldFixture(fromQuery(c.f,q),r,q),r,'',j);
  const map=new Chart(r,()=>g.hoist?{ends:g.hoist,state:g.hoistState}:undefined);
  return {r,g,j,map};
}
const seeds=[17,31749,31750,31751,4294967295];
for(const variant of [1,2] as const)it('keeps secure landings for route '+variant,()=>{
  let found=0;
  for(const seed of seeds){
    const {r,g}=run(seed,variant),ends=g.hoist;
    if(!ends)continue;
    expect(ends).toEqual(guildHoist(r));
    found++;
    for(const [x,y] of ends){
      const p=g.arena.p;
      expect(g.arena.tiles.fits(p,x-p.w/2,y-p.h)).toBe(true);
      expect(['#','=']).toContain(r.grid[y/TILE]?.[Math.floor(x/TILE)]);
    }
    const without={...r,gallery:undefined};
    expect(guildHoist(without)).toBeUndefined();
    expect(guildHoist({...r,id:2})).toBeUndefined();
    const [foot,top]=ends;
    expect(foot[1]>top[1]+6*TILE).toBe(true);
  }
  expect(found).toBeGreaterThanOrEqual(3);
});

for(const variant of [1,2] as const)it('opens from the gallery only, preserves route '+variant+' progress and both discoveries',()=>{
  const seed=31750,{r,g,j,map}=run(seed,variant);
  expect(g.hoist).toBeDefined();
  const [foot,top]=g.hoist!,objects=r.objects.slice();
  const seen=new Set<number>();
  const draw=()=>map.reveal(g.arena.p.cx,g.arena.p.cy,seen);
  const markers=()=>map.markers(g.arena.p.cx,g.arena.p.cy,g.cleared,g.hasExitKey).filter(o=>o.kind.startsWith('hoist'));
  for(const [x,y] of g.hoist!)map.revealArea(x,y-28,seen,2);
  expect(markers()).toHaveLength(0);
  const previous=check(JSON.parse(JSON.stringify(snapshot(j,g,map))),c);
  expect(previous.run?.guildHoist).toBeUndefined();
  g.setPosition(foot);draw();discoverHoist(g);
  expect(markers()).toEqual([{kind:'hoistClosed',x:foot[0]/TILE,y:(foot[1]-28)/TILE}]);
  expect(g.use()).toBe(true);expect(g.hoistState.open).toBe(false);expect(g.arena.p.cx).toBe(foot[0]);
  g.setPosition(top);draw();discoverHoist(g);
  expect(g.prompt).toContain('allibera el fre');
  expect(g.use()).toBe(true);expect(g.arena.p.cx).toBe(top[0]);expect(g.notice).toContain('Placa d’Iora');
  expect(markers().every(o=>o.kind==='hoistOpen')).toBe(true);
  expect(g.use()).toBe(true);draw();
  expect(g.arena.p.cx).toBe(foot[0]);
  expect(g.use()).toBe(true);expect(g.arena.p.cx).toBe(top[0]);
  expect(g.departure).toBe(false);expect(g.cleared.size).toBe(0);
  expect(map.exitDiscovered).toBe(false);expect(r.objects).toEqual(objects);
  const saved=check(JSON.parse(JSON.stringify(snapshot(j,g,map))),c);
  expect(saved.run?.guildHoist).toEqual({open:true,seen:3});
  const recovered=run(seed,variant,revive(saved,c),saved.run);
  restore(recovered.g,saved.run!,recovered.map);
  expect(recovered.g.hoist).toEqual(g.hoist);
  expect(recovered.g.hoistState).toEqual({open:true,seen:3});
  expect(recovered.g.arena.p.cx).toBe(r.start[0]);
  restore(recovered.g,previous.run!,recovered.map);
  expect(recovered.g.hoistState).toEqual({open:false,seen:0});
});

it('allows climbing a real shaft to the station before it is unlocked',()=>{
  for(const variant of [1,2] as const){
    const {r,g}=run(31750,variant);
    const top=g.hoist![1],p=g.arena.p;
    const [col,low]=r.gallery!.landings.reduce((a,b)=>
      Math.abs((a[0]+.5)*TILE-top[0])<Math.abs((b[0]+.5)*TILE-top[0])?a:b);
    g.setPosition([(col+.5)*TILE,low*TILE]);
    let maxRise=0;
    for(let i=0;i<8&&p.y+p.h>top[1]+1;i++){
      const before=p.y+p.h;
      let doubled=false;
      for(let f=0;f<125;f++){
        // Keep horizontal input neutral inside the five-tile shaft.
        const second=!doubled&&f>0&&!p.ground&&p.vy>=-20;
        if(second)doubled=true;
        g.step(1/60,{held:new Set(['jump']),pressed:new Set(f===0||second?['jump']:[])});
        maxRise=Math.max(maxRise,before-(p.y+p.h));
        if(f>4&&p.ground)break;
      }
    }
    expect(maxRise).toBeGreaterThan(TILE*4);
    expect(p.y+p.h).toBeCloseTo(top[1],1);
    expect(g.hoistState.open).toBe(false);
  }
});

it('Iora responds only after a campaign player actually opens the hoist',()=>{
  const seed=31750,j=new Journey(c.data);
  j.home=new Legacy(c.book);
  const {g}=run(seed,1,j);
  const [foot,top]=g.hoist!;
  const topic=()=>residentSpeech(j,'iora','Què saps de la drecera?').text;
  expect(ioraGallery(j,'iora',true)).toBeUndefined();
  g.setPosition(foot);expect(g.use()).toBe(true);
  g.setPosition(top);discoverHoist(g);
  expect(topic()).not.toContain('mineral');
  expect(g.use()).toBe(true);
  expect(topic()).toContain('mineral');

  // Recover a checkpoint made before the campaign diary existed.
  const earlier=snapshot(j,g);earlier.discoveries=[];
  const old=revive(check(earlier,c),c),recovered=run(seed,1,old,earlier.run);
  restore(recovered.g,earlier.run!);
  expect(ioraGallery(old,'iora')).toContain('mineral');

  // Mirrors the dying expedition's reset: no clear/win required.
  j.home.defeats++;j.reset();
  const back=revive(check(snapshot(j),c),c);
  expect(ioraGallery(back,'bram',true)).toBeUndefined();
  expect(ioraGallery(back,'iora',true)).toContain('Pont de la ferreria');
  const talked=revive(check(snapshot(back),c),c);
  expect(ioraGallery(talked,'iora',true)).toBeUndefined();
  expect(residentSpeech(talked,'iora','Com va la ferreria?').text).toContain('mineral');

  const free=run(seed,1);free.g.setPosition(free.g.hoist![1]);expect(free.g.use()).toBe(true);
  expect(free.j.discoveries.size).toBe(0);
  expect(ioraGallery(free.j,'iora',true)).toBeUndefined();
});
