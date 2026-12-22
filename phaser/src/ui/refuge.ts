import {imageURL} from '../core/fixture';
import type {Expedition} from '../world/expedition';
import {Refuge,type Gear} from '../campaign/refuge';
import styles from './refuge.css?inline';
import {armory} from './armory';
import {brases,emberWords} from '../progression/currency';

type Tab='Rutes'|'Mercat'|'Forja'|'Mutacions'|'Relíquies'|'Plànols';
export function openRefuge(run:Expedition,travel:(id:number)=>void){
  const home=new Refuge(run),{j}=home,{f}=run;
  const dialog=document.createElement('dialog');
  dialog.className='vx-refuge';
  dialog.setAttribute('aria-labelledby','refuge-title');
  dialog.innerHTML=`<style>${styles}</style>
    <header><div><small></small><h2 id="refuge-title">Refugi dels caminants</h2></div>
    <div class="purse"><strong></strong><span></span></div></header>
    <nav aria-label="Serveis del refugi"></nav><main></main>
    <footer><span role="status"></span><button>Tria una ruta →</button></footer>`;
  const content=dialog.querySelector('main')!,nav=dialog.querySelector('nav')!;
  const status=dialog.querySelector<HTMLElement>('[role="status"]')!;
  const forward=dialog.querySelector('footer button') as HTMLButtonElement;
  const ready='Vida i flascons recuperats'+(home.reward?' · Lliuraments completats · +'+home.reward+' brases':'');
  let tab:Tab='Rutes',draft=j.mutations.slice();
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
    add(parent,'small',j.data.qualities[item.q]);
    add(parent,'h3',f.weapons[item.id].name);
    for(const k of item.mods)add(parent,'p',f.rules!.affixes[k][7]);
    if(item.q===4)add(parent,'p',f.rules!.legends[item.id]?.[0]??'');
  }
  function respond(error:string,success:string){
    if(error){status.textContent=error;return}
    render(success);
  }
  function routes(){
    add(content,'h3','Cap on vols anar?');
    const row=add(content,'section','');
    for(const id of run.routes){
      const [kind,amount]=j.data.bonuses[id],bonus=j.benefits.route??0;
      const b=button(row,'',()=>{
        if(!home.leave(id))return;
        dialog.close();dialog.remove();travel(id);
      });
      b.className='destination';
      add(b,'small','Grau '+(f.difficultyRules!.tiers[id]+1)+' / 5');
      add(b,'strong',f.difficultyRules!.names[id]);
      const reward=amount?'+'+amount+(kind==='cells'?' brases':' de vida màxima'):'Tram final';
      add(b,'span',reward+(bonus?' · +'+bonus+' brases':'')+'   →');
    }
    const kit=add(content,'section','');
    for(const [i,item] of home.gear.entries()){
      const card=add(kit,'article','');card.className='equipped';
      const image=add(card,'img','');image.src=imageURL('hud-weapon_'+item.id);image.alt='';
      add(card,'small',(i?'K':'J')+' · '+j.data.qualities[item.q]);
      add(card,'h3',f.weapons[item.id].name);
    }
    add(content,'p',j.mutations.length?'Mutacions · '+j.mutations.map(k=>j.data.mutations[k][0]).join(' · '):'Pots equipar fins a tres mutacions abans de marxar.');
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
  function open(t:Tab){
    if(t!==tab)draft=j.mutations.slice();
    tab=t;render(t==='Mutacions'?'Tria fins a tres mutacions i confirma la selecció.':'');
  }
  function render(note:string){
    dialog.querySelector('header small')!.textContent=run.r.name+' · Ruta '+j.completed.size;
    dialog.querySelector('.purse strong')!.textContent=j.cells+' brases';
    dialog.querySelector('.purse span')!.textContent=j.maxHp+' vida · '+j.fragments+' fragments';
    status.textContent=note;
    for(const b of Array.from(nav.querySelectorAll('button')))b.setAttribute('aria-pressed',String(b.textContent===tab));
    content.replaceChildren();forward.hidden=tab==='Rutes';
    forward.textContent=tab==='Mutacions'?'Confirma '+draft.length+'/3 · '+(home.confirmed?'40 brases':'Gratuït'):'Tria una ruta →';
    forward.onclick=()=>{
      if(tab!=='Mutacions')return open('Rutes');
      const error=home.confirm(draft);
      if(error){status.textContent=error;return}
      tab='Rutes';render('Mutacions confirmades.');
    };
    ({Rutes:routes,Mercat:market,Forja:forge,Mutacions:mutations,Relíquies:relics,Plànols:plans})[tab]();
  }
  for(const name of ['Rutes','Mercat','Forja','Mutacions','Relíquies'] as const)button(nav,name,()=>open(name));
  if(j.home)button(nav,'Plànols',()=>open('Plànols'));
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.oncancel=e=>{e.preventDefault();open('Rutes')};
  document.body.append(dialog);render(ready);dialog.showModal();
}
