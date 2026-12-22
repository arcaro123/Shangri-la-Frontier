import {assetURL} from '../core/assets';
import {prefs} from '../ui/preferences';
import {imageURL} from '../core/fixture';
import type {Legacy} from './history';

export function prologue(h:Legacy,done:()=>void){
  const film=h.book.chapters;
  if(!film.length){h.intro=true;done();return}
  const starts:number[]=[];
  let total=0;
  for(const chapter of film){starts.push(total);total+=chapter[3]}
  const dialog=document.createElement('dialog');
  dialog.className='chronicle';
  dialog.setAttribute('aria-labelledby','vx-film-name');
  dialog.innerHTML=`<style>
  .chronicle{--line:#7b6953;--accent:#f4d0a1;box-sizing:border-box;background:#0d121c;color:#f6eeE2;border:1px solid var(--line);box-shadow:0 16px 120px #000b;padding:0;width:min(1040px,96vw,160dvh);max-height:calc(100dvh - 16px)}
  .chronicle::backdrop{background:#03060bea}
  .chronicle header{padding:9px 16px 9px;display:flex;align-items:center;justify-content:space-between;font:600 10px/1.3 system-ui;letter-spacing:.23em;text-transform:uppercase;color:#b8a78d;border-bottom:1px solid #62574666}
  .chronicle header strong{font:800 clamp(12px,2.1vw,17px)/1 serif;color:#f4dfb8;letter-spacing:.20em}
  .chronicle .picture{position:relative;overflow:hidden;background:#080b13}
  .chronicle video,.chronicle .still{width:100%;display:block;aspect-ratio:960/396;object-fit:cover;image-rendering:pixelated;background:#080b13}
  .chronicle .still{position:absolute;inset:0}
  .chronicle .still[hidden]{display:none}
  .chronicle .picture::after{content:'';position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 28px #04060b8c}
  .chronicle .caption{padding:clamp(8px,2dvh,15px) clamp(13px,3vw,27px);min-height:84px;box-sizing:border-box;background:linear-gradient(95deg,#192333,#110f17);border-top:1px solid #74614966}
  .chronicle h3{margin:0 0 5px;color:var(--accent);font:700 clamp(10px,1.8dvh,14px)/1.2 system-ui;letter-spacing:.085em}
  .chronicle p{margin:0;font:clamp(14px,2.55dvh,23px)/1.28 Georgia,serif;white-space:pre-line}
  .chronicle nav{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:7px 14px 0}
  .chronicle button{font:600 clamp(11px,1.8dvh,13px)/1.2 system-ui;color:#f3deba;cursor:pointer;background:#172333;border:1px solid #575447;border-radius:4px;min-height:34px;padding:6px 12px}
  .chronicle button:focus-visible,.chronicle button:hover{background:#463c2d;outline:2px solid #d5a862;outline-offset:1px}
  .chronicle nav button{min-height:23px;padding:2px;color:#b9b8b0;font-size:10px}
  .chronicle nav button[aria-current="step"]{color:#0a1018;background:var(--accent);border-color:var(--accent)}
  .chronicle .controls{display:flex;padding:7px 14px 10px;gap:6px;align-items:center;flex-wrap:wrap}
  .chronicle input{min-width:32px;flex:1;accent-color:var(--accent);margin-right:5px}
  .chronicle .time{font:11px system-ui;color:#c6bbab;min-width:34px;font-variant-numeric:tabular-nums}
  .chronicle [data-do=skip]{margin-left:auto}
  @media(max-width:500px){.chronicle header{letter-spacing:.13em}.chronicle .controls{gap:4px}.chronicle button{padding:6px 7px}.chronicle .time{display:none}.chronicle .caption{min-height:74px}}
  </style>
  <header><strong id="vx-film-name">VORTEX</strong><span>Pròleg · La llum perduda</span></header>
  <div class="picture"><video playsinline muted preload="auto" aria-label="Pel·lícula del pròleg"></video><img class="still" alt="" hidden></div>
  <div class="caption"><h3></h3><p aria-live="polite"></p></div>
  <nav aria-label="Capítols del pròleg"></nav>
  <div class="controls"><input type="range" min="0" step=".1" value="0" aria-label="Posició de la pel·lícula"><span class="time"></span><button data-do="pause">Pausa</button><button data-do="sound" aria-pressed="false">Activa el so</button><button data-do="skip">Omet el pròleg</button></div>`;
  const video=dialog.querySelector('video')!,still=dialog.querySelector<HTMLImageElement>('.still')!;
  const seekBar=dialog.querySelector('input')!,nav=dialog.querySelector('nav')!;
  const title=dialog.querySelector('h3')!,caption=dialog.querySelector('p')!,time=dialog.querySelector('.time')!;
  const pause=dialog.querySelector<HTMLButtonElement>('[data-do=pause]')!;
  const sound=dialog.querySelector<HTMLButtonElement>('[data-do=sound]')!;
  const skip=dialog.querySelector<HTMLButtonElement>('[data-do=skip]')!;
  const motion=prefs.reduceMotion;
  let index=0,frame=-1,position=0,last=performance.now(),paused=motion,fallback=motion,raf=0,ready=false,loading=0;
  seekBar.max=String(Math.max(0,total-.1));
  video.volume=Math.min(1,.82*prefs.volume*prefs.music/10000);
  if(!video.volume)sound.disabled=true;
  const poster=(n:number,p:number)=>imageURL('home/chapter-'+n+'-'+p);
  still.onerror=()=>{const legacy=imageURL('home/chapter-'+index);if(still.src!==new URL(legacy,location.href).href)still.src=legacy};
  const items=film.map((c,i)=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=c[0];
    button.setAttribute('aria-label','Capítol '+c[0]+': '+c[1]);
    button.onclick=()=>seek(starts[i]);nav.append(button);return button;
  });
  function seek(t:number){
    position=Math.max(0,Math.min(total-.1,t));
    if(ready&&!fallback)video.currentTime=position;
    showFrame();
  }
  function showFrame(){
    const next=starts.findIndex((t,i)=>t<=position&&(starts[i+1]??Infinity)>position);
    index=next<0?film.length-1:next;
    const c=film[index],part=Number(position-starts[index]>=c[3]/2);
    if(frame!==index*2+part){
      frame=index*2+part;
      const [person,a,b]=c[4][part];
      title.textContent=`${c[0]}  ·  ${c[1]}  /  ${person}`;
      caption.textContent=[a,b].filter(Boolean).join('\n');
      dialog.style.setProperty('--accent','rgb('+c[5].join(',')+')');
      for(const [i,el] of items.entries())if(i===index)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
      try{still.src=poster(index,part)}catch{still.src=imageURL('home/chapter-'+index)}
    }
    still.hidden=!fallback&&video.readyState>=2;
    seekBar.value=String(position);
    const secs=Math.max(0,Math.floor(position));
    time.textContent=Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
  }
  function draw(now=performance.now()){
    if(!paused&&fallback)position+=Math.min(.5,(now-last)/1000);
    else if(!fallback&&ready)position=video.currentTime;
    last=now;
    if(position>=total-.01){dialog.close();return}
    showFrame();raf=requestAnimationFrame(draw);
  }
  function playMovie(){
    paused=false;
    if(motion||(!ready&&video.error)){
      fallback=true;
      return;
    }
    if(ready){fallback=false;video.currentTime=position}
    void video.play().catch(()=>{fallback=true});
  }
  function toggle(){
    if(!paused){paused=true;video.pause()}else playMovie();
    pause.textContent=paused?'Reprodueix':'Pausa';
  }
  seekBar.oninput=()=>seek(Number(seekBar.value));
  pause.onclick=toggle;
  pause.textContent=paused?'Reprodueix':'Pausa';
  sound.onclick=()=>{
    video.muted=!video.muted;
    sound.textContent=video.muted?'Activa el so':'Silencia';
    sound.setAttribute('aria-pressed',String(!video.muted));
    if(!paused&&!fallback&&video.paused)void video.play().catch(()=>{});
  };
  skip.onclick=()=>dialog.close();video.onended=()=>dialog.close();
  video.onloadedmetadata=()=>{
    ready=true;clearTimeout(loading);
    if(motion)return;
    const t=position;fallback=false;video.currentTime=Math.min(t,video.duration-.01);
    if(!paused)void video.play().catch(()=>{fallback=true});
  };
  video.onerror=()=>{fallback=true;clearTimeout(loading)};
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.target===seekBar)return;
    if(e.code==='ArrowRight'){e.preventDefault();seek(starts[Math.min(index+1,film.length-1)]);}
    if(e.code==='ArrowLeft'){e.preventDefault();seek(starts[Math.max(index-1,0)]);}
    if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();toggle();}
  };
  dialog.onclose=()=>{
    clearTimeout(loading);cancelAnimationFrame(raf);video.pause();video.removeAttribute('src');video.load();
    dialog.remove();h.intro=true;done();
  };
  document.body.append(dialog);dialog.showModal();pause.focus();draw();
  if(!motion){
    try{
      video.src=assetURL('home/prologue.webm');
      loading=window.setTimeout(()=>{if(!ready)fallback=true},6500);
    }catch{fallback=true}
  }
}
