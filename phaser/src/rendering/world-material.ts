/** Shared pixel-art materials for scenery, props and character grounding.
 * Biome hues belong to the fabric/stone; warm metal and shadow bind the sets. */
export const ink=0x141922;
export const brass=0xd6ac6c;
export const emberLight=0xffce88;

export function stoneMix(a:number,b:number,t:number):number{
  const c=(shift:number)=>Math.round(((a>>>shift)&255)*(1-t)+((b>>>shift)&255)*t);
  return (c(16)<<16)|(c(8)<<8)|c(0);
}
