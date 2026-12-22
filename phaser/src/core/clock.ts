export const DT=1/60;
export class FixedClock{
  debt=0;discarded=0;ticks=0;
  advance(ms:number,step:()=>void):number{
    const elapsed=Math.max(0,ms/1000);this.debt+=Math.min(.25,elapsed);this.discarded+=Math.max(0,elapsed-.25);
    let n=0;
    while(this.debt+1e-9>=DT&&n<5){step();this.debt=Math.max(0,this.debt-DT);n++;this.ticks++}
    if(this.debt>=DT){const drop=this.debt-this.debt%DT;this.discarded+=drop;this.debt-=drop}
    return this.debt/DT;
  }
}
