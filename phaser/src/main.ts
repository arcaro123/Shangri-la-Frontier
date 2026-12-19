import type {Journey} from './campaign/journey';
import Phaser from 'phaser';
import {readRegion,regionChoice} from './world/region';
import {worldFixture} from './world/expedition';
import {encounter} from './enemies/duel';
import {fromQuery} from './classes/loadout';
import {loadFixture,offline} from './core/fixture';
import {CombatScene} from './rendering/scene';
const message=document.getElementById('message')!;
const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&matchMedia('(pointer:coarse)').matches);
async function start(journey?:Journey){
  if(mobile){message.textContent='Aquest joc està fet per a ordinador. Obre VORTEX amb teclat i ratolí.';return}
  try{
    const base=await loadFixture();
    const query=new URLSearchParams(location.search);
    const choice=offline?undefined:regionChoice(query);
    const world=choice?await readRegion(choice.id,choice.seed,journey):undefined;
    const region=world?.region;
    const setup=fromQuery(base,query);
    const f=offline?base:region?worldFixture(setup,region,query):encounter(setup,query);
    if(!f.actors.length||!f.art.player_idle)throw Error('Fixture incomplet');
    const probe=document.createElement('canvas');
    if(!probe.getContext('webgl')&&!probe.getContext('experimental-webgl'))throw Error('WebGL no disponible');
    // Release the previous renderer and its input handlers before loading
    // the next biome. Only the live campaign object crosses a portal.
    const travel=(url:string)=>{
      history.replaceState(null,'',url);
      message.textContent='VORTEX · Entrant al bioma…';
      window.vortexPreview=undefined;
      const path=world!.path;
      game.events.once(Phaser.Core.Events.DESTROY,()=>setTimeout(()=>void start(path),0));
      game.destroy(true);
    };
    const game=new Phaser.Game({type:Phaser.WEBGL,parent:'app',width:Math.round(f.width*1.5),height:Math.round(f.height*1.5),pixelArt:true,roundPixels:true,
      disablePreFX:true,disablePostFX:true,clearBeforeRender:false,maxTextures:2,
      backgroundColor:'#101620',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},fps:{target:144,smoothStep:false,forceSetTimeOut:false},scene:[new CombatScene(f,region,world?.path,travel)],banner:false});
  }catch(e){message.textContent='No s’ha pogut obrir el prototip: '+String(e)}
}
void start();
