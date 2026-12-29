import {PlayerVisualMotion} from '../animations/player-motion';

/** The protected gallery has a flat floor and no combat but shares the
 * movement cel selection (stride, turn, stop and landing) with the field. */
export class RefugeMotion{
  private readonly visual=new PlayerVisualMotion();
  readonly body={x:0,vx:0,vy:0,face:1,ground:true,hp:1,roll:0,stun:0,attack:null,time:0,hitWall:0};
  private extraJump=true;
  private dashCd=0;
  lift=0;

  teleport(x:number){
    const p=this.body;
    p.x=x;p.vx=p.vy=p.roll=0;p.ground=this.extraJump=true;
    this.lift=this.visual.land=this.visual.transition=0;
  }

  step(elapsed:number,width:number,dir:number,jump:boolean,heldJump:boolean,dash:boolean){
    const dt=Math.max(0,Math.min(.034,elapsed)),p=this.body;
    const old=this.visual.before(p,dt);
    p.time+=dt;
    this.dashCd=Math.max(0,this.dashCd-dt);
    if(dash&&this.dashCd<=0&&p.ground){
      if(dir)p.face=dir;
      p.roll=.34;this.dashCd=.58;
    }
    if(jump&&p.roll<=0&&(p.ground||this.extraJump)){
      if(!p.ground)this.extraJump=false;
      p.vy=p.ground?-380:-336;p.ground=false;this.visual.jump=.16;
    }
    if(p.roll>0){
      p.vx=p.face*(330+85*p.roll/.34);p.roll=Math.max(0,p.roll-dt);
    }else{
      if(dir)p.face=dir;
      const target=dir*244;
      const delta=Math.min(Math.abs(target-p.vx),(dir?2250:2850)*dt);
      p.vx+=Math.sign(target-p.vx)*delta;
    }
    const nextX=p.x+p.vx*dt,edge=Math.min(32,width*.05);
    p.x=Math.max(edge,Math.min(width-edge,nextX));
    p.hitWall=p.x===nextX?0:1;
    const vyBefore=p.vy;
    if(!p.ground){
      if(!heldJump&&p.vy<-175)p.vy=-175;
      p.vy+=1040*dt;
      this.lift=Math.max(0,this.lift-p.vy*dt);
      if(this.lift===0&&p.vy>=0){p.vy=0;p.ground=this.extraJump=true}
    }
    this.visual.after(p,old,dt,vyBefore);
  }

  pose(clips:Record<string,number>){
    const p=this.body;
    return p.roll>0?{role:'roll',index:Math.floor((1-p.roll/.34)*clips.roll)}:this.visual.sample(p,clips);
  }
}
