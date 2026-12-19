import {prefs} from './ui/preferences';
import {titleScreen} from './ui/title';
import {Legacy} from './narrative/history';
import {Journey} from './campaign/journey';
import Phaser from 'phaser';
import {readRegion,regionChoice} from './world/region';
import {worldFixture} from './world/expedition';
import {encounter} from './enemies/duel';
import {fromQuery} from './classes/loadout';
import {loadFixture,offline} from './core/fixture';
import {CombatScene} from './rendering/scene';
const message=document.getElementById('message')!;
const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&matchMedia('(pointer:coarse)').matches);
let software:boolean|undefined;
function scaleForWorld(){
  if(software===undefined){
    const gl=document.createElement('canvas').getContext('webgl');
    if(!gl)throw Error('WebGL no disponible');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=String(gl.getParameter(info?.UNMASKED_RENDERER_WEBGL??gl.RENDERER));
    software=/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render/i.test(renderer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return prefs.quality==='fluid'||prefs.quality==='auto'&&software?1:1.5;
}
async function start(journey?:Journey){
  if(mobile){message.textContent='Aquest joc està fet per a ordinador. Obre VORTEX amb teclat i ratolí.';return}
  try{
    if(!offline&&!location.search){message.textContent="";titleScreen();return}
    const base=await loadFixture();
    const query=new URLSearchParams(location.search);
    const choice=offline?undefined:regionChoice(query);
    const campaign=!offline&&!query.has('bench')&&query.get('campanya')==='1';
    if(campaign&&!journey){
      const asset=async (key:string)=>{
        const res=await fetch(import.meta.env.BASE_URL+'fixture/'+key+'.json');
        if(!res.ok)throw Error('No s’ha pogut carregar '+key);
        return res.json();
      };
      const [rules,book]=await Promise.all([asset('world/rules'),asset('home/home')]);
      journey=new Journey(rules.campaign);journey.home=new Legacy(book);
    }
    const world=choice?await readRegion(choice.id,choice.seed,journey):
      journey?.home?{region:journey.home.region(),path:journey}:undefined;
    const region=world?.region;
    const setup=fromQuery(base,query);
    const f=offline?base:region?worldFixture(setup,region,query):encounter(setup,query);
    if((!f.actors.length&&region?.id!==-1)||!f.art.player_idle)throw Error('Fixture incomplet');
    const preferred=scaleForWorld();
    const scale=region&&region.id>=0?preferred:1.5;
    // Release the previous renderer and its input handlers before loading
    // the next biome. Only the live campaign object crosses a portal.
    const travel=(url:string)=>{
      history.replaceState(null,'',url);
      message.textContent='VORTEX · Carregant…';
      window.vortexPreview=undefined;
      const path=world!.path;
      const gl=(game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
      game.events.once(Phaser.Core.Events.DESTROY,()=>setTimeout(()=>{
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        void start(path);
      },0));
      game.destroy(true);
    };
    const game=new Phaser.Game({type:Phaser.WEBGL,parent:'app',width:Math.round(f.width*scale),height:Math.round(f.height*scale),pixelArt:true,roundPixels:true,
      disablePreFX:true,disablePostFX:true,clearBeforeRender:false,maxTextures:2,
      backgroundColor:'#101620',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},fps:{target:144,smoothStep:false,forceSetTimeOut:false},scene:[new CombatScene(f,region,world?.path,travel)],banner:false});
  }catch(e){message.textContent='No s’ha pogut obrir VORTEX. '+String(e)}
}
void start();
