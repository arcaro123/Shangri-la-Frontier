import {prefs} from '../ui/preferences';
import {imageURL} from '../core/fixture';
import type {Legacy} from './history';

export function prologue(h:Legacy,done:()=>void){
  const film=h.book.chapters;
  const sound=new Audio(import.meta.env.BASE_URL+'fixture/sound/story_ambient.ogg');
  sound.loop=true;sound.volume=.24*prefs.volume*prefs.music/10000;
  const play=()=>{if(!paused&&sound.paused)void sound.play().catch(()=>{})};
  const dialog=document.createElement('dialog');
  dialog.className='chronicle';
  dialog.innerHTML=`<style>
  .chronicle{background:#090d15;color:#efe9dd;text-align:center;border:1px solid #795d37;box-shadow:0 10px 70px #000b;padding:0;width:min(960px,98vw,155dvh)}
  .chronicle::backdrop{background:#03060b}
  .chronicle video{width:100%;display:block;aspect-ratio:960/396;background-size:cover;image-rendering:pixelated}
  .chronicle h3{margin:12px 0 5px;color:#edc684;font:bold clamp(11px,1.8dvh,15px) system-ui;letter-spacing:2px}
  .chronicle p{margin:0 10px;font:clamp(13px,2.4dvh,21px)/1.35 Georgia;white-space:pre-line}
  .chronicle nav{display:flex;padding:12px;gap:6px;align-items:center}
  .chronicle button{color:#f2d69f;cursor:pointer;background:#171d29;border:1px solid #755e41;padding:6px 12px}
  .chronicle button:focus,.chronicle button:hover{background:#574531}
  .chronicle progress{width:100%;margin-right:8px;accent-color:#dbb57c}
  </style><video playsinline muted></video><h3></h3><p></p><nav><progress></progress><button>←</button><button>Ⅱ</button><button>→</button><button>Omet</button></nav>`;
  const video=dialog.querySelector('video')!,progress=dialog.querySelector('progress')!;
  const [prev,pause,next,skip]=Array.from(dialog.querySelectorAll('button'));
  const starts:number[]=[];
  let total=0;
  for(const chapter of film){starts.push(total);total+=chapter[3]}
  progress.max=total;
  let index=0,frame=-1,position=0,last=performance.now(),paused=false,fallback=false,url='',raf=0;
  const abort=new AbortController();
  function draw(){
    const now=performance.now();
    if(fallback&&!paused)position+=(now-last)/1000;
    else if(!fallback&&video.readyState>=2)position=video.currentTime;
    last=now;
    if(position>=total){dialog.close();return}
    index=starts.filter(t=>t<=position).length-1;
    const c=film[index],part=Number(position-starts[index]>=c[3]/2);
    if(frame!==index*2+part){
      frame=index*2+part;
      const [person,a,b]=c[4][part];
      dialog.querySelector('h3')!.textContent=c[0]+'   ·   '+c[1].toUpperCase()+'   /   '+person;
      dialog.querySelector('p')!.textContent=a+'\n'+b;
      video.style.backgroundImage='url("'+imageURL('home/chapter-'+index)+'")';
    }
    progress.value=position;raf=requestAnimationFrame(draw);
  }
  function seek(i:number){
    if(i>=film.length){dialog.close();return}
    position=starts[Math.max(i,0)];if(!fallback)video.currentTime=position;
  }
  dialog.addEventListener('pointerdown',play);
  dialog.addEventListener('keydown',play);
  play();
  prev.onclick=()=>seek(index-1);next.onclick=()=>seek(index+1);
  pause.onclick=()=>{
    paused=!paused;pause.textContent=paused?'▶':'Ⅱ';
    if(paused)sound.pause();else play();
    if(!paused&&!fallback)void video.play().catch(()=>{fallback=true});else video.pause();
  };
  skip.onclick=()=>dialog.close();video.onended=()=>dialog.close();
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.code==='ArrowRight')next.click();
    if(e.code==='ArrowLeft')prev.click();
    if(e.code==='Space'){e.preventDefault();pause.click()}
  };
  dialog.onclose=()=>{
    sound.pause();abort.abort();cancelAnimationFrame(raf);video.pause();dialog.remove();
    if(url)URL.revokeObjectURL(url);
    h.intro=true;done();
  };
  document.body.append(dialog);dialog.showModal();skip.focus();draw();
  void fetch(import.meta.env.BASE_URL+'fixture/home/prologue.webm',{signal:abort.signal})
    .then(r=>r.blob()).then(blob=>{
      if(!dialog.open)return;
      video.src=url=URL.createObjectURL(blob);
      video.currentTime=position;
      if(!paused)return video.play();
    }).catch(()=>{fallback=true});
}
