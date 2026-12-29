import {modes,trainingMode,type TrainingMode} from '../classes/loadout';
import {imageURL} from '../core/fixture';
import type {Fixture} from '../core/types';
import stylesheet from './loadout-dialog.css?inline';

type Kit = [string, string];
const slotKeys = ['J', 'K'];
const weaponKinds:Record<string,string> = {melee:'Cos a cos', ranged:'A distància', magic:'Màgia'};
const number = new Intl.NumberFormat('ca', {maximumFractionDigits:2});

function element<K extends keyof HTMLElementTagNameMap>(tag:K, name='', text=''){
  const node=document.createElement(tag);
  node.className=name;
  node.textContent=text;
  return node;
}

function icon(id:string){
  const image=element('img');
  image.alt='';
  image.draggable=false;
  image.src=imageURL('hud-weapon_'+id);
  return image;
}

function button(name:string, action:()=>void){
  const node=element('button',name);
  node.type='button';
  node.onclick=action;
  return node;
}

// Keep focus inside the modal. One tab stop per group, arrows within a group.
function selectGroup(buttons:HTMLButtonElement[], selected:number){
  buttons.forEach((node,i)=>{
    node.setAttribute('aria-pressed',String(i===selected));
    node.tabIndex=i===selected?0:-1;
  });
}

function navigate(group:HTMLElement,buttons:HTMLButtonElement[]){
  group.addEventListener('keydown',event=>{
    const i=buttons.indexOf(event.target as HTMLButtonElement);
    if(i<0)return;
    const columns=getComputedStyle(group).gridTemplateColumns.split(' ').length;
    const offsets:Record<string,number>={ArrowLeft:-1,ArrowRight:1,ArrowUp:-columns,ArrowDown:columns};
    const delta=offsets[event.key];
    if(delta===undefined)return;
    event.preventDefault();
    buttons[(i+delta+buttons.length)%buttons.length].focus();
  });
}

