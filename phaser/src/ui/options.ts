import {imageURL} from '../core/fixture';
import {finishOf,finishedDamage,finishedRecovery} from '../weapons/gear';
import type {Expedition} from '../world/expedition';
import type {Arena} from '../world/arena';
import {panel} from '../sanctuary/menu';
import {eraseCampaign,hasCampaignData} from '../saves/erase-campaign';
import {controls,defaults,keyName,prefs,rebind,storePreferences} from './preferences';

type Options={arena?:Arena;run?:Expedition;done:()=>void;update:()=>void;leave?:()=>void;tab?:string;mainMenu?:boolean};
export function options({arena,run,done,update,leave,tab='Pausa',mainMenu=false}:Options){
  const {dialog,title,nav,add,main,button,status,cancel}=panel(),j=run?.journey;
  let after=done,capture='';
  cancel.textContent=arena?'Continua':'Torna';
  function changed(){
    update();status.textContent=storePreferences()?'Preferències desades en aquest navegador.':'Preferències temporals en aquesta sessió.';
  }
  function show(view:string){
    capture='';main.replaceChildren();nav.replaceChildren();status.textContent='Esc   ·   '+cancel.textContent;
    title(view,run?.r.name??(arena?'Sala de combat':''),run?.r.id!==undefined&&run.r.id>=0?'Llavor '+run.r.seed:'');
    for(const label of [...(arena?['Pausa','Equipament']:[]),'So i pantalla','Controls',...(mainMenu?['Partida']:[])])button(nav,label,()=>show(label),view===label);
    if(view==='Pausa'){
      const h=j?.home;
      add(main,'h3',arena!.f.player.name+'   ·   '+Math.ceil(arena!.p.hp)+' / '+arena!.p.maxHp+' PV');
      if(h){
        if(j?.free)add(main,'p','Expedició lliure · Desament independent');
        else add(main,'p',h.attempts+' expedicions   ·   '+h.wins+' victòries   ·   '+h.kills+' baixes   ·   '+h.defeats+' derrotes');
        add(main,'p',run!.cells+' brases    ·    '+(run!.r.id<0?j!.fragments:run!.features.fragments)+' fragments    ·    '+h.found.length+'/8 passadissos descoberts');
      }
      const row=add(main,'section');
      if(leave)button(row,'Torna al santuari',()=>{
        main.replaceChildren();add(main,'blockquote','Vols abandonar l’expedició? Conservaràs els fragments i els descobriments.');
        button(main,'Abandona i torna',()=>{after=leave;dialog.close()});
      });
      if(!h)button(row,'Santuari',()=>location.assign('?campanya=1'));
      if(!h||j?.free||run?.r.id===-1)button(row,j?.free?'Desa i torna al menú':'Menú principal',()=>location.assign(location.pathname));
      button(row,'Pantalla completa',fullscreen);
    }else if(view==='Equipament'&&arena){
      const {f,p}=arena,rack=add(main,'section');
      p.kit.forEach((id,i)=>{
        const a=add(rack,'article'),gear=f.modifiers?.gear?.find(v=>v.id===id);
        add(a,'img').src=imageURL('hud-weapon_'+id);
        add(a,'small',keyName(i?'KeyK':'KeyJ')+'  ·  '+(j?.data.qualities[gear?.q??0]??'Arma'));
        add(a,'h3',f.weapons[id].name);
        if(gear?.finish)add(a,'p',finishOf(gear).name);
        add(a,'p',f.weapons[id].desc??'');
        add(a,'strong','Dany base '+finishedDamage(f.weapons[id].dmg,gear).toLocaleString('ca')+'  ·  '+finishedRecovery(f.weapons[id].recovery,gear).toLocaleString('ca',{maximumFractionDigits:2})+' s de recuperació');
        add(a,'p',(f.modifiers?.mastery?.[id]??0)+' XP de mestratge');
        for(const m of gear?.mods??[])add(a,'p',f.rules!.affixes[m][7]);
        const skill=f.skills?.[f.classInfo.skills?.[i]??''];
        if(skill)add(a,'p',keyName(i?'KeyR':'KeyE')+' · '+skill.name+' · '+skill.cd+' s');
      });
      if(j){
        add(main,'h3','Relíquies i mutacions');
        const items=j.data.relics.filter(([id])=>j.equipped.has(id)).map(([,name])=>name);
        add(main,'p',[...items,...j.mutations.map(k=>j.data.mutations[k][0])].join(' · ')||(j.free?'Les relíquies es troben durant l’expedició.':'Visita un refugi per equipar relíquies i mutacions.'));
      }
    }else if(view==='Partida'&&mainMenu){
      add(main,'h3','Desament de la campanya');
      add(main,'p','La campanya es desa en aquest navegador. Esborrar-la no canvia els controls, el so ni el desament de l’Expedició lliure.');
      const ask=button(main,'Esborra la partida',()=>{
        main.replaceChildren();
        const warning=add(main,'blockquote','Es perdran el progrés, les armes desbloquejades i les còpies de la campanya d’aquest navegador. No es pot desfer.');
        warning.id='vx-erase-campaign-warning';
        const actions=add(main,'section');
        const back=button(actions,'No, conserva-la',()=>{show(view);main.querySelector('button')?.focus()},true);
        const confirm=button(actions,'Sí, esborra la campanya',()=>{
          confirm.disabled=true;
          try{
            eraseCampaign();
            window.location.replace(window.location.pathname);
          }catch{
            confirm.disabled=false;
            status.textContent='No s’ha pogut esborrar completament. Comprova els permisos del navegador.';
          }
        });
        confirm.setAttribute('aria-describedby',warning.id);
        back.focus();
      });
      ask.disabled=!hasCampaignData();
      if(ask.disabled)add(main,'p','No hi ha cap campanya desada.');
    }else if(view==='Controls'){
      add(main,'p','Prem una acció i després una lletra, espai o un número del 4 al 9. Dues accions poden intercanviar les tecles. Les fletxes, W, V i Maj mantenen la seva funció.');
      const row=add(main,'section');
      for(const [key,name] of Object.entries(controls))button(row,name+'   ·   '+keyName(key),()=>{
        capture=key;status.textContent=name+'   ·   Prem una tecla o Esc per cancel·lar.';
      });
      button(main,'Restaura les tecles',()=>{prefs.bindings=defaults().bindings;show(view);changed()});
    }else{
      const row=add(main,'section');
      for(const [key,name] of [['volume','Volum general'],['music','Música'],['effects','Efectes']] as const){
        const a=add(row,'article'),label=add(a,'label',name),range=add(a,'input'),v=add(a,'strong',prefs[key]+' %');
        range.type='range';range.min='0';range.max='100';range.value=String(prefs[key]);range.id='volume-'+key;label.htmlFor=range.id;
        range.style.accentColor='#f3c078';
        range.oninput=()=>{prefs[key]=Number(range.value);v.textContent=range.value+' %';changed()};
      }
      const other=add(main,'section');
      for(const [key,label] of [['minimap','Minimapa'],['fps','Mostra els FPS'],['reduceMotion','Redueix el moviment visual']] as const){
        const b=button(other,label+'   ·   '+(prefs[key]?'Sí':'No'),()=>{prefs[key]=!prefs[key];show(view);changed()});
        b.setAttribute('aria-pressed',String(prefs[key]));
      }
      button(other,'Pantalla completa',fullscreen);
      const label=add(main,'label','Qualitat dels biomes'),choice=add(label,'select');
      for(const [id,name] of [['auto','Automàtica'],['detail','Detall · 960 × 540'],['fluid','Fluïdesa · 640 × 360']])add(choice,'option',name).value=id;
      choice.value=prefs.quality;choice.onchange=()=>{prefs.quality=choice.value;changed()};
      add(main,'p','S’aplica en entrar al bioma següent. El mode de fluïdesa combina les capes del fons i redueix els efectes de pantalla.');
    }
  }
  function fullscreen(){
    void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
      .catch(()=>{status.textContent='Aquest navegador no permet la pantalla completa.'});
  }
  dialog.onkeydown=ev=>{
    ev.stopPropagation();
    if(!capture||ev.repeat)return;
    ev.preventDefault();
    if(ev.code==='Escape'){capture='';status.textContent='Canvi cancel·lat.';return}
    if(!rebind(capture,ev.code)){status.textContent='Tecla reservada. Tria’n una altra.';return}
    show('Controls');changed();
  };
  dialog.onclose=()=>{dialog.remove();after()};
  document.body.append(dialog);show(tab);dialog.showModal();
}
