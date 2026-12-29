import {fragmentLabel} from '../rendering/memory-fragment';
import type Phaser from 'phaser';
import type {Expedition} from '../world/expedition';
import {featureFrame} from '../rendering/feature-view';
import styles from './discovery.css?inline';

export function discovery(scene:Phaser.Scene,game:Expedition,close:()=>void){
  const features=game.features,o=features.choice!;
  const dialog=document.createElement('dialog');
  dialog.className='vx-discovery';
  dialog.setAttribute('aria-labelledby','vx-discovery-title');
  dialog.innerHTML=`<style>${styles}</style><header><canvas></canvas><div>
    <small></small><h2 id="vx-discovery-title"></h2><p></p></div></header>
    <section></section><footer><span role="status"></span><button>Esc · Marxar</button></footer>`;
  const text=(key:string,value:string)=>{fragmentLabel(dialog.querySelector<HTMLElement>(key)!,value)};
  const image=o.event?'vignette-'+o.event.scene:featureFrame(o);
  const frame=scene.textures.getFrame('land-'+game.r.theme,image);
  const canvas=dialog.querySelector('canvas')!;
  canvas.width=frame.cutWidth;canvas.height=frame.cutHeight;
  canvas.getContext('2d')!.drawImage(frame.source.image as HTMLImageElement,
    frame.cutX,frame.cutY,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
  text('small',o.event?'Trobada d’expedició':o.ruin?'Lloc excepcional':game.r.gallery!.name);
  text('h2',o.name);
  text('p',o.event?.description??o.ruin?.description??'Tria una disciplina. Els seus efectes duren tota la ruta.');
  text('footer span',game.cells+' brases · '+features.fragments+' fragments');
  const choose=(i:0|1|2)=>{
    const error=features.resolve(i);
    if(error)text('footer span',error);
    else dialog.close();
  };
  function add(i:0|1,name:string,detail:string){
    const b=document.createElement('button'),note=document.createElement('span');
    b.textContent=name;fragmentLabel(note,detail);b.append(note);b.onclick=()=>choose(i);
    dialog.querySelector('section')!.append(b);
  }
  if(o.event){
    o.event.choices.forEach((c,i)=>add(i as 0|1,c.label,c.detail+(c.cost?' · '+c.cost+' brases':'')));
  }else if(o.ruin){
    add(0,'Examinar el testimoni','Llegeix la història del lloc sense gastar brases');
    const effect=o.kind==='glasshouse'?'Recupera un 25 % de vida':'Revela les galeries properes';
    add(1,o.ruin.label,o.ruin.cost+' brases · +1 fragment · '+effect);
  }else o.choices!.forEach((choice,i)=>add(i as 0|1,choice.name,choice.text));
  dialog.querySelector<HTMLButtonElement>('footer button')!.onclick=()=>choose(2);
  dialog.onkeydown=e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();choose(2);return}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();
      const buttons=Array.from(dialog.querySelectorAll('button'));
      const i=buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i+(e.key==='ArrowDown'?1:2))%3].focus();
    }
  };
  dialog.onclose=()=>{features.choice=undefined;dialog.remove();close()};
  document.body.append(dialog);dialog.showModal();
}
