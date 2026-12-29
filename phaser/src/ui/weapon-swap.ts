import {imageURL} from '../core/fixture';
import {panel} from '../sanctuary/menu';
import {finishOf,finishedDamage,finishedRecovery,gearAt,type Gear,type GearSlot} from '../weapons/gear';
import type {Expedition} from '../world/expedition';
import {keyName} from './preferences';
import {weaponBar,weaponDifference,weaponScale,weaponsMetrics} from './weapon-metrics';

const number=new Intl.NumberFormat('ca',{maximumFractionDigits:2});
const decimal=(x:number)=>number.format(x);
const signed=(x:number)=>x>0?'+'+decimal(x):decimal(x);
const tint=(x:number)=>'#'+x.toString(16).padStart(6,'0');

export function swapWeapons(run:Expedition,close:()=>void){
  const loot=run.weaponLoot,drop=loot.selected;
  if(!drop){close();return}
  const {dialog,title,main,nav,cancel,status,add,button}=panel();
  dialog.classList.add('vx-weapon-swap');
  const pillar=drop.pillar!==undefined;
  nav.hidden=true;cancel.textContent=pillar?'Torna als pilars':'Deixa-la a terra';
  title('Canvia d’arma');
  dialog.setAttribute('aria-label','Canvia d’arma');
  status.textContent=pillar?'Esc · Surt sense agafar res':'Esc · Deixa-la a terra';
  const dismiss=()=>{
    dialog.onclose=null;loot.cancel();
    if(dialog.open)dialog.close();
    dialog.remove();close();
  };
  dialog.onclose=dismiss;
  dialog.oncancel=e=>{e.preventDefault();dismiss()};
  cancel.onclick=dismiss;
  const styles=add(dialog,'style',`
    .vx-weapon-swap{width:min(780px,94vw);height:auto;max-height:94dvh}
    .vx-weapon-swap nav[hidden]{display:none}
    .vx-weapon-swap header,.vx-weapon-swap footer{padding-block:11px}
    .vx-weapon-swap .pickup{background:linear-gradient(100deg,#262735,#151f2f);border-left:3px solid var(--finish);margin-bottom:12px}
    .vx-weapon-swap .slots{grid-template-columns:repeat(2,minmax(0,1fr))}
    .vx-weapon-swap article{border-top:2px solid var(--finish);padding:10px 12px}
    .vx-weapon-swap article .identity{display:grid;grid-template-columns:52px 1fr;grid-template-rows:auto auto;gap:0 8px;align-items:end}
    .vx-weapon-swap article img{width:50px;height:48px;grid-row:span 2;align-self:center;object-fit:contain;filter:drop-shadow(0 3px 4px #000)}
    .vx-weapon-swap h3{margin:2px 0 5px;align-self:start}
    .vx-weapon-swap article .metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:6px 0}
    .vx-weapon-swap .metrics dt,.vx-weapon-swap .metrics dd{margin:0}
    .vx-weapon-swap .metrics dd{display:contents}
    .vx-weapon-swap .metrics dt{color:#e0d7c6;font-size:12px;align-self:center}
    .vx-weapon-swap .metrics small{font-weight:500;letter-spacing:0;text-transform:none;color:#b9c9c6;font-size:10px;grid-column:1/-1}
    .vx-weapon-swap .metrics strong{color:#f8e9c9;font:700 14px system-ui;justify-self:end;white-space:nowrap;margin:0}
    .vx-weapon-swap .metrics .metric{display:grid;gap:3px 4px;grid-template-columns:minmax(0,1fr) auto;padding:6px 7px;background:#101818;border:1px solid #83857550;border-radius:4px}
    .vx-weapon-swap .metrics .meter{display:block;height:5px;grid-column:1/-1;border-radius:1px;background:#38423e;overflow:hidden}
    .vx-weapon-swap .metrics .meter span{display:block;height:100%;width:var(--amount);background:#e8bc78}
    .vx-weapon-swap .metrics [data-metric="recovery"] .meter span{background:#7dd8d0}
    .vx-weapon-swap .metrics,.vx-weapon-swap .comparison{font-variant-numeric:tabular-nums}
    .vx-weapon-swap .comparison{display:flex;flex-wrap:wrap;justify-content:space-between;gap:4px 8px}
    .vx-weapon-swap .comparison{padding:6px 8px;margin:5px 0 3px;background:#0d1622;border-radius:4px}
    .vx-weapon-swap .gain{color:#a7e8ba}.vx-weapon-swap .loss{color:#ffb6a2}
    .vx-weapon-swap .slots button{width:100%;margin-top:auto}
    .vx-weapon-swap .metric-note{font-size:11px;color:#c6cbbc}
    .vx-weapon-swap .slots button:disabled{opacity:.55}
    @media(max-width:620px){.vx-weapon-swap .slots{grid-template-columns:1fr}}
    @media(max-width:365px){.vx-weapon-swap .metrics .metric{grid-template-columns:1fr}.vx-weapon-swap .metrics strong{justify-self:start}}
    @media(min-width:621px){.vx-weapon-swap .pickup .metrics{width:calc((100% - 38px) / 2)}}
  `);styles.dataset.scope='weapon-swap';
  const stats=(gear:Gear)=>{
    const w=run.f.weapons[gear.id];
    return {damage:finishedDamage(w.dmg,gear),recovery:finishedRecovery(w.recovery,gear)};
  };
  const currentGear=[gearAt(run.f,run.arena.p.kit,0),gearAt(run.f,run.arena.p.kit,1)] as const;
  const incoming=stats(drop.gear),scale=weaponScale([incoming,...currentGear.map(stats)]);
  function details(parent:HTMLElement,gear:Gear,place:string,isOffer=false){
    const w=run.f.weapons[gear.id],style=finishOf(gear),data=stats(gear);
    parent.style.setProperty('--finish',tint(style.color));
    const identity=add(parent,'div');identity.className='identity';
    const icon=add(identity,'img');icon.src=imageURL('hud-weapon_'+gear.id);icon.alt='';
    add(identity,'small',place+' · '+style.name).style.color=tint(style.color);
    add(identity,'h3',w.name);
    const metrics=add(parent,'dl');metrics.className='metrics';
    for(const m of weaponsMetrics){
      const metric=add(metrics,'div');metric.className='metric';metric.dataset.metric=m.id;
      add(metric,'dt',m.name);
      const info=add(metric,'dd');
      add(info,'strong',decimal(data[m.id])+m.units);
      const meter=add(info,'span');meter.className='meter';meter.setAttribute('aria-hidden','true');
      add(meter,'span').style.setProperty('--amount',weaponBar(data[m.id],scale[m.id])+'%');
      if(isOffer)add(info,'small',m.better);
    }
    if(w.guardianGift&&w.desc)add(parent,'p',w.desc);
    if(w.proj==='storm_needle')add(parent,'p','Mantén 0,9 s i deixa anar: '+decimal(data.damage*68/16)+' de dany base carregat. Travessa fins a tres enemics.');
    for(const id of gear.mods){const affix=run.f.rules?.affixes[id];if(affix)add(parent,'p',affix[7])}
    if(gear.q===4&&run.f.rules?.legends[gear.id])add(parent,'p',run.f.rules.legends[gear.id][0]);
  }
  const item=add(main,'article');item.className='pickup';details(item,drop.gear,pillar?'Arma del pilar':'Arma a terra',true);
  add(main,'p','Escala comuna per a cada estadística. Una barra de recuperació més curta vol dir que pots tornar a atacar més aviat.').className='metric-note';
  add(main,'p','Tria quin espai vols substituir. L’arma equipada quedarà a terra i la podràs recuperar.');
  if(pillar)add(main,'p','Només pots triar una arma dels tres pilars. Si surts ara, encara podràs comparar les altres.');
  const slots=add(main,'section');slots.className='slots';
  for(const slot of [0,1] as const satisfies readonly GearSlot[]){
    const card=add(slots,'article');
    const current=currentGear[slot],t=keyName(slot?'KeyK':'KeyJ'),old=stats(current);
    details(card,current,'Equipada · '+t);
    const compare=add(card,'p');compare.className='comparison';
    for(const m of weaponsMetrics){
      const difference=weaponDifference(m.id,incoming,old);
      const cue=difference.trend==='gain'?'↑ Millora':difference.trend==='loss'?'↓ Empitjora':'= Igual';
      const delta=add(compare,'span',m.name+': '+signed(difference.value)+m.units+' · '+cue);
      delta.className=difference.trend;
    }
    button(card,'Substitueix '+t,()=>{
      if(loot.exchange(slot))dismiss();
    },true).disabled=!loot.allowed(drop,slot);
    if(!loot.allowed(drop,slot))add(card,'p','Aquesta arma ja és a l’altre espai.');
  }
  document.body.append(dialog);dialog.showModal();cancel.focus();
}
