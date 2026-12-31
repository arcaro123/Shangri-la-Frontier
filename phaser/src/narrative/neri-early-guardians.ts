import type {Journey} from '../campaign/journey';
import {knowsGuildHoist} from './iora-gallery';
import {guardianVictories} from '../progression/armory';

const heard='neri:porta-dels-caminants';

/** Relies on the actual first-depth guardian and eyewitness evidence;
 * map survey/discovery alone doesn't tell Neri what the miners did. */
export function neriEarlyGuardians(j:Journey,id:string,firstMeeting=false){
  if(id!=='neri'||j.free||!j.home)return;
  if(!guardianVictories(j.home,'dent_ogre'))return;
  const record=!!j.records?.has(1),hoist=knowsGuildHoist(j);
  if(!record&&!hoist)return;
  if(firstMeeting){
    if(j.discoveries.has(heard))return;
    j.discoveries.add(heard);
    const witness=record&&j.records.has(0)?'Els dos records encaixen: uns alçaven els refugis i els altres els mantenien comunicats.':
      record?'El record de les Mines ho diu: els miners mantenien oberts els camins cap als refugis.':
      'Has fet tornar a funcionar el pas dels miners. També els servia per posar rumb al refugi.';
    return 'L’Ogre barrava el pas. Però una porta no sempre es fa per deixar algú fora. '+witness;
  }
  return 'Jo també he vigilat portes. La feina no era comptar qui quedava fora, sinó recordar qui encara havia de tornar.';
}
