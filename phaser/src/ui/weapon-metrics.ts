export type WeaponStats={damage:number;recovery:number};
export const weaponsMetrics=[
  {id:'damage',name:'Dany base',better:'Més és millor',units:''},
  {id:'recovery',name:'Recuperació',better:'Menys temps és millor',units:' s'},
] as const;
export type WeaponMetric=(typeof weaponsMetrics)[number]['id'];

export function weaponScale(measured:readonly WeaponStats[]):WeaponStats{
  return {damage:Math.max(1,...measured.map(s=>s.damage)),
    recovery:Math.max(.01,...measured.map(s=>s.recovery))};
}
export function weaponBar(value:number,limit:number){
  return Math.max(0,Math.min(100,value/limit*100));
}
export function weaponDifference(id:WeaponMetric,incoming:WeaponStats,current:WeaponStats){
  const value=Number((incoming[id]-current[id]).toFixed(id==='damage'?1:2));
  return {value,trend:value===0?'same':(id==='damage'?value>0:value<0)?'gain':'loss'} as const;
}
