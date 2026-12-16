import Phaser from 'phaser';
import {Fixture} from './core/types';
import {CombatScene} from './rendering/scene';
const message=document.getElementById('message')!;
const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&matchMedia('(pointer:coarse)').matches);
async function start(){
  if(mobile){message.textContent='Aquest joc està fet per a ordinador. Obre VORTEX amb teclat i ratolí.';return}
  try{
    const response=await fetch(import.meta.env.BASE_URL+'fixture/fixture.json');
    if(!response.ok)throw Error('Recursos originals no preparats');
    const f:Fixture=await response.json();
    if(!f.actors.length||!f.art.player_idle)throw Error('Fixture incomplet');
    const probe=document.createElement('canvas');
    if(!probe.getContext('webgl')&&!probe.getContext('experimental-webgl'))throw Error('WebGL no disponible');
    new Phaser.Game({type:Phaser.WEBGL,parent:'app',width:Math.round(f.width*1.5),height:Math.round(f.height*1.5),pixelArt:true,roundPixels:true,backgroundColor:'#101620',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},fps:{target:144,smoothStep:false,forceSetTimeOut:false},scene:[new CombatScene(f)],banner:false});
  }catch(e){message.textContent='No s’ha pogut obrir el prototip: '+String(e)}
}
void start();
