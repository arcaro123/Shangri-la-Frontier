import {readFileSync,existsSync} from 'node:fs';
import {it,expect,describe} from 'vitest';
import {Arena} from '../src/world/arena';
import {encounter} from '../src/enemies/duel';
import {enemyPose,enemyAlpha} from '../src/animations/poses';
import {fromQuery} from '../src/classes/loadout';
import type {Fixture,Input} from '../src/core/types';

const base=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8')) as Fixture;
const idle:Input={held:new Set(),pressed:new Set()};
function select(query:string){
  const q=new URLSearchParams(query);
  return encounter(fromQuery(base,q),q);
}

describe('Bestiary encounters',()=>{
  it('keeps the fixed-room and offline inputs separate from enemy selection',()=>{
    for(const q of ['bench=1&duel=Knight&elit=1&classe=mag','duel=constructor','duel=KingBoss','duel=__proto__','duel=']){
      expect(select(q)).toBe(base);
    }
    const a=select('duel=Archer&aspecte=rare&elit=1&classe=mag&k=arc&j=espasa&mode=paths&parella=1');
    expect(a.classInfo.id).toBe('mag');
    expect(a.kit).toEqual(['espasa','arc']);
    expect(a.modifiers?.engravings?.paths).toContain('spring');
    expect(a.actors).toHaveLength(2);
    expect(a.actors[0]).toMatchObject({elite:false,variant:'archer'});
    expect(a.actors[1].sheet).toBe('skeleton');
    expect(base.actors).toHaveLength(4);
    expect(select('duel=Flyer&aspecte=0').actors[0].ascension).toBeUndefined();
  });

  for(const [id,profiles] of Object.entries(base.roster!))it(id+' loads only playable sheets and starts its own moves',()=>{
    const choices=['','&elit=1','&mida=petit','&mida=gran','&parella=1'];
    if(!profiles.sizes.mitja.flying)for(let i=0;i<4;i++)choices.push('&aspecte='+i);
    if(['Archer','Mage','Knight'].includes(id))choices.push('&aspecte=rare');
    const active=new Set<string>();
    for(const suffix of choices){
      const f=select('duel='+id+suffix);
      const a=new Arena(f);
      expect(a.guardian).toBeUndefined();
      expect(a.enemies[0].spec.sheet).toBe(profiles.sizes.mitja.sheet);
      for(const key of Object.keys(f.art))expect(existsSync('public/fixture/'+key+'.png'),key).toBe(true);
      for(let tick=0;tick<390;tick++){
        a.step(1/60,idle);
        active.add(a.enemies[0].state);
        for(const actor of a.enemies){
          const {sheet,index}=enemyPose(f,actor);
          const opacity=enemyAlpha(f,actor);
          if(!(index>=0&&index<f.art[sheet]&&opacity>=0&&opacity<=1&&Number.isFinite(actor.cx+actor.cy)))
            throw Error(id+suffix+' '+tick+' '+sheet+' '+index);
        }
      }
      expect(a.p.hp).toBeLessThanOrEqual(a.p.maxHp);
      if(suffix==='&elit=1')expect(f.actors[0].maxHp).toBeCloseTo(profiles.sizes.mitja.maxHp*1.7);
    }
    expect(active.has('windup'),id+' '+Array.from(active).join(',')).toBe(true);
  });

  it('splits a large slime twice, leaving the next generation outside the fatal hit',()=>{
    const f=select('duel=Slime&aspecte=2&mida=gran');
    const a=new Arena(f);
    for(const [before,after] of [[1,3],[3,7]]){
      for(const e of a.enemies)if(!e.dead)a.hit(e,1000,1,0);
      expect(a.enemies.length).toBe(before);
      a.step(1/60,idle);
      expect(a.enemies).toHaveLength(after);
      for(const child of a.enemies.slice(before)){
        expect(child.hp).toBeGreaterThan(0);
        expect(Math.abs(child.vx)).toBe(120);
        expect(enemyPose(f,child).sheet).toBe('motion/slime_walk');
      }
    }
  });
});
