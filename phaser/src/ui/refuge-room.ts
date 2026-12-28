import {imageURL} from '../core/fixture';
import art from './refuge-stone.svg?raw';
import {translate,keyName,prefs} from './preferences';
import type {Refuge} from '../campaign/refuge';
import {openRefugeService,type RefugeService} from './refuge';
import styles from './refuge-room.css?inline';

const stations:{label:RefugeService|'Sortida';art:string;x:number}[]=[
  {label:'Mercat',art:'market',x:13},{label:'Forja',art:'forge',x:27.5},
  {label:'Mutacions',art:'mutations',x:43},{label:'Relíquies',art:'relics',x:58},
  {label:'Plànols',art:'plans',x:73},{label:'Sortida',art:'exit',x:89}
];
const insignia:Record<string,string>={
  market:'<path fill="#60402c" d="M8 32h47v16H8z"/><path fill="#bc8b59" d="M6 30h52v5H6z"/><path fill="#79836d" d="M14 23h21v7H14z"/><path fill="#c1a753" d="M39 22h7v8h-7z"/><path fill="#795d45" d="M6 14h52l-6-10H12z"/><path fill="#bd8563" d="M14 4h9l-3 10H9zm18 0h8l2 10H29zm15 0h6l6 10H49z"/>',
  forge:'<path fill="#414c59" d="M6 23h53l-9 7H37v9h8v9H17v-9h8v-9H13z"/><path fill="#999fa2" d="M6 23h53l-4 3H10z"/><path fill="#b46d3b" d="M5 43h8v5H5z"/><path fill="#fcb163" d="M12 15h2v3h-2zm7-3h2v2h-2zm-6-4h2v2h-2z"/>',
  mutations:'<path fill="#51443a" d="M14 39h35v9H14z"/><path fill="#3c5956" d="M26 10h11v11l9 13-4 5H20l-4-5 10-13z"/><path fill="#7dc5a6" d="M23 27h17l5 8-4 3H21l-4-3z"/><path fill="#bcf1c2" d="M30 30h3v3h-3zm5 3h2v2h-2z"/><path fill="#bb8d58" d="M24 7h15v5H24z"/>',
  relics:'<path fill="#62504a" d="M20 35h24v13H20zm6-9h12v10H26z"/><path fill="#a589ad" d="m32 4 11 13-5 10H26l-5-10z"/><path fill="#e1bdd4" d="m32 5 5 12-5 8-5-8z"/><path fill="#bd9b6c" d="M19 34h26v3H19z"/>',
  plans:'<path fill="#785843" d="M8 28h48v6H8zm8 6h4v14h-4zm28 0h4v14h-4z"/><path fill="#d2b07c" d="M14 22h36v6H14z"/><path fill="#e5cda9" d="M18 18h27v6H18z"/><path fill="#675a53" d="M24 20h15v1H24zm-2 2h11v1H22z"/>',
  exit:'<path fill="#665b48" d="M9 48V24l5-10L24 6h16l10 8 5 10v24H9z"/><path fill="#10212a" d="M15 48V25l5-8 7-5h10l7 5 5 8v23H15z"/><path fill="#4a8d83" d="M32 17l6 8-6 7-6-7z"/><path fill="#a0e9c2" d="M32 20l3 5-3 4-3-4z"/>'
};

