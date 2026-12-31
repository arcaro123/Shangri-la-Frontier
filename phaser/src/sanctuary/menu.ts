import {fragmentLabel} from '../rendering/memory-fragment';
import {imageURL} from '../core/fixture';
import type {Expedition} from '../world/expedition';
import {parseSeed,travelURL} from '../world/region';
import {restoreCost,build,reason,learn} from '../progression/guild';
import styles from '../ui/refuge.css?inline';
import {prologue} from '../narrative/intro';
import {armory} from '../ui/armory';
import {blueprint} from '../progression/armory';
import {outfits,residentCrest} from './resident-art';
import {residentJobs,residentSpeech} from './conversation';
import {ioraGallery} from '../narrative/iora-gallery';
import {neriEarlyGuardians} from '../narrative/neri-early-guardians';
import {isStation,stationLinks,stations} from './stations';

export function panel(){
  const dialog=document.createElement('dialog');
  dialog.className='vx-refuge vx-guild';
  dialog.innerHTML=`<style>${styles}
  .vx-guild nav{overflow:auto;flex-shrink:0}.vx-guild nav button{white-space:nowrap}
  .vx-guild .selected{color:#181d26;background:#f2c780;border-color:#ffe8b5}
  .vx-guild select,.vx-guild input{font:15px system-ui;color:#eee8df;border:1px solid #5d7087;background:#111b26;padding:7px;margin:4px 8px;max-width:230px}
  .vx-guild .resident{position:relative;display:grid;place-items:center;min-height:110px;margin:0 0 11px;overflow:hidden;
    background:radial-gradient(ellipse at 50% 70%,color-mix(in srgb,var(--resident) 26%,#111b29),#121b27 70%);border:1px solid color-mix(in srgb,var(--resident) 50%,#1a2636);border-radius:8px}
  .vx-guild .resident img{width:103px;height:103px;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #0e1020)}
  .vx-guild .resident svg{position:absolute;width:24px;height:24px;top:8px;left:8px;padding:4px;box-sizing:content-box;background:#161c28;border-radius:4px;border:1px solid currentColor}
  .vx-guild .resident figcaption{color:inherit;font:600 10px system-ui;letter-spacing:.065em;text-transform:uppercase;padding:3px 5px 7px;text-align:center}
  .vx-guild .face{width:142px;margin:0;align-content:center;min-height:130px}
  .vx-guild .face img{width:126px;height:126px}
  .vx-guild .parley{display:grid;grid-template-columns:154px minmax(0,1fr);gap:14px;align-items:start}
  .vx-guild .parley aside{display:grid;gap:7px}.vx-guild .parley aside small{line-height:1.55}
  .vx-guild .parley .reply,.vx-guild .parley .prompt{padding:10px 12px;border-radius:4px;background:#1a293a;margin:5px 0;color:#e3dee0;font-size:14px}
  .vx-guild .parley .reply{border-left:2px solid #dcb075;font-family:Georgia,serif;font-size:17px}
  .vx-guild .parley .prompt{border-left:2px solid #7d8caa;color:#b9c9de;overflow-wrap:anywhere}
  .vx-guild .parley .thread{overflow:auto;max-height:191px;min-height:72px;margin:6px 0;scrollbar-color:#9c794c #11161e}
  .vx-guild .parley form{display:flex;align-items:stretch;gap:6px}
  .vx-guild .parley form input{margin:0;flex:1;min-width:0;max-width:none;box-sizing:border-box}
  .vx-guild .parley form button{white-space:nowrap}
  @media(max-width:600px){.vx-guild .parley{grid-template-columns:105px minmax(0,1fr);gap:9px}.vx-guild .face{width:100px;min-height:118px}.vx-guild .face img{width:95px;height:95px}}
  @media(max-width:450px){.vx-guild .parley{grid-template-columns:1fr}.vx-guild .parley aside{display:flex;align-items:center;gap:8px}.vx-guild .face{align-content:center;min-height:60px;width:82px}.vx-guild .face img{width:57px;height:57px}.vx-guild .face figcaption{display:none}}
  .vx-guild blockquote{margin:8px 0 15px;line-height:1.55;font:20px/1.45 Georgia;color:#e8dfcb}
  .vx-guild .start{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .vx-guild button:disabled{opacity:.68}
  .vx-guild[data-station]{border-color:var(--station,#c59f61)}
  .vx-guild[data-station] h2{color:var(--station,#ffe3b1)}
  .vx-guild .station-banner{display:grid;grid-template-columns:48px minmax(0,1fr);gap:13px;
    align-items:center;padding:12px 14px;margin:0 0 15px;border-block:1px solid color-mix(in srgb,var(--station) 55%,#283443);
    background:linear-gradient(90deg,color-mix(in srgb,var(--station) 16%,#161e2a),#151d28 78%)}
  .vx-guild .station-banner b{font:30px Georgia;color:var(--station);text-align:center}
  .vx-guild .station-banner p{color:#e4e6e9;margin:0;font:15px/1.45 Georgia}
  .vx-guild .travel-kit{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:14px 0}
  .vx-guild .travel-kit button{text-align:left;padding:12px}
  .vx-guild .travel-kit b{display:block;color:var(--station);margin-top:5px}
  .vx-guild .class-card{display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:8px}
  .vx-guild .class-card img{width:50px;height:40px;object-fit:contain;image-rendering:pixelated}
  .vx-guild .class-card.selected h3,.vx-guild .class-card.selected small{color:#222634}
  .vx-guild [data-action=depart]{background:#e2af6c;color:#151c27;border-color:#ffe0a6}

  .vx-guild .cover{float:right;width:38%;margin-left:20px;image-rendering:pixelated;mask-image:linear-gradient(to right,transparent,#000 20%)}
  </style><header><div><small>VORTEX</small><h2></h2></div><div class="purse"><strong></strong><span></span></div></header>
  <nav></nav><main></main><footer><span role="status"></span><button>Continua</button></footer>`;
  const main=dialog.querySelector('main')!,nav=dialog.querySelector('nav')!,cancel=dialog.querySelector('footer button') as HTMLButtonElement;
  const status=dialog.querySelector<HTMLElement>('[role=status]')!;
  const add=<K extends keyof HTMLElementTagNameMap>(to:HTMLElement,tag:K,text='')=>{
    const v=document.createElement(tag);fragmentLabel(v,text);to.append(v);return v;
  };
  function button(parent:HTMLElement,label:string,click:()=>void,selected=false){
    const b=add(parent,'button',label);b.onclick=click;if(selected)b.className='selected';return b;
  }
  const title=(name:string,amount='',extra='')=>{
    dialog.querySelector('h2')!.textContent=name;
    fragmentLabel(dialog.querySelector('strong')!,amount);dialog.querySelector('header span')!.textContent=extra;
  };
  cancel.onclick=()=>dialog.close();
  dialog.onkeydown=e=>e.stopPropagation();
  return {dialog,main,nav,cancel,status,add,button,title};
}

