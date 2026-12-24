import {clamp} from '../core/types';
import type {Director} from './director';

type Shape='pillars'|'web'|'echo'|'duel'|'orbit'|'cross';
type Profile=[label:string,shape:Shape,tell:number,halfWidth:number,color:number];
const profiles:Record<string,Profile>={
  GolemBoss:['Pols de pedra','pillars',1.16,30,0xb08ef5],
  SpiderQueen:['Trama de seda','web',1.05,23,0xa9d26f],
  GhostBoss:['Ressonància espectral','echo',1.12,26,0x8cd1f6],
  BlackKnight:['Jurament trencat','duel',1,33,0xef7d85],
  ArchMage:['Anells arcans','orbit',1.18,26,0xb994fa],
  DragonBoss:['Ressonància del drac','cross',1.25,32,0xf1974e],
  KingBoss:['Corona fragmentada','orbit',1.30,30,0x94cfd5],
};

/** World-time arena attacks installed by boss_identity.install_patterns. */
export class Special{
  readonly label:string;
  readonly shape:Shape;
  readonly tell:number;
  readonly width:number;
  readonly color:number;
  phase=0;cool=4.5;warning=0;pulse=0;rest=0;chain=0;cycle=0;
  zones:number[]=[];

  constructor(readonly kind:string){
    [this.label,this.shape,this.tell,this.width,this.color]=profiles[kind];
  }

  get busy(){return this.warning>0||this.rest>0||this.chain>0}

  zonePositions(arena:[number,number],playerX:number,bossX:number){
    const lo=arena[0]+48,hi=arena[1]-48,span=hi-lo,w=this.width;
    if(span<200)return [];
    const center=clamp(playerX,lo,hi),bx=clamp(bossX,lo,hi),side=playerX>=bossX?1:-1;
    let positions:number[];
    switch(this.shape){
      case 'cross':positions=this.chain?[center-85,center+85]:[bx-130,bx+130];break;
      case 'pillars':positions=(this.chain?[.34,.66]:[.18,.5,.82]).map(f=>lo+span*f);break;
      case 'web':positions=this.phase===2?[center-115,center+115]:[center-125,center,center+125];break;
      case 'echo':positions=this.chain?[center]:[center-side*95,center+side*100];break;
      case 'duel':positions=this.chain?[bx-side*88]:[bx+side*88,bx+side*170];break;
      case 'orbit':positions=(this.chain?[.26,.52,.78]:[.13,.39,.65,.91]).map(f=>lo+span*f);break;
    }
    const result:number[]=[];
    for(const pos of positions){
      const x=this.cycle%2&&!this.chain?lo+hi-pos:pos;
      if(lo<=x&&x<=hi&&result.every(z=>Math.abs(x-z)>2*w+8))result.push(x);
    }
    // Trim in formation order. Sorting the result itself would drop different zones.
    while(result.length*2*w>.62*span)result.pop();
    while(result.length){
      const ordered=[...result].sort((a,b)=>a-b);
      let gap=Math.max(ordered[0]-w-lo,hi-(ordered[ordered.length-1]+w));
      for(let i=1;i<ordered.length;i++)gap=Math.max(gap,ordered[i]-w-(ordered[i-1]+w));
      if(gap>=64)break;
      result.pop();
    }
    return result;
  }

  tick(b:Director,dt:number){
    const fracture=b.a.f.fracture??0;
    if(b.e.dead||b.phaseChange>0)return;
    if((this.kind==='DragonBoss'||this.kind==='KingBoss')&&fracture<5)return;
    const phase=b.phase();
    if(!this.phase)this.phase=phase;
    if(this.phase!==phase){
      this.phase=phase;this.cool=2.6;this.zones=[];
      this.warning=this.pulse=this.chain=this.rest=0;
    }
    if(phase===1&&fracture<5)return;
    if(this.rest>0)this.rest=Math.max(0,this.rest-dt);
    else if(this.warning>0){
      this.warning=Math.max(0,this.warning-dt);
      if(!this.warning)this.strike(b,fracture);
    }else{
      this.cool-=dt;
      if(this.cool<=0&&!b.script&&b.tele<=0&&b.swing<=0){
        this.zones=this.zonePositions(b.arena,b.a.p.cx,b.e.cx);
        if(this.zones.length){
          this.warning=this.pulse=this.tell+(b.pace?.warning??0);
          b.a.cues.push('trap_warning');
        }else{
          this.chain=0;this.cool=2;
        }
      }
    }
    // game.py applies boss_patterns.suppress before the boss's own AI update.
    if(this.busy)b.idle=Math.max(b.idle,.18);
  }

  private strike(b:Director,fracture:number){
    const {p,tiles}=b.a,y=b.floor;
    for(const x of this.zones)b.a.impact(x,y-20);
    if(this.zones.some(x=>Math.abs(p.cx-x)<this.width&&y-92<p.cy&&p.cy<y+4&&tiles.clear(x,y-32,p.cx,p.cy))){
      p.damage((10+this.phase*2)/12,b.e.cx);
    }
    this.zones=[];this.pulse=0;b.idle=Math.max(b.idle,.65);
    if((this.phase===3&&b.pace?.chain!==false||fracture>=5&&this.phase>=2)&&!this.chain&&this.shape!=='web'){
      this.chain=1;this.cool=.65;
    }else{
      this.chain=0;this.rest=1.5;this.cool=5.5;this.cycle++;
    }
  }
}
