import {imageURL} from '../core/fixture';
import {panel} from '../sanctuary/menu';
import {finishedDamage,fromChest} from '../weapons/gear';
import {equippedSkills} from '../world/chest-choice';
import type {Expedition} from '../world/expedition';
import {keyName} from './preferences';

const summaries:Record<string,string>={
  granada:'Explota i fereix els enemics propers.',
  gel:'Fereix i alenteix els enemics de la zona.',
  trampa:'Deixa una trampa a terra que fereix els enemics quan hi passen.',
  cura:'Recupera un 35 % de la vida màxima.',
  barrera:'Crea un escut de 45 punts durant 8 segons.',
  fum:'Fa que els enemics propers et perdin de vista i els alenteix.'
};
const seconds=new Intl.NumberFormat('ca',{maximumFractionDigits:2});

/** Offer preview only. Ownership changes only when one action commits. */
export function chooseChestReward(run:Expedition,close:()=>void){
  const offer=run.pendingChest,skill=offer&&run.f.skills?.[offer.skill];
  if(!offer||!skill){run.cancelChest();close();return}
  const {dialog,title,main,nav,cancel,status,add,button}=panel();
  dialog.classList.add('vx-chest-choice');
  const label=offer.weapon?'Cofre de tria':'Habilitat trobada';
  title(label);dialog.setAttribute('aria-label',label);
  nav.hidden=true;cancel.textContent='Conserva l’equip';
  status.textContent='Esc · El premi es queda al cofre';
  let closed=false;
  const dismiss=()=>{
    if(closed)return;
    closed=true;dialog.onclose=null;run.cancelChest();
    if(dialog.open)dialog.close();
    dialog.remove();close();
  };
  dialog.onclose=dismiss;
  dialog.oncancel=e=>{e.preventDefault();dismiss()};
  cancel.onclick=dismiss;
  const style=add(dialog,'style',`
    .vx-chest-choice{width:min(710px,94vw);height:auto;max-height:92dvh}
    .vx-chest-choice nav[hidden]{display:none}
    .vx-chest-choice .reward{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:10px;margin-bottom:12px}
    .vx-chest-choice .reward article{min-width:0;background:#202733;border-top:2px solid #8cc9c4;border-radius:4px;padding:12px 14px}
    .vx-chest-choice article.weapon{border-top-color:#e4ae74}
    .vx-chest-choice .slots{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
    .vx-chest-choice .slots article{min-width:0;padding:10px 12px}
    .vx-chest-choice article h3{margin:4px 0 7px}.vx-chest-choice article p{margin:5px 0 8px}
    .vx-chest-choice .reward img{width:44px;height:40px;object-fit:contain;float:right;margin-left:5px;image-rendering:pixelated}
    .vx-chest-choice .slots button{width:100%;margin-top:5px;white-space:normal}
    .vx-chest-choice .slots kbd{font:bold 12px system-ui;color:#172131;background:#d9c6a9;padding:2px 6px;border-radius:4px;margin-right:5px}
    @media(max-width:440px){.vx-chest-choice .slots{grid-template-columns:1fr}}
  `);style.dataset.scope='chest-choice';
  add(main,'p',offer.weapon?'Només et pots quedar un premi. Pots marxar sense canviar res i tornar més tard.':
    'Compara l’habilitat amb les que portes. No es reemplaça res fins que triïs un espai.');
  const rewards=add(main,'section');rewards.className='reward';
  const incoming=add(rewards,'article');
  add(incoming,'small','Habilitat nova');add(incoming,'h3',skill.name);
  add(incoming,'p',summaries[offer.skill]??skill.desc??'');
  add(incoming,'p',seconds.format(skill.cd)+' s de recàrrega base'+(skill.dmg?' · '+seconds.format(skill.dmg)+' de dany base':''));
  if(offer.weapon){
    const w=run.f.weapons[offer.weapon],chest=run.r.objects[offer.index],card=add(rewards,'article');
    const exact=fromChest(w.id,run.r.seed,run.r.id,chest.x,chest.y);
    card.className='weapon';
    const img=add(card,'img');img.src=imageURL('hud-weapon_'+w.id);img.alt='';
    add(card,'small','Arma alternativa');add(card,'h3',w.name);
    add(card,'p',seconds.format(finishedDamage(w.dmg,exact))+' de dany base · Quedarà a terra');
    button(card,'Tria aquesta arma',()=>{if(run.claimChest('weapon'))dismiss()},true);
  }
  const slots=add(main,'section');slots.className='slots';
  const equipped=equippedSkills(run);
  for(const slot of [0,1] as const){
    const card=add(slots,'article'),key=keyName(slot?'KeyR':'KeyE'),current=run.f.skills?.[equipped[slot]];
    const tag=add(card,'small');add(tag,'kbd',key);tag.append('Habilitat equipada');
    add(card,'h3',current?.name??'Espai lliure');
    if(current)add(card,'p',seconds.format(current.cd)+' s de recàrrega base');
    const change=button(card,'Substitueix '+key,()=>{if(run.claimChest(slot))dismiss()},true);
    if(equipped.includes(offer.skill)){change.disabled=true;add(card,'p','Aquesta habilitat ja està equipada.')}
  }
  document.body.append(dialog);dialog.showModal();cancel.focus();
}
