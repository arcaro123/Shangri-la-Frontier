import {readFileSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {weaponFrame} from '../src/animations/grip';
import {playerPose} from '../src/animations/poses';
import {withClass} from '../src/classes/loadout';
import type {Action,Fixture} from '../src/core/types';
import {Arena} from '../src/world/arena';

type Layer=[string,number,number,number,boolean,boolean];
type Frame=[string,number,number,number,Layer|null];
type Timeline={classId:string;frames:Frame[]}&(
  {kind:'attack';wid:string;combo:number;face:number}|
  {kind:'skill';slot:0|1}|
  {kind:'heal'|'hurt'|'death'|'dash'|'idle'|'jump'|'slam'|'social'}
);
const fixture:Fixture=JSON.parse(readFileSync('phaser-audit/fixture.json','utf8'));
const trials:Timeline[]=JSON.parse(readFileSync('phaser-audit/player-art.json','utf8'));
const dt=1/60;

// Hand offsets in the original 128-pixel cells are exact fractions of 1/128.
// Discard only the floating-point noise from subtracting world coordinates.
function units(n:number){return Math.round(n*128)}

function replay(row:Timeline){
  const arena=new Arena(withClass(fixture,row.classId));
  const {p,f}=arena;
  const target=arena.enemies.find(e=>e.spec.sheet==='archer')!;
  if(row.kind==='attack'){
    p.kit=[row.wid,row.wid==='espasa'?'llanca':'espasa'];
    p.face=row.face;
    if(row.combo){p.combo=row.combo-1;p.comboT=1;p.lastSlot=0}
  }
  target.x=p.cx+p.face*48-target.w/2;
  target.y=p.y+p.h-target.h;
  target.face=p.face;
  target.hp=target.maxHp=1000;
  arena.enemies.splice(0,arena.enemies.length,target);
  if(row.kind==='heal'||row.kind==='skill')p.hp=p.maxHp/2;
  if(row.kind==='hurt'||row.kind==='death')p.damage(row.kind==='death'?999:1,p.cx-50);

  let previous=new Set<Action>();
  function step(...keys:Action[]){
    const held=new Set(keys),pressed=new Set(keys.filter(k=>!previous.has(k)));
    const input={held,pressed};
    p.step(dt,input,arena.tiles,(a,t)=>arena.attack(a,t),()=>arena.skills.input(input,dt));
    previous=held;
  }

  row.frames.forEach(([sheet,index,width,face,layer],i)=>{
    switch(row.kind){
      case 'attack':if(i===1)step('attack');else if(i>1)step();break;
      case 'skill':if(!i)step(row.slot===0?'skill1':'skill2');else step();break;
      case 'heal':step('heal');break;
      case 'death':case 'hurt':if(i>0)step();break;
      case 'dash':if(!i)step('dash');else step();break;
      case 'jump':case 'slam':
        if(i<10)step('jump');
        else if(i===10&&row.kind==='slam')step('down','attack');
        else step();
        break;
      case 'idle':step();break;
      case 'social':break;
    }
    const pose=playerPose(f,p,row.kind==='social'?i*dt:undefined);
    const {id,grip,drawn}=weaponFrame(f,p,pose,0,0);
    const actual=grip?[id,units(grip.x),units(grip.y),grip.angle,p.face<0,drawn]:null;
    const expected=layer?[layer[0],units(layer[1]),units(layer[2]),...layer.slice(3)]:null;
    const label=row.classId+' '+row.kind+' '+(row.kind==='attack'?row.wid+' '+row.combo+' '+row.face:'')+' frame '+i;
    expect([pose.sheet,pose.index,pose.scale*128,p.face,actual],label).toEqual([sheet,index,width,face,expected]);
  });
}

describe('Player.draw body and weapon layers at 60 Hz',()=>{
  for(const w of Object.values(fixture.weapons)){
    it(w.id+' uses original cells, grip, rotation and draw state in both directions',()=>{
      const rows=trials.filter(t=>t.kind==='attack'&&t.wid===w.id);
      expect(rows).toHaveLength(Object.keys(fixture.classes!).length*w.combo*2);
      rows.forEach(replay);
    });
  }
  for(const kind of ['skill','heal','hurt','death','dash','idle','jump','slam','social']){
    it(kind+' follows the original presentation and recovery',()=>{
      const rows=trials.filter(t=>t.kind===kind);
      expect(rows).toHaveLength(kind==='skill'?14:1);
      rows.forEach(replay);
    });
  }
});