export function openLoadout(f:Fixture,onAccept:(id:string,kit:Kit,skills:Kit,mode:TrainingMode)=>void,onCancel:()=>void):void{
  const classes=f.classes;
  if(!classes||!Object.keys(classes).length){onCancel();return}
  const ids=Object.keys(classes);
  const items=Object.keys(f.weapons);
  let current=ids.find(id=>id===f.classInfo.id)??ids[0];
  let kit:Kit=[...f.kit];
  let active=0;
  let abilities:Kit=[...(f.classInfo.skills??['granada','trampa'])];
  let mode=trainingMode(new URLSearchParams(location.search));

  // Styles stay inside the Vite entry so the offline benchmark needs no CSS request.
  const dialog=element('dialog','vx-loadout');
  dialog.setAttribute('aria-labelledby','vx-title');
  dialog.innerHTML=`
    <header>
      <div><small>Vortex · Sala de proves</small><h2 id="vx-title">Equipament</h2></div>
      <label class="vx-mode">Millores <select aria-label="Millores"></select></label>
      <button type="button" class="vx-close"><kbd>Esc</kbd> Torna</button>
    </header>
    <div class="vx-content">
      <section>
        <h3 id="vx-class-title">Classe</h3>
        <div class="vx-classes" role="group" aria-labelledby="vx-class-title"></div>
      </section>
      <section>
        <div class="vx-stats"></div>
        <div class="vx-skills"></div>
        <div class="vx-slots" role="group" aria-label="Tria l’arma que vols canviar"></div>
        <h3 id="vx-armory"></h3>
        <div class="vx-weapons" role="group" aria-labelledby="vx-armory"></div>
        <div class="vx-detail" aria-live="polite"></div>
      </section>
    </div>
    <footer>
      <button type="button" class="vx-reset">Equip inicial de la classe</button>
      <button type="button" class="vx-start">Reinicia el combat</button>
    </footer>`;
  dialog.append(element('style','',stylesheet));
  const get=(selector:string)=>dialog.querySelector<HTMLElement>(selector)!;
  const stats=get('.vx-stats'),skills=get('.vx-skills'),detail=get('.vx-detail');
  const grid=get('.vx-weapons'),slots=get('.vx-slots'),list=get('.vx-classes');
  const reset=get('.vx-reset');
  const picker=dialog.querySelector<HTMLSelectElement>('.vx-mode select')!;
  for(const [id,title] of Object.entries(modes)){
    const opt=element('option','',title);
    opt.value=id;
    picker.append(opt);
  }
  picker.value=mode;
  picker.onchange=()=>{mode=picker.value as TrainingMode;inspect(kit[active])};
  function defaults(){
    abilities=[...(classes![current].skills??abilities)];
    kit=[...(classes![current].weapons??f.kit)];
    active=0;
    refresh();
  }
  const choices=ids.map(id=>{
    const c=classes[id];
    const node=button('vx-class',()=>{current=id;defaults()});
    const names:Record<string,string>={espadatxi:'Espadatxí',assassi:'Assassí'};
    node.append(icon(c.weapons?.[0]??f.kit[0]),element('span','',names[id]??c.name??id));
    return node;
  });
  const targets=slotKeys.map((key,i)=>{
    const node=button('vx-slot',()=>{active=i;refresh()});
    node.append(element('kbd','',key),icon(kit[i]),element('span'));
    return node;
  });
  function inspect(id:string){
    const w=f.weapons[id];
    const info=[weaponKinds[w.kind],number.format(w.dmg)+' de dany base'];
    if(w.proj==='storm_needle')info.splice(1,1,w.desc!);
    if(w.guardianGift&&w.desc)info.push(w.desc);
    if(w.combo>1)info.push('Combo de '+w.combo);
    if(w.ammo)info.push(number.format(w.ammo[0])+(w.ammo[1]===0?' usos per expedició · no es recarrega':' de munició base'));
    const technique=mode==='mastery'?f.rules?.signatures[id]:mode==='legend'?f.rules?.legends[id]:undefined;
    const hint=mode==='paths'?'X per saltar a l’aire, Z per protegir-te.':
      mode==='engraved'?'Tots els gravats de cada arma estan actius.':info.join(' · ');
    detail.replaceChildren(element('strong','',technique?.[0]??w.name),element('span','',technique?.[1]??hint));
  }
  const weapons=items.map(id=>{
    const node=button('vx-item',()=>{
      if(kit[1-active]===id)kit[1-active]=kit[active];
      kit[active]=id;
      refresh();
    });
    node.append(icon(id));
    node.setAttribute('aria-label',f.weapons[id].name);
    node.onpointerenter=node.onfocus=()=>inspect(id);
    return node;
  });
  list.append(...choices);
  slots.append(...targets);
  grid.append(...weapons);
  grid.onpointerleave=()=>inspect(kit[active]);
  grid.addEventListener('focusout',()=>inspect(kit[active]));
  navigate(list,choices);
  navigate(slots,targets);
  navigate(grid,weapons);

  function refresh(){
    const c=classes![current];
    selectGroup(choices,ids.indexOf(current));
    selectGroup(targets,active);
    selectGroup(weapons,items.indexOf(kit[active]));
    stats.replaceChildren();
    for(const [label,value] of [['Vida',String(c.hp??f.player.maxHp)],['Dany','×'+number.format(c.dmg)],['Velocitat','×'+number.format(c.speed)]]){
      const metric=element('span','',label);
      metric.append(element('b','',value));
      stats.append(metric);
    }
    skills.replaceChildren();
    for(const [i,key] of ['E','R'].entries()){
      const hint=element('span'),select=element('select');
      select.setAttribute('aria-label','Habilitat '+key);
      for(const [id,skill] of Object.entries(f.skills??{})){
        const option=element('option','',skill.name);
        option.value=id;
        select.append(option);
      }
      select.value=abilities[i];
      select.onchange=()=>{
        if(abilities[1-i]===select.value)abilities[1-i]=abilities[i];
        abilities[i]=select.value;
        refresh();
        skills.querySelectorAll('select')[i].focus();
      };
      hint.append(element('kbd','',key),select);
      skills.append(hint);
    }
    const flask=element('span');
    flask.append(element('kbd','','F'),'Mantén per beure');
    skills.append(flask);
    for(const [i,target] of targets.entries()){
      target.querySelector('img')!.src=imageURL('hud-weapon_'+kit[i]);
      target.querySelector('span')!.textContent=f.weapons[kit[i]].name;
    }
    get('#vx-armory').textContent='Tria una arma per a '+slotKeys[active];
    weapons.forEach((node,i)=>{
      const slot=kit.indexOf(items[i]);
      if(slot<0)delete node.dataset.slot;
      else node.dataset.slot=slotKeys[slot];
    });
    inspect(kit[active]);
    (reset as HTMLButtonElement).disabled=kit.every((id,i)=>id===c.weapons?.[i])&&abilities.every((id,i)=>id===c.skills?.[i]);
  }
  reset.onclick=defaults;
  get('.vx-close').onclick=()=>dialog.close();
  get('.vx-start').onclick=()=>dialog.close('start');
  dialog.onkeydown=event=>{
    event.stopPropagation();
    if(event.target instanceof HTMLSelectElement||event.altKey||event.ctrlKey||event.metaKey)return;
    const slot=slotKeys.indexOf(event.key.toUpperCase());
    if(slot>=0){
      event.preventDefault();
      targets[slot].click();
      weapons[items.indexOf(kit[active])].focus();
    }
  };
  dialog.onclose=()=>{
    dialog.remove();
    if(dialog.returnValue==='start')onAccept(current,kit,abilities,mode);
    else onCancel();
  };
  refresh();
  document.body.append(dialog);
  choices[ids.indexOf(current)].autofocus=true;
  dialog.showModal();
}
