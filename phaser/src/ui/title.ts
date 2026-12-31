import {assetURL} from '../core/assets';
import {hasSave} from '../saves/slots';
import {openFreeSetup} from './free-setup';
import {imageURL} from '../core/fixture';
import {options} from './options';
import {prefs} from './preferences';
import './private-launcher';
import titleStyles from './title.css?inline';

export function titleScreen(){
  const title=document.createElement('section');
  title.innerHTML=`<style>${titleStyles}</style>
    <div class="vx-title-art" aria-hidden="true"></div>
    <header class="vx-title-lockup">
      <img alt="VORTEX" src="${imageURL('wordmark')}">
      <p>EL LLEGAT DELS CAMINANTS</p>
    </header>
    <div class="vx-title-dock">
      <p class="vx-title-guide" aria-hidden="true"></p>
      <nav aria-label="Menú principal"></nav>
      <small><kbd>F2</kbd> Controls i qualitat</small>
    </div>`;
  title.style.setProperty('--vx-title-art',`url("${imageURL('title_art')}")`);
  title.className='vx-title';
  const nav=title.querySelector('nav')!,music=new Audio(assetURL('sound/music_menu.ogg'));
  const volume=()=>{music.volume=.25*prefs.music*prefs.volume/10000};
  volume();music.loop=true;
  const unlock=()=>{if(music.paused)void music.play().catch(()=>{})};
  document.addEventListener('pointerdown',unlock);document.addEventListener('keydown',unlock);
  const guide=title.querySelector('.vx-title-guide')!;
  function button(text:string,detail:string,click:()=>void){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;
    const show=()=>{guide.textContent=detail};
    b.addEventListener('focus',show);b.addEventListener('pointerenter',show);nav.append(b);
  }
  const settings=()=>options({done:()=>nav.querySelector('button')!.focus(),update:volume,tab:'So i pantalla',mainMenu:true});
  button(hasSave()?'Continua la campanya':'Campanya','Recorre les terres dels caminants i restaura el santuari.',()=>location.assign('?campanya=1'));
  button('Expedició lliure','Una expedició independent, amb totes les armes disponibles.',()=>openFreeSetup(()=>Array.from(nav.querySelectorAll('button')).find(b=>b.textContent==='Expedició lliure')?.focus()));
  button('Opcions','Ajusta els controls, la imatge i el so.',settings);
  document.body.append(title);
  const items=Array.from(nav.querySelectorAll('button'));
  items[0].focus();
  document.addEventListener('keydown',ev=>{
    if(document.querySelector('dialog[open]'))return;
    if(ev.code==='F2'){ev.preventDefault();settings()}
    if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(ev.code)){
      ev.preventDefault();
      const step=ev.code==='ArrowUp'||ev.code==='ArrowLeft'?-1:1;
      const i=items.indexOf(document.activeElement as HTMLButtonElement);
      items[i<0?0:(i+items.length+step)%items.length].focus();
    }
  });
}
