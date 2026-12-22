import {assetURL} from '../core/assets';
import {hasSave} from '../saves/slots';
import {imageURL} from '../core/fixture';
import {options} from './options';
import {prefs} from './preferences';
import {privateLabEntry} from './private-launcher';

export function titleScreen(){
  const title=document.createElement('section');
  title.innerHTML=`<style>
  #app{display:none}
  .vx-title{width:min(100vw,177.77dvh);aspect-ratio:16/9;background:center/cover url("${imageURL('title_art')}");margin:auto;position:absolute;inset:0;image-rendering:pixelated;display:flex;flex-direction:column;align-items:center;justify-content:center;container-type:size}
  .vx-title img{width:91.667%;position:absolute;top:3.7%}
  .vx-title nav{display:grid;gap:1.55cqh;width:34%;margin-top:11%}
  .vx-title button{border:0;color:#e3ddcf;background:url("${imageURL('menu_rest')}") center/100% 100%;text-shadow:1px 2px 3px #000;font:600 3.42cqh Georgia;cursor:pointer;height:8.4cqh}
  .vx-title button:focus,.vx-title button:hover{outline:none;color:#ffedc5;background-image:url("${imageURL('menu_selected')}")}
  .vx-title small{position:absolute;bottom:2.6%;left:2%;color:#ffe3a2;font:bold 2.45cqh system-ui;text-shadow:1px 2px 2px black}
  </style><img alt="VORTEX" src="${imageURL('wordmark')}"><nav></nav><small>F2   ·   Controls i qualitat</small>`;
  title.className='vx-title';
  const nav=title.querySelector('nav')!,music=new Audio(assetURL('sound/music_menu.ogg'));
  const volume=()=>{music.volume=.25*prefs.music*prefs.volume/10000};
  volume();music.loop=true;
  const unlock=()=>{if(music.paused)void music.play().catch(()=>{})};
  document.addEventListener('pointerdown',unlock);document.addEventListener('keydown',unlock);
  function button(text:string,click:()=>void){
    const b=document.createElement('button');b.textContent=text;b.onclick=click;nav.append(b);
  }
  const settings=()=>options({done:()=>nav.querySelector('button')!.focus(),update:volume,tab:'So i pantalla'});
  button(hasSave()?'Continua la campanya':'Campanya',()=>location.assign('?campanya=1'));
  button('Sala de combat',()=>location.assign('?sala=1'));
  button('Exploració lliure',()=>location.assign('?mon=0'));
  button('Opcions',settings);
  const lab=privateLabEntry('title');
  if(lab)title.append(lab);
  document.body.append(title);
  const items=Array.from(nav.querySelectorAll('button'));
  items[0].focus();
  document.addEventListener('keydown',ev=>{
    if(document.querySelector('dialog[open]'))return;
    if(ev.code==='F2'){ev.preventDefault();settings()}
    if(lab?.contains(document.activeElement))return;
    if(ev.code==='ArrowDown'||ev.code==='ArrowUp'){
      ev.preventDefault();const step=ev.code==='ArrowUp'?-1:1;
      items[(items.indexOf(document.activeElement as HTMLButtonElement)+items.length+step)%items.length].focus();
    }
  });
}
