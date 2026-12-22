export type Reaction='warn'|'defend'|'hold';
export type Move='rest'|'chase'|'preparing'|'strike'|'settle';

/** Tick-based warning and defensive response. NPCs are never killed, and
 * the state times out even if a player keeps attacking. */
export class ResidentTemper{
  warning=0;
  active=0;
  strikeAt=0;
  cooldown=0;

  get defending(){return this.active!==0}
  contact(tick:number):Reaction{
    if(this.active>tick||this.cooldown>tick)return 'hold';
    if(this.warning>tick){
      this.active=tick+510;
      this.strikeAt=0;
      this.warning=0;
      return 'defend';
    }
    this.warning=tick+360;
    return 'warn';
  }
  step(tick:number,distance:number,vertical:number):Move{
    if(!this.active)return 'rest';
    if(tick>=this.active||distance>190||vertical>120){
      this.active=this.strikeAt=0;
      this.cooldown=tick+100;
      return 'rest';
    }
    if(this.strikeAt){
      if(tick<this.strikeAt)return 'preparing';
      if(tick<this.strikeAt+4){
        this.strikeAt=tick-4;
        this.cooldown=tick+74;
        return distance<=51&&vertical<49?'strike':'settle';
      }
      if(tick<this.cooldown)return 'settle';
      this.strikeAt=0;
    }
    if(distance<=39&&vertical<38){
      this.strikeAt=tick+30;
      return 'preparing';
    }
    return 'chase';
  }
}
