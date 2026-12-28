import {imageURL} from '../core/fixture';
import {panel} from '../sanctuary/menu';
import {finishOf,finishedDamage,finishedRecovery,gearAt,type Gear,type GearSlot} from '../weapons/gear';
import type {Expedition} from '../world/expedition';
import {keyName} from './preferences';

const number=new Intl.NumberFormat('ca',{maximumFractionDigits:2});
const decimal=(x:number)=>number.format(x);
const signed=(x:number)=>x>0?'+'+decimal(x):decimal(x);
const tint=(x:number)=>'#'+x.toString(16).padStart(6,'0');

export function swapWeapons(run:Expedition,close:()=>void){
  const loot=run.weaponLoot,drop=loot.selected;
  if(!drop){close();return}
  const {dialog,title,main,nav,cancel,status,add,button}=panel();
  dialog.classList.add('vx-weapon-swap');
  nav.hidden=true;cancel.textContent='Deixa-la a terra';
  title('Canvia d’arma');
  dialog.setAttribute('aria-label','Canvia d’arma');
  status.textContent='Esc · Deixa-la a terra';
  const dismiss=()=>{
    dialog.onclose=null;loot.cancel();
    if(dialog.open)dialog.close();
    dialog.remove();close();
  };
  dialog.onclose=dismiss;
  dialog.oncancel=e=>{e.preventDefault();dismiss()};
  cancel.onclick=dismiss;
  const styles=add(dialog,'style',`
    .vx-weapon-swap{width:min(720px,94vw);height:auto;max-height:94dvh}
    .vx-weapon-swap nav[hidden]{display:none}
    .vx-weapon-swap .pickup{background:linear-gradient(100deg,#262735,#151f2f);border-left:3px solid var(--finish);margin-bottom:12px}
    .vx-weapon-swap .slots{grid-template-columns:repeat(2,minmax(0,1fr))}
    .vx-weapon-swap article{border-top:2px solid var(--finish);padding:10px 12px}
    .vx-weapon-swap article .identity{display:grid;grid-template-columns:52px 1fr;grid-template-rows:auto auto;gap:0 8px;align-items:end}
    .vx-weapon-swap article img{width:50px;height:48px;grid-row:span 2;align-self:center;object-fit:contain;filter:drop-shadow(0 3px 4px #000)}
    .vx-weapon-swap h3{margin:2px 0 5px;align-self:start}
    .vx-weapon-swap .numbers,.vx-weapon-swap .comparison{font-variant-numeric:tabular-nums}
    .vx-weapon-swap .comparison{padding:6px 8px;margin:5px 0 3px;background:#0d1622;border-radius:4px}
    .vx-weapon-swap .gain{color:#a7e8ba}.vx-weapon-swap .loss{color:#ffb6a2}
    .vx-weapon-swap .slots button{width:100%;margin-top:8px}
    .vx-weapon-swap .slots button:disabled{opacity:.55}
    @media(max-width:480px){.vx-weapon-swap .slots{grid-template-columns:1fr}}
  `);styles.dataset.scope='weapon-swap';
  const stats=(gear:Gear)=>{
    const w=run.f.weapons[gear.id];
    return {damage:finishedDamage(w.dmg,gear),recovery:finishedRecovery(w.recovery,gear)};
  };
  function details(parent:HTMLElement,gear:Gear,place:string){
    const w=run.f.weapons[gear.id],style=finishOf(gear),data=stats(gear);
    parent.style.setProperty('--finish',tint(style.color));
    const identity=add(parent,'div');identity.className='identity';
    const icon=add(identity,'img');icon.src=imageURL('hud-weapon_'+gear.id);icon.alt='';
    add(identity,'small',place+' · '+style.name).style.color=tint(style.color);
    add(identity,'h3',w.name);
    const numbers=add(parent,'p',decimal(data.damage)+' de dany base · '+decimal(data.recovery)+' s de recuperació');
    numbers.className='numbers';
    if(w.guardianGift&&w.desc)add(parent,'p',w.desc);
    if(w.proj==='storm_needle')add(parent,'p','Mantén 0,9 s i deixa anar: '+decimal(data.damage*68/16)+' de dany base carregat. Travessa fins a tres enemics.');
    for(const id of gear.mods){const affix=run.f.rules?.affixes[id];if(affix)add(parent,'p',affix[7])}
    if(gear.q===4&&run.f.rules?.legends[gear.id])add(parent,'p',run.f.rules.legends[gear.id][0]);
  }
  const item=add(main,'article');item.className='pickup';details(item,drop.gear,'Arma a terra');
  add(main,'p','Tria quin espai vols substituir. L’arma equipada quedarà a terra i la podràs recuperar.');
  const slots=add(main,'section');slots.className='slots';
  const incoming=stats(drop.gear);
  for(const slot of [0,1] as const satisfies readonly GearSlot[]){
    const card=add(slots,'article');
    const current=gearAt(run.f,run.arena.p.kit,slot),t=keyName(slot?'KeyK':'KeyJ'),old=stats(current);
    details(card,current,'Equipada · '+t);
    const compare=add(card,'p');compare.className='comparison';
    const dmg=Number((incoming.damage-old.damage).toFixed(1)),time=Number((incoming.recovery-old.recovery).toFixed(2));
    const d=add(compare,'span',signed(dmg)+' de dany');d.className=dmg>0?'gain':dmg<0?'loss':'';
    const r=add(compare,'span',' · '+signed(time)+' s');r.className=time<0?'gain':time>0?'loss':'';
    button(card,'Substitueix '+t,()=>{
      if(loot.exchange(slot))dismiss();
    },true).disabled=!loot.allowed(drop,slot);
    if(!loot.allowed(drop,slot))add(card,'p','Aquesta arma ja és a l’altre espai.');
  }
  document.body.append(dialog);dialog.showModal();cancel.focus();
}