export function openRefugeRoom(home:Refuge,save:()=>void,depart:()=>void){
  const destination=home.g.f.difficultyRules!.names[home.destination];
  const features=stations.filter(s=>s.label!=='Plànols'||home.j.home);
  const dialog=document.createElement('dialog');
  dialog.className='vx-refuge-room';
  dialog.setAttribute('aria-labelledby','refuge-room-title');
  dialog.innerHTML=`<style>${styles}</style><header><div><small>Sala protegida</small><h2 id="refuge-room-title">Refugi dels caminants</h2></div><p></p></header>
    <div class="chamber"><div class="vault"></div><div class="walls"></div><div class="floor"></div><div class="traveler"></div></div>
    <footer><span role="status"></span><button type="button" class="leave">Desa i surt</button></footer>`;
  dialog.style.setProperty('--room-tile','url("data:image/svg+xml,'+encodeURIComponent(art)+'")');
  const campaign=!!home.j.home,leave=dialog.querySelector<HTMLButtonElement>('.leave')!;
  if(!campaign)leave.textContent='Surt';
  const header=dialog.querySelector('header p')!,chamber=dialog.querySelector<HTMLElement>('.chamber')!;
  const player=dialog.querySelector<HTMLElement>('.traveler')!,notice=dialog.querySelector<HTMLElement>('[role=status]')!;
  const idle='url("'+imageURL('player_idle')+'")',walk='url("'+imageURL('player_run')+'")';
  let x=5,face=1,raf=0,stamp=0,service=false,disposed=false;
  const held=new Set<string>(),buttons=new Map<typeof features[number],HTMLButtonElement>();
  const nearest=()=>features.find(s=>Math.abs(s.x-x)<5.4);
  function paint(moving=false,now=0){
    player.style.left=x+'%';player.style.setProperty('--face',String(face));
    const sprite=moving?walk:idle;
    if(player.style.backgroundImage!==sprite)player.style.backgroundImage=sprite;
    player.style.backgroundPositionX=-(prefs.reduceMotion?0:Math.floor(now/(moving?90:165))%(moving?13:9))*128+'px';
    const near=nearest();
    const status=near?keyName('KeyG')+' · '+(near.label==='Sortida'?'Entra a '+destination:near.label):
      'A/D · Camina   ·   '+keyName('KeyG')+' · Interactua   ·   Esc · '+(campaign?'Desa i surt':'Surt');
    if(notice.textContent!==status)notice.textContent=status;
    const stats=home.j.cells+' brases · '+home.j.maxHp+' vida màxima';
    if(header.textContent!==stats)header.textContent=stats;
    for(const [s,b] of buttons)b.toggleAttribute('data-near',s===near);
  }
  function frame(now:number){
    const dt=Math.min(.15,(now-(stamp||now))/1000);stamp=now;
    if(!service&&document.visibilityState==='visible'){
      const prev=x,d=(held.has('right')?1:0)-(held.has('left')?1:0);
      if(d){face=d;x=Math.max(4,Math.min(96,x+36*dt*d))}
      paint(x!==prev,now);
    }
    if(!disposed)raf=requestAnimationFrame(frame);
  }
  function closeRoom(){
    disposed=true;cancelAnimationFrame(raf);window.removeEventListener('blur',blur);
    dialog.onclose=null;dialog.close();dialog.remove();
  }
  function open(station:typeof features[number]){
    held.clear();
    if(station.label==='Sortida'){
      if(home.leave(home.destination)){closeRoom();depart()}
      return;
    }
    service=true;
    openRefugeService(home,station.label,()=>{save();paint()},()=>{
      service=false;dialog.focus();paint();
    });
  }
  for(const s of features){
    const b=document.createElement('button');b.type='button';b.className='station '+s.art;
    b.style.left=s.x+'%';b.innerHTML=`<svg viewBox="0 0 64 48" aria-hidden="true" shape-rendering="crispEdges">${insignia[s.art]}</svg><span></span>`;
    b.querySelector('span')!.textContent=s.label==='Sortida'?destination:s.label;
    b.addEventListener('click',()=>{face=Math.sign(s.x-x)||face;x=s.x;paint();open(s)});
    chamber.append(b);buttons.set(s,b);
  }
  function blur(){held.clear()}
  function exit(){
    blur();save();
    const confirm=document.createElement('dialog');confirm.className='vx-routes vx-route-choice';
    confirm.innerHTML='<h2>Sortir del refugi?</h2><p></p><button></button><button autofocus>Continua al refugi</button>';
    confirm.querySelector('p')!.textContent=campaign?'Quan continuïs la partida, tornaràs a aquesta sala.':'Aquesta expedició lliure no es desarà.';
    const [yes,no]=Array.from(confirm.querySelectorAll('button'));
    yes.textContent=campaign?'Desa i surt al menú':'Surt al menú';
    yes.onclick=()=>{save();closeRoom();location.assign(location.pathname)};
    no.onclick=()=>confirm.close();
    confirm.onkeydown=e=>e.stopPropagation();
    confirm.onclose=()=>{confirm.remove();service=false;dialog.focus()};
    service=true;document.body.append(confirm);confirm.showModal();
  }
  const action=(code:string)=>['KeyA','ArrowLeft'].includes(code)?'left':['KeyD','ArrowRight'].includes(code)?'right':undefined;
  dialog.onkeydown=e=>{
    e.stopPropagation();
    const code=translate(e.code),move=action(code);
    if(move){e.preventDefault();held.add(move)}
    else if(code==='KeyG'&&!e.repeat){
      const station=nearest();if(station){e.preventDefault();open(station)}
    }else if(code==='Escape'&&!e.repeat){e.preventDefault();exit()}
  };
  dialog.onkeyup=e=>{e.stopPropagation();const move=action(translate(e.code));if(move)held.delete(move)};
  dialog.oncancel=e=>{e.preventDefault();if(!service)exit()};
  leave.onclick=exit;
  window.addEventListener('blur',blur);
  document.body.append(dialog);dialog.showModal();dialog.focus();paint();raf=requestAnimationFrame(frame);
}
