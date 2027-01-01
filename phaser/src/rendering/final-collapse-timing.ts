const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const ease=(t:number)=>{const u=clamp(t);return u*u*(3-2*u)};
export const collapseTimes={
  stir:160,reach:2160,fire:2630,jump:2900,impact:3080,land:3500,
  fail:3620,fade:4410,end:4840,
} as const;

/** The shot damages the slab but does not open it. Only the player's
 * weight on the weakened support, after both feet are back down, does. */
export function finalCollapseFrame(t:number,reduced=false){
  const k=collapseTimes;
  const study=ease((t-k.stir)/390)*(1-.32*ease((t-k.fire)/290));
  const reach=ease((t-k.reach)/(k.fire-k.reach))*(1-ease((t-k.fire-125)/370));
  const recoil=ease((t-k.fire)/85)*(1-ease((t-k.fire-85)/240));
  const air=clamp((t-k.jump)/(k.land-k.jump)),fall=clamp((t-k.fail)/870);
  const height=reduced?46:69;
  const y=t<k.land?-4*height*air*(1-air):
    t<k.fail?2*Math.sin(Math.PI*clamp((t-k.land)/(k.fail-k.land))):fall*fall*199;
  const fractures=ease((t-k.impact)/190);
  const open=ease((t-k.fail)/305);
  return {study,reach,recoil,air,fall,y,fractures,open};
}
