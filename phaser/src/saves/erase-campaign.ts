import {slot} from './slots';

type SaveStorage=Pick<Storage,'getItem'|'removeItem'>;
const campaignKeys=[slot.protected,slot.backup,slot.active] as const;

export function hasCampaignData(storage?:SaveStorage){
  try{
    const db=storage??window.localStorage;
    return campaignKeys.some(key=>db.getItem(key)!==null);
  }catch{return false}
}

/** Never clear the whole origin: the free expedition and controls are independent. */
export function eraseCampaign(storage:SaveStorage=window.localStorage){
  // Remove the recoverable copies first, and the active save last.
  for(const key of campaignKeys)storage.removeItem(key);
  if(campaignKeys.some(key=>storage.getItem(key)!==null))throw Error('No s’ha pogut esborrar la campanya.');
}
