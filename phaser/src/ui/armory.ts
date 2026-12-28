import {imageURL} from '../core/fixture';
import type {Fixture} from '../core/types';
import type {Legacy} from '../narrative/history';
import {unlockPrice} from '../progression/armory';
import {brases} from '../progression/currency';

/** Shared catalog. Two different accounts supply purchases at the refuge
 * (run earnings) and sanctuary (explicitly deposited permanent reserve). */
export function armory(to:HTMLElement,f:Fixture,h:Legacy,balance:number,unlock:(id:string)=>void){
  const add=<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,text='')=>{
    const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
  };
  add(to,'h3','Plànols d’armes · '+brases(balance));
  add(to,'p','Desbloqueja un plànol i l’arma podrà sortir en cofres nous. No l’equipes ara i no cal tornar a pagar en una altra expedició.');
  const row=add(to,'section');row.setAttribute('aria-label','Plànols d’armes');
  for(const [id,weapon] of Object.entries(f.weapons)){
    const known=h.unlocked.includes(id),price=unlockPrice(id),relic=weapon.guardianGift;
    const card=add(row,'article');
    const icon=add(card,'img');icon.src=imageURL('hud-weapon_'+id);icon.alt='';
    icon.loading='lazy';
    const types:Record<string,string>={melee:'Cos a cos',ranged:'Distància',magic:'Màgia',shield:'Defensa'};
    add(card,'small',types[weapon.kind]??'Equipament');
    add(card,'h3',weapon.name);
    if(weapon.proj==='storm_needle'||relic)add(card,'p',weapon.desc);
    const button=add(card,'button',known?'Ja surt als cofres':relic?'Derrota el guardià':'Desbloqueja · '+brases(price));
    button.disabled=known||!!relic||balance<price;
    button.setAttribute('aria-label',known?weapon.name+' · Desbloquejada':relic?weapon.name+' · Botí del guardià':'Desbloqueja '+weapon.name+' · '+brases(price));
    button.onclick=()=>unlock(id);
  }
}
