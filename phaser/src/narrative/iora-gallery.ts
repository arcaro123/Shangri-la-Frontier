import type {Journey} from '../campaign/journey';

const opened='iora:forja-oberta',shared='iora:forja-compartida';

// These are campaign memories, not map flags: restarting the expedition
// closes the lift on the new route, but doesn't erase what the player learned.
export function rememberGuildHoist(j?:Journey){
  if(j?.home&&!j.free)j.discoveries.add(opened);
}
export const knowsGuildHoist=(j:Journey)=>!!j.discoveries?.has(opened);

export function ioraGallery(j:Journey,id:string,firstMeeting=false){
  if(id!=='iora'||!j.home||j.free||!knowsGuildHoist(j))return;
  if(firstMeeting){
    if(j.discoveries.has(shared))return;
    j.discoveries.add(shared);
    return 'Has alliberat el fre del Pont de la ferreria! Jo n’havia dibuixat només mig, des del túnel. Ara hi puc marcar la tornada.';
  }
  return 'El muntacàrregues era per al mineral, però els gremis també el feien servir per tornar al túnel. Ara el meu mapa ho explica.';
}
