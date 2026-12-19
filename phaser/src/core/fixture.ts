import type {Fixture} from './types';

type Bundle = {fixture:Fixture; images:Record<string,string>; revision:string};
const data=typeof document==='undefined'?null:document.getElementById('vortex-benchmark');
export const offline:Bundle|null=data ? JSON.parse(data.textContent!) : null;
const base=import.meta.env.BASE_URL+'fixture/';

export async function loadFixture():Promise<Fixture>{
  if(offline)return offline.fixture;
  const response=await fetch(base+'fixture.json');
  if(!response.ok)throw Error('Recursos originals no preparats');
  return response.json();
}

export function imageURL(key:string){
  const name=key+'.png';
  if(!offline)return base+name;
  if(!offline.images[name])throw Error('Falta la imatge '+name);
  return offline.images[name];
}

/** Only the interactive journal needs the full creature catalogue. */
export async function loadMotionLibrary():Promise<import('../animations/library').MotionLibrary>{
  const response=await fetch(base+'motion.json');
  if(!response.ok)throw Error('Bestiari no disponible');
  return response.json();
}
