import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {Legacy} from '../src/narrative/history';
import {Journey} from '../src/campaign/journey';
import {generateRegion} from '../src/world/generation';
import {Expedition,worldFixture} from '../src/world/expedition';
import {fromQuery} from '../src/classes/loadout';
import {Chart} from '../src/ui/chart';
import {check,restore,revive,snapshot,restoreEvents,resumeQuery} from '../src/saves/snapshot';
import {stage,type Resources} from '../src/saves/migrate';
import {Slots,slot} from '../src/saves/slots';

const read=(path:string)=>JSON.parse(readFileSync(path+'.json','utf8')),fixture=(key:string)=>read('public/fixture/'+key);
const rules=fixture('world/rules');
const c:Resources={rules,book:fixture('home/home'),data:rules.campaign,f:fixture('fixture')};
const samples=read('phaser-audit/save-samples');
function fresh(){
  const j=new Journey(c.data);j.home=new Legacy(c.book);j.home.intro=true;return j;
}
function json(value:unknown){return JSON.stringify(value)}
for(let id=0;id<8;id++)it('imports actual Pygame level '+id+' and reopens its checkpoint',()=>{
  const {profile,run}=samples[id],raw=[json(run),json(profile)];
  const {save}=stage(raw,c);
  expect(save.home.role).toBe('tanc');expect(save.home.mastery.maca).toBe(7);
  expect(save.home.stories.iora).toBe(2);expect(save.trust.iora).toBe(4);
  expect(save.fragments).toBe(19);expect(save.ranks.ritme).toBe(1);
  const j=revive(save,c),q=resumeQuery(save),r=generateRegion(rules,id,run.seed,j);
  const g=new Expedition(worldFixture(fromQuery(c.f,q),r,q),r,'',j);
  restore(g,save.run!,new Chart(r));
  const p=g.arena.p;
  expect([p.cx,p.y+p.h]).toEqual(run.bench.slice(1));expect(g.cells).toBe(80+id);
  expect(p.maxHp).toBe(run.max_hp);expect(p.hp).toBe(91);
  expect(p.kit).toEqual(run.weapons);expect(g.f.classInfo.skills).toEqual(run.skills);
  expect(raw).toEqual([json(run),json(profile)]);
});
for(let id=0;id<8;id++)it('saves and restores map, inventory, discoveries and foes in '+id,()=>{
  const j=fresh();j.home!.seed=415;j.home!.attempts=4;j.fragments=11;
  j.owned.add('memory');j.relic('memory');j.mutations=['guard'];
  const r=generateRegion(rules,id,415,j),g=new Expedition(worldFixture(c.f,r,new URLSearchParams()),r,'',j),m=new Chart(r);
  m.reveal(...r.start,g.transit.found);g.cells=124;
  g.rewards.defeated.add('field-0');g.features.objects[0].done=true;
  const [chest]=r.objects.map((o,i)=>[i,o.kind] as const).find(v=>v[1]==='chest')!;
  g.cleared.add(chest);
  const s=stage([json(snapshot(j,g,m))],c).save;
  const next=revive(s,c),q=resumeQuery(s),r2=generateRegion(rules,id,415);
  restoreEvents(r2,next,s.run!);
  const g2=new Expedition(worldFixture(fromQuery(c.f,q),r2,q),r2,'',next),map=new Chart(r2);
  restore(g2,s.run!,map);
  expect(map.save()).toEqual(m.save());expect(map.percent).toBe(m.percent);
  expect(g2.features.objects[0].done).toBe(true);
  expect(g2.arena.enemies[0].dead).toBe(true);
  expect(g2.cleared.has(chest)).toBe(true);
  expect(g2.cells).toBe(124);expect(next.equipped.has('memory')).toBe(true);
  expect(g2.r.events?.map(e=>e.kind)).toEqual(r.events?.map(e=>e.kind));
});
it('backs up prior state and rejects stale writes, wrong versions and quota errors',()=>{
  const db=new Map<string,string>([['meta.json','untouched'],['savegame_arquitectura.json','original']]);
  let full=false;
  const api={getItem:(key:string)=>db.get(key)??null,setItem:(key:string,value:string)=>{
    if(key===slot.active&&full)throw Error('quota');db.set(key,value);
  }};
  const one=new Slots(c,api),two=new Slots(c,api),s=snapshot(fresh());
  one.write(s);expect(()=>two.write(s)).toThrow('pestanya');
  one.write({...s,fragments:34});expect(one.read(slot.backup)?.fragments).toBe(0);
  one.write({...s,fragments:50},true);expect(one.read(slot.protected)?.fragments).toBe(34);
  full=true;expect(()=>one.write(s)).toThrow('quota');expect(one.read()?.fragments).toBe(50);
  expect(()=>check({...s,version:18},c)).toThrow();
  expect(db.get('meta.json')).toBe('untouched');expect(db.get('savegame_arquitectura.json')).toBe('original');
});
for(const raw of ['','{}','[]','null','{"__proto__":{}}',json({...samples[1].run,cls:'fake'}),json({...samples[0].run,seed:-1}),
  json({...samples[0].run,max_hp:0}),json({...samples[1].run,weapons:['arc','arc']}),json({...samples[1].profile,fragments:-1})])
  it('refuses invalid data before commit '+raw.slice(0,12),()=>expect(()=>stage([raw],c)).toThrow());
it('uses a generated safe entry point on an old layout',()=>{
  const {run}=samples[3],result=stage([json({...run,layout:2,bench:[3,1000000,2000000]})],c);
  expect(result.save.run!.bench).toEqual(generateRegion(rules,3,run.seed).start);
  expect(result.notes.length).toBeGreaterThan(1);
});

it('autosaves after killing split slime children and preserves their ids when reloading',()=>{
  const j=fresh();j.home!.seed=415;
  const r=generateRegion(rules,0,415),g=new Expedition(worldFixture(c.f,r,new URLSearchParams()),r,'',j);
  const defeated=['field-3','field-3/L','field-3/R','field-3/L/R','chest-1/L'];
  defeated.forEach(k=>g.rewards.defeated.add(k));
  const db=new Map<string,string>(),slots=new Slots(c,{getItem:k=>db.get(k)??null,setItem:(k,v)=>{db.set(k,v)}});
  slots.write(snapshot(j,g,new Chart(r)));
  const saved=slots.read()!;
  expect(saved.run?.dead).toEqual(defeated);
  const j2=revive(saved,c),r2=generateRegion(rules,0,415),g2=new Expedition(worldFixture(c.f,r2,new URLSearchParams()),r2,'',j2);
  restore(g2,saved.run!);
  expect([...g2.rewards.defeated]).toEqual(defeated);
});
it('can autosave when the active update fits but the automatic backup is too large',()=>{
  const db=new Map<string,string>();
  const slots=new Slots(c,{getItem:k=>db.get(k)??null,setItem:(k,v)=>{
    if(k===slot.backup)throw new DOMException('full','QuotaExceededError');
    db.set(k,v);
  }});
  const first=snapshot(fresh());slots.write(first);slots.write({...first,fragments:25});
  expect(slots.read()?.fragments).toBe(25);
});
