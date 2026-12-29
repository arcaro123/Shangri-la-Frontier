import {fragmentLabel} from '../rendering/memory-fragment';
import {imageURL} from '../core/fixture';
import {finishOf,finishedDamage,finishedRecovery} from '../weapons/gear';
import type {Refuge,Gear} from '../campaign/refuge';
import styles from './refuge.css?inline';
import {armory} from './armory';
import {brases,emberWords} from '../progression/currency';

export type RefugeService='Mercat'|'Forja'|'Mutacions'|'Relíquies'|'Plànols';
export function openRefugeService(home:Refuge,service:RefugeService,save:()=>void,back:()=>void){
  const {j,g:run}=home,{f}=run;
  const dialog=document.createElement('dialog');
  dialog.className='vx-refuge';
  dialog.setAttribute('aria-labelledby','refuge-title');
  dialog.innerHTML=`<style>${styles}</style>
    <header><div><small></small><h2 id="refuge-title"></h2></div>
    <div class="purse"><strong></strong><span></span></div></header>
    <main></main>
    <footer><button data-back>Torna a la sala</button><span role="status"></span><button data-confirm>Confirma</button></footer>`;
  const content=dialog.querySelector('main')!;
  const status=dialog.querySelector<HTMLElement>('[role="status"]')!;
  const forward=dialog.querySelector<HTMLButtonElement>('[data-confirm]')!;
  dialog.querySelector<HTMLButtonElement>('[data-back]')!.onclick=()=>dialog.close();
  let draft=j.mutations.slice();
  function add<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,text:string){
    const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;
  }
  function button(parent:HTMLElement,label:string,action:()=>void,disabled=false){
    const b=add(parent,'button',label);
    b.disabled=disabled;b.onclick=action;return b;
  }
  function describe(parent:HTMLElement,item:Gear){
    const icon=add(parent,'img','');
    icon.src=imageURL('hud-weapon_'+item.id);icon.alt='';
    const w=f.weapons[item.id];
    add(parent,'small',j.data.qualities[item.q]+' · '+finishOf(item).name);
    add(parent,'h3',w.name);
    add(parent,'p',finishedDamage(w.dmg,item).toLocaleString('ca')+' de dany base · '+finishedRecovery(w.recovery,item).toLocaleString('ca',{maximumFractionDigits:2})+' s de recuperació');
    if(w.guardianGift&&w.desc)add(parent,'p',w.desc);
    for(const k of item.mods)add(parent,'p',f.rules!.affixes[k][7]);
    if(item.q===4)add(parent,'p',f.rules!.legends[item.id]?.[0]??'');
  }
  function respond(error:string,success:string){
    if(error){status.textContent=error;return}
    save();render(success);
  }
  function market(){
    const row=add(content,'section','');
    for(const [i,offer] of home.offers.entries()){
      const card=add(row,'article','');
      describe(card,offer.item);
      add(card,'strong',offer.sold?'Venut':home.price(i)+' brases');
      const actions=add(card,'div','');
      for(const slot of [0,1] as const)button(actions,slot?'Compra K':'Compra J',()=>{
        respond(home.buy(i,slot),'Arma equipada. Pots recuperar l’anterior abans de marxar.');
      },offer.sold);
    }
    button(content,'Renova les ofertes · 45 brases',()=>respond(home.renew(),'Ofertes renovades.'),home.renewed);
    if(j.benefits.trade)add(content,'p','Descompte aplicat a la pròxima compra · '+j.benefits.trade+' brases');
    for(const [i,item] of home.left.entries()){
      const rack=add(content,'div','');rack.className='rack';
      add(rack,'span',f.weapons[item.id].name+' · '+j.data.qualities[item.q]);
      for(const slot of [0,1] as const)button(rack,slot?'Equipa K':'Equipa J',()=>respond(home.swap(i,slot),'Arma recuperada.'));
    }
  }
  function forge(){
    const row=add(content,'section','');
    for(const slot of [0,1] as const){
      const card=add(row,'article',''),cost=home.cost(slot);
      describe(card,home.gear[slot]);
      const action=cost?'Millora '+(slot?'K':'J')+' · '+cost+' brases':'Qualitat màxima';
      button(card,action,()=>respond(home.forge(slot),'Arma millorada.'),!cost);
    }
    add(content,'p','Cada millora afegeix un modificador compatible fins a la qualitat èpica.');
    if(j.benefits.forge)add(content,'p','Descompte aplicat a la pròxima millora · '+j.benefits.forge+' brases');
  }
  function plans(){
    if(!j.home)return;
    const reserve=add(content,'div','');reserve.className='rack';
    add(reserve,'span','Reserva al santuari · '+brases(j.home.emberReserve));
    for(const amount of [25,75])button(reserve,'Desa '+brases(amount)+' a la reserva',()=>
      respond(home.reserve(amount),'Reserva actualitzada. La conservaràs quan acabi l’expedició.'),j.cells<amount);
    armory(content,f,j.home,j.cells,id=>respond(home.unlockWeapon(id),'Plànol après. Ara aquesta arma pot sortir als cofres nous.'));
  }
  function relics(){
    const row=add(content,'section','');row.className='mutations';
    for(const [key,name,detail] of j.data.relics){
      const owned=j.owned.has(key),active=j.equipped.has(key);
      const b=button(row,'',()=>respond(j.relic(key),'Relíquies equipades · '+j.equipped.size+'/2'),!owned);
      b.setAttribute('aria-pressed',String(active));
      add(b,'small',active?'Activa':owned?'Disponible':'Per descobrir');
      add(b,'strong',owned?name:'Relíquia desconeguda');
      if(owned)add(b,'span',emberWords(detail));
    }
    const pairs=j.data.combos.filter(([keys])=>keys.every(k=>j.equipped.has(k))).map(([,name])=>name);
    add(content,'p',pairs.length?'Combinació activa · '+pairs.join(' · '):'Pots dur dues relíquies alhora. Algunes combinacions en reforcen els efectes.');
  }
  function mutations(){
    const row=add(content,'section','');row.className='mutations';
    for(const [key,[name,group,required,description]] of Object.entries(j.data.mutations)){
      const active=draft.includes(key),available=home.unlocked(key);
      const b=button(row,'',()=>{
        if(!active&&draft.length===3){status.textContent='Ja has triat tres mutacions.';return}
        draft=active?draft.filter(v=>v!==key):[...draft,key];render('Confirma la tria abans de canviar de pestanya.');
      },!available);
      b.setAttribute('aria-pressed',String(active));b.title=description;
      add(b,'small',available?group:required+' biomes necessaris');
      add(b,'strong',(active?'✓ ':'')+name);
      add(b,'span',description);
    }
  }
  function render(note:string){
    dialog.querySelector('header small')!.textContent='Refugi dels caminants';
    dialog.querySelector('header h2')!.textContent=service;
    dialog.querySelector('.purse strong')!.textContent=j.cells+' brases';
    fragmentLabel(dialog.querySelector<HTMLElement>('.purse span')!,j.maxHp+' vida · '+j.fragments+' fragments');
    status.textContent=note;
    content.replaceChildren();forward.hidden=service!=='Mutacions';
    forward.textContent='Confirma '+draft.length+'/3 · '+(home.confirmed?'40 brases':'Gratuït');
    forward.onclick=()=>respond(home.confirm(draft),'Mutacions confirmades.');
    ({Mercat:market,Forja:forge,Mutacions:mutations,Relíquies:relics,Plànols:plans})[service]();
  }
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.oncancel=e=>{e.preventDefault();dialog.close()};
  dialog.onclose=()=>{dialog.remove();back()};
  document.body.append(dialog);render('');dialog.showModal();
}
