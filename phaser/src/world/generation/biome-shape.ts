/** The profile describes rock/cut stone, not new collision rules. Heights
 * are tile counts; both layouts keep the route graph and combat floors. */
const {abs,round,sin,cos,PI}=Math;

export function chamberRoof(id:number,t:number,phase:number,variant:1|2){
  const u=abs(t),wave=(1+sin(t*12+phase))/2;
  switch(id){
    case 0:return Math.max(0,1-u*u*.9-wave*.19);              // eroded dome
    case 1:return u<.74?1:u<.88?.76:.33;                       // cut timber gallery
    case 2:return u<.73?.55+.15*wave:.30;                      // low basin under roots
    case 3:return Math.max(.18,1-u*.77+sin(t*8+phase)*.12);    // folded ice
    case 4:return Math.max(.15,1-u*.81+abs(sin(t*8.5))*.22);   // broken crystal ribs
    case 5:return u<.77?1-u**4:u<.9?.59:.2;                   // high processional arch
    case 6:return variant===1?(u>.73?1:u>.30?.59:.79)
                             :(u>.72?.87:u>.42?.64:1);        // towers vs central keep
    case 7:return u<.53?.83:u<.82?1:.40;                       // double cistern vault
    default:return 1-u;
  }
}
export function roomHeight(id:number){return [2,0,-1,2,2,3,3,1][id]??0}
export function passageRoof(id:number,t:number,phase:number){
  const fade=sin(PI*t)**2,wave=abs(sin((t*3+phase)*PI));
  return round(fade*([1.5*wave,-.9,-1.7+.35*wave,2.1*wave,2.5*wave,1.8*wave,
    cos(PI*t*4)>0?2:-.5,1.2-.8*wave][id]??0));
}
export function sideRelief(id:number,t:number,phase:number){
  const u=abs(t),fade=sin(PI*u);
  return round(fade*([sin(t*7+phase)*1.75,0,1.28*(.9-u),
    0,sin(t*4+phase)*1.45,-1.1*(1-u),0,1.3*(1-u)][id]??0));
}
export const ledgePattern=[
  {width:5,height:4,offset:2},{width:8,height:3,offset:0},{width:5,height:3,offset:3},
  {width:6,height:4,offset:-2},{width:4,height:4,offset:4},{width:7,height:4,offset:0},
  {width:9,height:4,offset:0},{width:7,height:3,offset:-3},
] as const;