export function guildMenu(run:Expedition,initial:string,travel:(url:string)=>void,close:()=>void,options:()=>void,nearResident?:string){
  const j=run.journey!,h=j.home!,d=h.book,f=run.f;
  const {dialog,main,nav,cancel,status,add,button,title}=panel();
  let selected='paths',after=close;
  const messages:{kind:'prompt'|'reply';text:string}[]=[];
  function resident(parent:HTMLElement,key:string,face=false){
    const figure=add(parent,'figure');
    figure.className='resident'+(face?' face':'');
    const outfit=outfits[key];
    if(outfit){
      const color='#'+outfit.light.toString(16).padStart(6,'0');
      figure.style.setProperty('--resident',color);
      figure.style.color=color;
      figure.insertAdjacentHTML('beforeend',residentCrest(key));
    }
    const pic=add(figure,'img');pic.alt='';pic.src=imageURL('home/'+key+'_portrait');
    if(outfit)add(figure,'figcaption',outfit.kind);
    return figure;
  }
  function open(id:string,notice=''){
    const npc=id===nearResident?d.people[id]:undefined,tab=isStation(id)?id:undefined;
    if(!npc&&!tab){open('play');return}
    const descriptor=tab?stations[tab]:undefined,scroll=main.scrollTop;
    const name=npc?.name??descriptor!.title;
    title(name,npc?'Santuari':j.fragments+' fragments',npc?(outfits[id]?.kind??'Habitant'):'Santuari '+h.restoration+'/3  ·  Victòries '+h.wins);
    dialog.setAttribute('aria-label',name);
    dialog.dataset.station=tab??'resident';dialog.style.setProperty('--station',descriptor?.tone??'#d9b685');
    main.replaceChildren();nav.replaceChildren();status.textContent=notice||'Esc   ·   Torna al santuari';
    cancel.textContent='Torna';
    nav.style.display=npc?'none':'';
    if(tab&&descriptor){
      for(const key of stationLinks(tab))button(nav,stations[key].title,()=>open(key),key===tab);
      if(tab==='play')button(nav,'Opcions',()=>{after=options;dialog.close()});
      const banner=add(main,'div');banner.className='station-banner';
      const crest=add(banner,'b',descriptor.crest);crest.setAttribute('aria-hidden','true');
      add(banner,'p',descriptor.brief);
    }
    const section=()=>add(main,'section'),card=(s:HTMLElement,name:string,text:string)=>{
      const a=add(s,'article');add(a,'h3',name);add(a,'p',text);return a;
    };
    if(id==='play'){
      const row=add(main,'div');row.className='start';
      const label=add(row,'label','Llavor'),seed=add(label,'input');seed.value=String(h.seed);seed.inputMode='numeric';seed.size=11;
      seed.oninput=()=>{const v=parseSeed(seed.value);if(v!==undefined)h.seed=v;seed.setCustomValidity('')};
      button(row,'A l’atzar',()=>{seed.value=String(h.seed=1+Math.floor(Math.random()*999999))});
      const mode=add(row,'select');mode.ariaLabel='Dificultat';
      d.trials.forEach(([name],i)=>{const o=add(mode,'option',name);o.disabled=!h.canPlay(i);o.value=String(i)});
      f.difficultyRules!.fractureNames.slice(1).forEach((name,i)=>{
        const o=add(mode,'option','Fractura '+(i+1)+' · '+name);o.value=String(-1-i);o.disabled=i>=h.unlockedFracture;
      });
      mode.value=String(h.fracture?-h.fracture:h.trial);
      mode.onchange=()=>{h.trial=Math.max(0,+mode.value);h.fracture=Math.max(0,-Number(mode.value));open(id)};
      button(row,'Comença →',()=>{
        const value=parseSeed(seed.value);
        if(value===undefined){seed.setCustomValidity('Escriu un enter de 0 a 4294967295.');seed.reportValidity();return}
        h.seed=value;h.attempts++;
        const url=new URL(travelURL(location.href,0,h.seed));
        url.search=new URLSearchParams({campanya:'1',mon:'0',llavor:String(h.seed),classe:h.role,prova:String(h.trial),fractura:String(h.fracture),retorn:h.wins?'1':'0'}).toString();
        after=()=>travel(url.href);dialog.close();
      },true).dataset.action='depart';
      add(main,'p',h.fracture?'Les fractures són acumulatives.':d.trials[h.trial][3]);
      const loadout=add(main,'div');loadout.className='travel-kit';
      add(button(loadout,'Classe',()=>open('classes')),'b',f.classes![h.role].name);
      const chosen=d.paths[h.role].find(p=>p[1]===h.paths[h.role]);
      add(button(loadout,'Camí del gremi',()=>open('paths')),'b',chosen?.[0]??'Sense camí triat');
      button(loadout,'Consulta els plànols de l’armeria',()=>open('armory'));
    }else if(id==='classes'){
      add(main,'h3','Totes les classes estan disponibles des del principi');
      const classes=section();
      for(const [key,c] of Object.entries(f.classes!)){
        const b=button(classes,'',()=>{h.role=key;open(id)},h.role===key);
        b.classList.add('class-card');b.setAttribute('aria-pressed',String(h.role===key));
        const icon=add(b,'img');icon.alt='';icon.src=imageURL('hud-weapon_'+c.weapons![0]);
        add(b,'h3',key==='espadatxi'?'Espadatxí':key==='assassi'?'Assassí':c.name);
        add(b,'small',c.hp+' PV');add(b,'div',c.weapons!.map(w=>f.weapons[w].name).join(' · '));
      }
    }else if(id==='paths'){
      add(main,'h3',f.classes![h.role].name+'   ·   Grau '+h.rank);
      const paths=section();
      for(const [name,effect,info] of d.paths[h.role]){
        const a=card(paths,name,info);
        button(a,h.paths[h.role]===effect?'Seleccionat':'Tria aquest camí',()=>{h.paths[h.role]=effect;open(id)},h.paths[h.role]===effect);
      }
    }else if(npc){
      const greet=h.greet(j,id),trust=j.trust[id]??0;
      const reading=(text:string)=>text.replace(/cel·les/gi,'brases').replace(/cel·la/gi,'brasa');
      const parley=add(main,'div');parley.className='parley';
      const identity=add(parley,'aside'),chat=add(parley,'div');
      resident(identity,id,true);
      add(identity,'small',residentJobs[id as keyof typeof residentJobs]??'');
      const meter=add(identity,'small');
      meter.setAttribute('role','status');
      const relation=(delta=0)=>{meter.textContent='Confiança '+(j.trust[id]??0)+(delta?' ('+(delta>0?'+':'')+delta+')':'')+' · Records '+(h.stories[id]??0)+'/'+npc.story.length};
      relation();
      const thread=add(chat,'div');thread.className='thread';thread.setAttribute('role','log');thread.setAttribute('aria-live','polite');
      const record=(kind:'prompt'|'reply',text:string)=>{messages.push({kind,text});if(messages.length>12)messages.shift()};
      const line=(kind:'prompt'|'reply',text:string)=>{const a=add(thread,'p',kind==='prompt'?'Tu: '+text:reading(text));a.className=kind};
      line('reply',greet);
      const discovery=trust>=0?(ioraGallery(j,id,true)??neriEarlyGuardians(j,id,true)):undefined;
      if(discovery)record('reply',discovery);
      if(notice)record('reply',notice);
      for(const last of messages)line(last.kind,last.text);
      thread.scrollTop=thread.scrollHeight;
      const form=add(chat,'form'),entry=add(form,'input');entry.maxLength=200;entry.required=true;
      entry.placeholder='Escriu-li una pregunta…';entry.ariaLabel='Missatge per a '+npc.name;entry.autocomplete='off';
      const send=add(form,'button','Parla');send.type='submit';
      form.onsubmit=e=>{
        e.preventDefault();
        const text=entry.value.trim();if(!text)return;
        entry.value='';
        const result=residentSpeech(j,id,text);
        record('prompt',text);record('reply',result.text);
        line('prompt',text);line('reply',result.text);relation(result.delta);
        while(thread.children.length>13)thread.children[1].remove();
        thread.scrollTop=thread.scrollHeight;entry.focus();
      };
      add(chat,'p','Pots preguntar pel seu ofici, què recorda o com preparar-te per al viatge.');
      const row=add(main,'div');row.className='start';
      button(row,'Escolta la seva història',()=>open(id,h.listen(j,id)||'Torna després d’una altra expedició per aprofundir en la vostra amistat.'));
      if(trust<0)button(row,'Demana perdó',()=>{const result=residentSpeech(j,id,'Em sap greu.');open(id,result.text)});
      if(['sira','ves'].includes(id)&&!h.gifts.includes(id))button(row,'Dona 1 fragment',()=>{
        j.fragments--;j.cells+=25;h.gifts.push(id);j.trust[id]=Math.min(10,trust+4);open(id,'Gràcies! Pren aquestes 25 brases.');
      }).disabled=j.fragments<1;
      if(id==='bram')button(row,'Restaura el santuari',()=>open('hall'));
      if(id==='tarek')button(row,'Visita la forja',()=>open('forge'));
      const m=d.decisions[id];
      if(m&&h.eligible(j,id)){
        const a=card(section(),m[1],m[2]);
        if(id in h.decisions)add(a,'strong',m[4][h.decisions[id]]);
        m[3].forEach((label,i)=>button(a,label,()=>{
          if(h.choose(j,id,i as 0|1))open(id,m[4][i]);
        }).disabled=h.changed[id]===h.wins||h.decisions[id]===i);
        if(h.changed[id]===h.wins)add(a,'p','Pots reconsiderar la decisió després d’una altra victòria.');
      }
      status.textContent='Cada expedició obre noves converses.';
    }else if(id==='archive'){
      add(main,'h3','Arxiu  ·  '+j.records.size+'/8 records  ·  '+h.links(j)+'/3 vincles  ·  '+j.guardians.size+'/3 custodis');
      const quests=section();
      for(const [key,name,ids,reward,description,lines] of d.quests){
        const a=card(quests,name,description),done=h.claims.includes(key);
        ids.forEach((v,i)=>add(a,'p',h.found.includes(v)?'◆ '+lines[i]:'◇ Passadís per descobrir'));
        button(a,done?'Completada':'Reclama '+reward+' fragments',()=>{h.claim(j,key);open(id,'Recompensa obtinguda')}).disabled=done||!ids.every(v=>h.found.includes(v));
      }
      add(main,'h3','Decisions   ·   '+Object.keys(h.decisions).length+'/5');
      const hints:Record<string,string>={iora:'Recupera dos records.',bram:'Restaura dues sales.',orun:'Completa dos vincles.',luma:'Restaura la font.',neri:'Derrota dos custodis.'};
      for(const [key,m] of Object.entries(d.decisions))add(main,'p',m[1]+'   ·   '+(key in h.decisions?m[4][h.decisions[key]]:h.eligible(j,key)?'Parla amb '+d.people[key].name:hints[key]));
      add(main,'h3','Finals   ·   '+h.endings.length+'/4');
      for(const key of h.endings)add(main,'p',d.endings[key][0]+' · '+d.endings[key][1].join(' '));
      add(main,'p','Les victòries obren fractures i proves. Per al Llegat de la Fractura, completa la primera prova i les tres missions.');
    }else if(id==='hall'){
      const img=add(main,'img');img.className='cover';img.src=imageURL('home/hall-'+h.restoration);
      add(main,'h3','Obres de Bram   ·   '+h.restoration+'/3');
      add(main,'blockquote','Els fragments dels refugis permeten recuperar les sales i acollir nous habitants.');
      const cost=restoreCost(j);
      button(main,h.restoration===3?'Santuari restaurat':'Restaura  ·  '+cost+' fragments',()=>{build(j,id);open(id,'Sala recuperada')}).disabled=h.restoration===3||j.fragments<cost;
      const works=section();works.style.clear='both';
      for(const [key,[name,aid,stage,,need,info]] of Object.entries(d.projects)){
        const a=card(works,name,info);add(a,'p',!j.aid.has(aid)?need:'Materials reunits');
        const done=h.projects.includes(key);
        button(a,done?'Construït':h.restoration<stage?'Cal nivell '+stage:'Construeix · 2 fragments',()=>{build(j,key);open(id,'Projecte completat')}).disabled=done||j.fragments<2||!j.aid.has(aid)||h.restoration<stage;
      }
    }else if(id==='armory'){
      add(main,'p','Afegeix brases a la reserva des de la pestanya Plànols del refugi de cada bioma.');
      armory(main,f,h,h.emberReserve,key=>{
        const result=blueprint(h,f,key,h.emberReserve);
        h.emberReserve-=result.spent;
        open(id,result.error||'Plànol après. Ara aquesta arma pot sortir als cofres nous.');
      });
    }else if(id==='forge'){
      button(main,'Obre l’armeria',()=>open('armory'));
      const label=add(main,'label','Gravats'),book=add(label,'select');
      for(const key of Object.keys(d.books)){
        const opt=add(book,'option',key==='paths'?'Camins':f.weapons[key].name);
        opt.value=key;opt.disabled=key!=='paths'&&!h.unlocked.includes(key);
      }
      book.value=selected;book.onchange=()=>{selected=book.value;open(id)};
      add(main,'small',selected==='paths'?'Millores permanents':(h.mastery[selected]??0)+' XP   ·   '+h.unlocked.length+'/'+Object.keys(f.weapons).length+' armes');
      const entries=section();
      d.books[selected].forEach((node,i)=>{
        const a=card(entries,node.name,d.descriptions[node.effect]??'');
        const error=reason(j,selected,i);
        button(a,error||'Grava · '+node.cost+' fragments',()=>{learn(j,selected,i);open(id,'Gravat après')}).disabled=!!error;
      });
      if(selected!=='paths'){
        const rank=h.branches[selected]?.length??0,goal=[6,18,36][rank];
        add(main,'h3','Evolució   ·   '+rank+'/3');
        if(goal)for(const key of ['power','tempo'])button(main,(key==='power'?'Potència':'Ritme')+' · '+goal+' XP',()=>{
          (h.branches[selected]??=[]).push(key);open(id,'Arma evolucionada');
        }).disabled=(h.mastery[selected]??0)<goal;
      }
    }else if(id==='quit'){
      add(main,'h3','Sortir del santuari?');
      add(main,'p','En una campanya, es manté el progrés desat al navegador.');
      button(main,'Torna al menú principal',()=>{
        after=()=>{close();location.assign(location.pathname)};
        dialog.close();
      });
    }else{
      add(main,'h3','El primer viatge');
      add(main,'blockquote','Tria una classe i un camí a Expedició. Busca la sortida de cada bioma i derrota els guardians per obrir el portal. Les fogueres recuperen la vida i els flascons.');
      for(const line of ['A / D  ·  Mou-te     |     Espai  ·  Salta     |     C o Maj  ·  Esquiva     |     S  ·  Baixa',
        'J / K o clic esquerre / dret  ·  Armes     |     E / R  ·  Habilitats     |     Mantén F  ·  Cura',
        'G  ·  Parla, obre o activa     |     X / Z  ·  Puja o baixa amb l’ascensor',
        'Q  ·  Mapa o serveis     |     B  ·  Equipament     |     N  ·  Bestiari     |     Esc  ·  Pausa',
        'Busca fragments de memòria liles prop de les fogueres i passadissos secrets a les parets. Resol els segells per completar l’arxiu.'])add(main,'p',line);
      button(main,'Reviu el pròleg',()=>{after=()=>prologue(h,close);dialog.close()});
    }
    main.scrollTop=notice?scroll:0;
  }
  dialog.onclose=()=>{dialog.remove();after()};
  document.body.append(dialog);open(initial);dialog.showModal();
  if(nearResident)cancel.focus();
}
