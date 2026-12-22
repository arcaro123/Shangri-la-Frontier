import type {Input} from '../core/types';
import type {Arena} from '../world/arena';
import {fireBomb} from './projectiles';

export interface Trap {
  x:number;
  y:number; // Bottom of the trap, in world coordinates.
  t:number;
  life:number;
  uses:number;
  cool:number;
  pop:number;
  dmg:number;
}

/** The two equipped slots have independent cooldowns, even for the same skill. */
export class SkillSystem {
  readonly cooldowns:[number,number]=[0,0];
  readonly traps:Trap[]=[];
  smoke:{x:number;y:number;life:number}|null=null;
  // Only active expedition bonuses belong here. The comparison arena starts clean.
  readonly modifiers={flux:0,ritme:0,flow:false,guildSkillRank:0};

  constructor(readonly arena:Arena){
    const m=arena.f.modifiers;
    if(m){
      this.modifiers.flux=m.ranks?.flux??0;
      this.modifiers.ritme=m.ranks?.ritme??0;
      this.modifiers.flow=m.mutations?.includes('flow')??false;
      this.modifiers.guildSkillRank=m.guild?.effect==='skill'?m.guild.rank:0;
    }
  }

  get bombs(){return this.arena.shots.filter(s=>s.active&&s.kind==='bomb')}
  get throwT(){return this.arena.p.throwT}
  get throwDuration(){return this.arena.p.throwDuration}

  // Native skill_update applies attunement, refuge and guild bonuses in order.
  private recharge(base:number){
    const {flux,ritme,flow,guildSkillRank}=this.modifiers;
    let seconds=base*(this.arena.f.classInfo.skill_cd??1);
    const act=this.arena.f.modifiers?.ascension;
    if(act?.returning&&act.gifts.includes(2))seconds*=.80;
    if(flux>0)seconds*=1-(.06*Math.min(flux,3)+(ritme>0?.03:0));
    if(flow)seconds*=.95;
    if(guildSkillRank>0)seconds*=1-.02*Math.min(guildSkillRank,3);
    return seconds;
  }

  // Legendary contacts refund the longest cooldown, preferring slot 0 on ties.
  refund(seconds:number,both=false){
    const cd=this.cooldowns;
    const index=cd[1]>cd[0]?1:0;
    cd[index]=Math.max(0,cd[index]-seconds);
    if(both)cd[1-index]=Math.max(0,cd[1-index]-seconds);
  }

  input(inp:Input,dt:number){
    const cd=this.cooldowns;
    cd[0]=Math.max(0,cd[0]-dt);
    cd[1]=Math.max(0,cd[1]-dt);
    if(inp.pressed.has('skill1'))this.cast(0);
    if(inp.pressed.has('skill2'))this.cast(1);
  }

  private cast(slot:0|1){
    const a=this.arena,p=a.p,c=a.f.classInfo;
    if(this.cooldowns[slot]>0||p.stun>0||p.roll>0||p.hp<=0)return;
    const id=c.skills?.[slot];
    if(!id)return;
    const skill=a.f.skills?.[id];
    if(!skill)return;
    const dmg=skill.dmg*(1+.15*p.dmgLvl)*(c.skill_dmg??1)*(1+.10*p.tact);
    switch(id){
      case 'granada':
      case 'gel':
        // The projectile launches immediately. The throw animation follows it.
        if(!fireBomb(a,id,dmg))return;
        p.throwT=p.throwDuration=.24;
        a.cues.push('bomb');
        break;
      case 'trampa':
        p.throwT=p.throwDuration=.2;
        this.traps.push({x:p.cx+p.face*22,y:p.y+p.h,t:0,life:22,uses:3,cool:0,pop:0,dmg});
        a.cues.push('land');
        break;
      case 'cura': {
        const gain=p.maxHp*.35;
        p.hp=Math.min(p.maxHp,p.hp+gain);
        a.label(p.cx,p.y-6,'+'+Math.trunc(gain),'#6eff8c');
        a.cues.push('heal');
        break;
      }
      case 'barrera':
        p.shield=45;
        p.shieldT=8;
        a.cues.push('spell');
        break;
      case 'fum':
        p.throwT=p.throwDuration=.2;
        for(const e of a.enemies){
          if(!e.dead&&Math.hypot(e.cx-p.cx,e.cy-p.cy)<260)e.applySmoke();
        }
        this.smoke={x:p.cx,y:p.cy,life:1.8};
        a.cues.push('bomb');
        break;
      default:return;
    }
    this.cooldowns[slot]=this.recharge(skill.cd);
  }

  // Projectiles are stepped by the shared projectile system. A trap can catch
  // only the first eligible enemy in native order on any given update.
  step(dt:number){
    if(this.smoke){
      this.smoke.life-=dt;
      if(this.smoke.life<=0)this.smoke=null;
    }
    let retained=0;
    for(const tr of this.traps){
      tr.t+=dt;
      tr.life-=dt;
      tr.cool=Math.max(0,tr.cool-dt);
      tr.pop=Math.max(0,tr.pop-dt);
      if(tr.t>.6&&tr.cool<=0){
        for(const e of this.arena.enemies){
          if(e.dead||e.flying||Math.abs(e.cx-tr.x)>=24)continue;
          const height=tr.y-(e.y+e.h);
          if(height< -10||height>=24)continue;
          e.lastWeapon=null;
          this.arena.hit(e,tr.dmg,1,120,['trap']);
          tr.cool=.8;
          tr.pop=.25;
          tr.uses--;
          this.arena.cues.push('land');
          break;
        }
      }
      if(tr.uses>0&&tr.life>0)this.traps[retained++]=tr;
    }
    this.traps.length=retained;
  }
}
