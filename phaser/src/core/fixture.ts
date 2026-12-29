import {assetURL} from '../core/assets';
import {addGuardianArms,guardianArt} from '../weapons/guardian-arms';
import {addStormNeedle,stormNeedleArt} from '../weapons/storm-needle';
import {addBlackSun,blackSunArt} from '../weapons/black-sun';
import type {Fixture} from './types';

type Bundle = {fixture:Fixture; images:Record<string,string>; revision:string};
const data=typeof document==='undefined'?null:document.getElementById('vortex-benchmark');
export const offline:Bundle|null=data ? JSON.parse(data.textContent!) : null;


export async function loadFixture():Promise<Fixture>{
  if(offline)return offline.fixture;
  const response=await fetch(assetURL('fixture.json'));
  if(!response.ok)throw Error('Recursos originals no preparats');
  return addBlackSun(addGuardianArms(addStormNeedle(await response.json())));
}

export function imageURL(key:string){
  const extra=blackSunArt(key)??stormNeedleArt(key)??guardianArt(key);if(extra)return extra;
  const name=key+'.png';
  if(!offline)return assetURL(name);
  if(!offline.images[name])throw Error('Falta la imatge '+name);
  return offline.images[name];
}

/** Only the interactive journal needs the full creature catalogue. */
export async function loadMotionLibrary():Promise<import('../animations/library').MotionLibrary>{
  const response=await fetch(assetURL('motion.json'));
  if(!response.ok)throw Error('Bestiari no disponible');
  return response.json();
}
