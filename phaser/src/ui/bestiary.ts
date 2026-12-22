import {imageURL,loadMotionLibrary} from '../core/fixture';
import type {Fixture} from '../core/types';
import {editions,sampleSequence,sequences,sheetKey,type JournalEntry,type MotionLibrary} from '../animations/library';
import type {GuardianPose} from '../animations/guardian';
import styles from './bestiary.css?inline';

// Only decode sheets for the current action. Multiplication on individual
// RGB channels preserves transparent edge pixels of the six tinted guardians.
async function texture(key:string,material?:number[]){
  const image=new Image();
  image.src=imageURL(key);
  await image.decode();
  if(!material)return image;
  const canvas=document.createElement('canvas');
  canvas.width=image.width;canvas.height=image.height;
  const ctx=canvas.getContext('2d')!;
  ctx.drawImage(image,0,0);
  const buffer=ctx.getImageData(0,0,image.width,image.height);
  const pixels=buffer.data;
  for(let i=0;i<pixels.length;i+=4){
    for(let k=0;k<3;k++)pixels[i+k]=(pixels[i+k]*material[k]+255)>>8;
  }
  ctx.putImageData(buffer,0,0);
  return canvas;
}

export function openBestiary(f:Fixture,id:string,close:(last:string)=>void){
  const dialog=document.createElement('dialog');
  dialog.className='vx-book';
  dialog.setAttribute('aria-labelledby','book-title');
  dialog.innerHTML=`
    <style>${styles}</style>
    <header>
      <h2 id="book-title">Bestiari</h2>
      <nav aria-label="Grups del bestiari"><button>Criatures <b>10</b></button><button>Guardians <b>8</b></button></nav>
      <button class="leave"><kbd>Esc</kbd> Torna</button>
    </header>
    <div class="pages">
      <div class="roster" role="group" aria-label="Fitxes"></div>
      <article>
        <div class="identity"><div><small></small><h3></h3></div><select aria-label="Aspecte"></select></div>
        <div class="theatre">
          <canvas width="580" height="270" role="img"></canvas>
          <div class="loading" role="status">Carregant el bestiari…</div>
          <button class="mirror" aria-label="Canvia l’orientació" title="Canvia l’orientació">⇆</button>
        </div>
        <div class="playback">
          <select aria-label="Moviment"></select><button class="play">Pausa</button>
          <input type="range" min="0" max="0" value="0" aria-label="Posició de l’animació">
          <select aria-label="Velocitat"><option value=".25">¼×</option><option value=".5">½×</option><option value="1" selected>1×</option></select>
        </div>
        <p class="description"></p><p class="tip"></p>
        <div class="difficulty" hidden>
          <select aria-label="Força del bioma" title="Aplica els valors de combat del bioma a la sala d’entrenament">
            <option value="">Força base</option>
          </select>
          <select class="rank" aria-label="Dificultat" title="Tria una prova del llegat o una fractura"></select>
          <label title="Aplica els multiplicadors de l’ascensió"><input type="checkbox" class="returning"> Acte II</label>
        </div>
        <div class="duel">
          <div class="training">
            <label>Mida <select aria-label="Mida"><option value="petit">Petita</option><option value="mitja" selected>Mitjana</option><option value="gran">Gran</option></select></label>
            <label><input type="checkbox" class="elite"> Elit</label>
            <label><input type="checkbox" class="pair"> Amb reforç</label>
            <button class="challenge">Lluita</button>
          </div>
          <div class="guardian-training">
            <label>Inici <select aria-label="Fase inicial"><option value="1">Fase 1</option><option value="2">Fase 2</option><option value="3">Fase 3</option></select></label>
            <label title="Activa els patrons d’àrea de fractura 5"><input type="checkbox" class="pulse"> Pols extra</label>
            <button class="challenge fight-boss">Lluita</button>
          </div>
          <button class="original">Sala original</button>
        </div>
      </article>
    </div>`;
  const get=<T extends HTMLElement=HTMLElement>(s:string)=>dialog.querySelector<T>(s)!;
  const canvas=get<HTMLCanvasElement>('canvas'),ctx=canvas.getContext('2d')!;
  const roster=get('.roster'),loading=get('.loading');
  const normal=get<HTMLButtonElement>('nav button'),boss=get<HTMLButtonElement>('nav button:last-child');
  const aspect=get<HTMLSelectElement>('.identity select'),motion=get<HTMLSelectElement>('.playback select');
  const speed=get<HTMLSelectElement>('.playback select:last-child'),slider=get<HTMLInputElement>('.playback input');
  const size=get<HTMLSelectElement>('.training select');
  const elite=get<HTMLInputElement>('.elite'),pair=get<HTMLInputElement>('.pair');
  const challenge=get<HTMLButtonElement>('.challenge');
  const original=get<HTMLButtonElement>('.original');
  const phase=get<HTMLSelectElement>('.guardian-training select'),pulse=get<HTMLInputElement>('.pulse');
  const level=get<HTMLSelectElement>('.difficulty select'),rank=get<HTMLSelectElement>('.rank');
  const returning=get<HTMLInputElement>('.returning');
  const rules=f.difficultyRules,settings=f.practice;
  if(rules){
    get('.difficulty').hidden=false;
    rules.names.forEach((name,i)=>level.add(new Option(name,String(i))));
    rules.trialNames.forEach((name,i)=>rank.add(new Option(name,i?'t'+i:'')));
    rules.fractureNames.forEach((name,i)=>{
      if(i)rank.add(new Option('Fractura '+i+' · '+name,'f'+i));
    });
    level.value=String(settings?.level??'');
    rank.value=settings?.trial?'t'+settings.trial:settings?.fracture?'f'+settings.fracture:'';
    returning.checked=!!settings?.returning;
  }
  pulse.checked=f.fracture===5;
  rank.onchange=()=>{
    pulse.disabled=!!rank.value;
    pulse.checked=rank.value==='f5';
  };
  pulse.disabled=!!rank.value;
  let manualAct=returning.checked;
  returning.onchange=()=>{manualAct=returning.checked};
  phase.value=String(f.startPhase??1);
  size.value=f.duel?.size??'mitja';
  elite.checked=f.duel?.elite??false;
  pair.checked=f.duel?.pair??false;
  const play=get<HTMLButtonElement>('.play');
  get('.theatre').style.setProperty('--stage','url("'+imageURL('arena')+'")');
  let generation=0,request=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,mirror=false;
  let frames:GuardianPose[]=[],current=0,previousTime=0;
  let render:(i:number)=>void=()=>{};
  function animate(now:number){
    const elapsed=previousTime?Math.min(.1,(now-previousTime)/1000):0;
    previousTime=now;
    const before=Math.floor(current);
    current=(current+elapsed*60*Number(speed.value))%frames.length;
    const i=Math.floor(current);
    if(before!==i){slider.value=String(i);render(i)}
    request=requestAnimationFrame(animate);
  }
  function playback(){
    cancelAnimationFrame(request);
    play.textContent=paused?'Reprèn':'Pausa';
    previousTime=0;
    if(!paused&&frames.length)request=requestAnimationFrame(animate);
  }
  play.onclick=()=>{paused=!paused;playback()};
  slider.oninput=()=>{
    paused=true;playback();
    current=Number(slider.value);render(current);
  };
  get('.mirror').onclick=()=>{mirror=!mirror;render(Math.floor(current))};
  dialog.onclose=()=>{
    generation++;
    cancelAnimationFrame(request);
    dialog.remove();
    close(id);
  };
  get('.leave').onclick=()=>dialog.close();
  dialog.onkeydown=ev=>{
    ev.stopPropagation();
    if(ev.key==='n'||ev.key==='N')dialog.close();
  };
  document.body.append(dialog);dialog.showModal();

  function failure(){loading.textContent='No s’ha pogut carregar l’animació. Torna a obrir el bestiari.'}
  function ready(lib:MotionLibrary){
    if(!dialog.open)return;
    const entries=lib.entries;
    let active=entries.find(row=>row.id===id)??entries[0];
    const last=[entries.find(row=>!row.boss)!,entries.find(row=>row.boss)!];
    function changeAction(){
      const entry=active;
      const edition=editions(lib,entry)[aspect.selectedIndex];
      const action=motion.value;
      const version=++generation;
      frames=[];current=0;render=()=>{};
      slider.disabled=true;play.disabled=true;playback();
      loading.textContent='Carregant…';ctx.clearRect(0,0,canvas.width,canvas.height);
      canvas.setAttribute('aria-label',entry.title+' · '+motion.selectedOptions[0].text);
      const samples=sampleSequence(f,lib,entry,edition,action);
      const roles=[...new Set(samples.map(frame=>frame.role))];
      const layers=roles.map(async role=>{
        const key=sheetKey(lib,entry,edition,role);
        const bitmap=await texture(key,entry.material);
        return [role,{bitmap,...lib.sheets[key]}] as const;
      });
      Promise.all(layers).then(loaded=>{
        if(version!==generation||!dialog.open)return;
        const byRole=Object.fromEntries(loaded);
        function draw(layer:{role:string;index:number;alpha:number}){
          const {bitmap,width:w,height:h,columns}=byRole[layer.role];
          const sx=(layer.index%columns)*w,sy=Math.floor(layer.index/columns)*h;
          const geo=f.geometry[entry.sheet];
          const scale=entry.size?1.12:entry.boss?1.8:1.55;
          const dw=Math.round((entry.size?.[0]??w)*scale),dh=Math.round((entry.size?.[1]??h)*scale);
          const x=entry.size?-dw/2:-geo.x*dw/128;
          const y=entry.sheet==='king'?132-.47*dh:entry.sheet==='dragon'?242-(1-11/h)*dh:
            (entry.sheet==='bat'?195:240)-geo.y*dh/128;
          ctx.globalAlpha=layer.alpha;
          ctx.drawImage(bitmap,sx,sy,w,h,Math.round(x),Math.round(y),dw,dh);
        }
        render=i=>{
          const frame=frames[i];
          ctx.clearRect(0,0,canvas.width,canvas.height);
          ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(canvas.width/2,0);
          ctx.scale(mirror?-frame.face:frame.face,1);
          if(frame.previous)draw(frame.previous);
          draw(frame);ctx.restore();
        };
        frames=samples;
        slider.max=String(frames.length-1);slider.value='0';
        slider.disabled=false;play.disabled=false;
        loading.textContent='';render(0);playback();
      }).catch(()=>{if(version===generation)failure()});
    }
    function start(originalRoom:boolean){
      const url=new URL(location.href),params=url.searchParams;
      for(const key of ['mon','ruta','llavor','bestiari','duel','mida','aspecte','elit','parella','guardia','fase','pols','bioma','prova','fractura','retorn'])params.delete(key);
      if(!originalRoom&&active.boss){
        params.set('guardia',active.id);
        params.set('fase',phase.value);
        if(pulse.checked&&!pulse.disabled)params.set('pols','1');
      }else if(!originalRoom){
        params.set('duel',active.id);
        params.set('mida',size.value);
        const appearance=editions(lib,active)[aspect.selectedIndex].prefix.replace(/_$/,'');
        if(appearance)params.set('aspecte',appearance);
        if(!elite.disabled&&elite.checked)params.set('elit','1');
        if(pair.checked)params.set('parella','1');
      }
      if(!originalRoom){
        if(level.value)params.set('bioma',level.value);
        if(rank.value)params.set(rank.value[0]==='t'?'prova':'fractura',rank.value.slice(1));
        if(returning.checked)params.set('retorn','1');
      }
      if(params.has("campanya")){params.delete("campanya");window.open(url.href,"_blank","noopener");return}
      location.replace(url.href);
    }
    challenge.onclick=()=>start(false);
    get('.fight-boss').onclick=()=>start(false);
    original.onclick=()=>start(true);
    function changeAppearance(){
      const ed=editions(lib,active)[aspect.selectedIndex];
      get('.training').hidden=active.boss;
      get('.guardian-training').hidden=!active.boss;
      if(ed.phase)phase.value=String(ed.phase);
      original.hidden=!f.duel&&!f.guardianId;
      returning.disabled=/^[0-3]_$/.test(ed.prefix);
      returning.checked=returning.disabled||manualAct;
      elite.disabled=!!ed.prefix;
      if(elite.disabled)elite.checked=false;
      // The bat's palette exists in the gallery, but the campaign only
      // assigns Ascension powers to grounded species.
      challenge.disabled=active.sheet==='bat'&&!!ed.prefix;
      challenge.title=challenge.disabled?'Aquest aspecte del ratpenat només és al bestiari':'Comença un combat nou';
      challenge.textContent=challenge.disabled?'Només vista prèvia':'Lluita';
      const choices=sequences(active,ed),previous=motion.value;
      motion.replaceChildren(...Object.entries(choices).map(([key,title])=>new Option(title,key)));
      motion.value=previous in choices?previous:'attack';
      get('.description').textContent=active.origin+' '+active.behaviour;
      get('.tip').textContent=ed.rare?active.rare!.description:active.note;
      changeAction();
    }
    function select(entry:JournalEntry){
      active=entry;id=entry.id;last[Number(entry.boss)]=entry;
      get('small').textContent=entry.family;
      get('h3').textContent=entry.title;
      for(const row of Array.from(roster.children))row.setAttribute('aria-pressed',String((row as HTMLElement).dataset.id===id));
      const variants=editions(lib,entry);
      aspect.replaceChildren(...variants.map(ed=>new Option(ed.label)));
      if(entry.size)aspect.selectedIndex=Number(phase.value)-1;
      if(f.duel?.id===entry.id)aspect.selectedIndex=Math.max(0,variants.findIndex(v=>v.prefix.replace(/_$/,'')===f.duel!.appearance));
      aspect.hidden=variants.length<2;
      changeAppearance();
    }
    function group(guardians:boolean){
      normal.setAttribute('aria-pressed',String(!guardians));boss.setAttribute('aria-pressed',String(guardians));
      const nodes=entries.filter(row=>row.boss===guardians).map((entry,i)=>{
        const button=document.createElement('button');
        const number=document.createElement('span');
        number.textContent=String(i+1).padStart(2,'0');
        button.append(number,entry.title);button.dataset.id=entry.id;
        button.onclick=()=>select(entry);
        return button;
      });
      roster.replaceChildren(...nodes);roster.scrollTop=0;
      select(last[Number(guardians)]);
    }
    roster.onkeydown=event=>{
      if(!['ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();
      const direction=event.key==='ArrowDown'?1:-1;
      const buttons=Array.from(roster.querySelectorAll('button'));
      const i=buttons.indexOf(event.target as HTMLButtonElement);
      const node=buttons[(i+direction+buttons.length)%buttons.length];
      node.focus();node.click();
    };
    phase.onchange=()=>{
      if(active.size){aspect.selectedIndex=Number(phase.value)-1;changeAppearance()}
    };
    aspect.onchange=changeAppearance;motion.onchange=changeAction;
    normal.onclick=()=>group(false);boss.onclick=()=>group(true);
    last[Number(active.boss)]=active;
    group(active.boss);
    get('.roster [aria-pressed="true"]').focus();
  }
  loadMotionLibrary().then(ready).catch(failure);
}
