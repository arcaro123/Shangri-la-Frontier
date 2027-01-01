import {prepareKingPassage} from './world/king-passage';
import {finalAscentRegion} from './world/final-ascent-region';
import {freeSlot,resources,sessions,slot,Slots,Session} from './saves/slots';
import {revive,resumeQuery,restoreEvents} from './saves/snapshot';
import {generateRegion} from './world/generation';
import {prefs} from './ui/preferences';
import {titleScreen} from './ui/title';
import {hideLoading,showLoading} from './ui/loading';
import {Legacy} from './narrative/history';
import {Journey} from './campaign/journey';
import {freeClass,startFree} from './campaign/free';
import Phaser from 'phaser';
import {campaignVariant,biomeLayout,readRegion,regionChoice} from './world/region';
import {worldFixture} from './world/expedition';
import {encounter} from './enemies/duel';
import {fromQuery} from './classes/loadout';
import {loadFixture,offline} from './core/fixture';
import './ui/private-launcher';
import {CombatScene} from './rendering/scene';
import {privateLab,openWorkbench,tuneLab,labBackdrop} from '@vortexLab';
import stonework from './ui/stonework.css?inline';

// Inline so the same skin is included in the portable single-script builds.
const stoneworkStyle=document.createElement('style');
stoneworkStyle.textContent=stonework;
document.head.append(stoneworkStyle);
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
  if(mobile){hideLoading();message.textContent='Aquest joc està fet per a ordinador. Obre VORTEX amb teclat i ratolí.';return}
  try{
    if(!offline&&!location.search){
      message.textContent='';
      if(!privateLab){titleScreen();hideLoading();return}
      labBackdrop();await openWorkbench(await loadFixture());hideLoading();return;
    }
    showLoading('Carregant els recursos…');
    const base=await loadFixture();
    let query=new URLSearchParams(location.search);
    if(!privateLab&&!query.has('bench')){
      for(const key of ['duel','guardia','mida','aspecte','elit','parella','fase','pols','lab'])query.delete(key);
    }
    if(privateLab){query.delete('campanya');query.delete('lliure')}
    const free=!offline&&!query.has('bench')&&query.get('lliure')==='1';
    const campaign=!offline&&!query.has('bench')&&query.get('campanya')==='1';
    if((free||campaign)&&!journey){
      const c=await resources(base),keys=free?freeSlot:slot,slots=new Slots(c,undefined,keys),session=new Session(slots);
      let stored;
      try{
        stored=slots.read();
        if(free&&!stored)for(const key of [keys.backup,keys.protected]){
          try{stored=slots.read(key);if(stored)break}catch{/* continue with the other free slot */}
        }
      }catch{
        for(const key of [keys.backup,keys.protected]){
          try{stored=slots.read(key);if(stored)break}catch{/* try the next automatic restore point */}
        }
        if(!stored){
          hideLoading();
          message.textContent='No s’ha pogut obrir aquesta partida. Se n’han conservat les dades.';
          const back=document.createElement('button');back.textContent='Torna al menú';
          back.onclick=()=>location.assign(location.pathname);
          message.append(document.createElement('br'),back);return;
        }
      }
      if(stored){
        journey=revive(stored,c);session.checkpoint=stored.run;
        if(journey.free)journey.home!.unlocked=Object.keys(c.f.weapons);
        query=resumeQuery(stored);
      }else if(free){
        const role=query.get('nova');
        if(!freeClass(role)){location.replace(location.pathname);return}
        const seed=crypto.getRandomValues(new Uint32Array(1))[0];
        journey=startFree(c,role,seed);
        query=new URLSearchParams({lliure:'1',mon:'0',llavor:String(seed),classe:role});
      }else{
        journey=new Journey(c.data);journey.home=new Legacy(c.book);
        query=new URLSearchParams({campanya:'1'});
      }
      sessions.set(journey,session);history.replaceState(null,'','?'+query);
    }
    if(!privateLab&&!offline&&!journey&&query.get('santuari')==='visita'&&!query.has('mon')){
      const c=await resources(base);
      journey=new Journey(c.data);journey.home=new Legacy(c.book);
      journey.home.intro=true; // A visit from free play must never replace a campaign save.
    }
    showLoading('Preparant el mapa…');
    const choice=offline?undefined:regionChoice(query);
    const session=journey&&sessions.get(journey);
    const ascent=session?.checkpoint?.ascent;
    const generation=journey&&(ascent!==undefined||session?.checkpoint?.events)?new Journey(journey.data):journey;
    if(generation&&journey?.free)generation.free=true;
    const world=choice&&session&&journey?{path:journey,region:generateRegion(session.slots.catalog.rules,choice.id,choice.seed,
      generation,
      session.checkpoint?(session.checkpoint.routeLayout??'classic'):biomeLayout(campaignVariant(choice.seed,choice.id)),
      {stage:journey.completed.size,events:session.checkpoint?.events})}:choice?await readRegion(choice.id,choice.seed,journey,choice.variant):
      journey?.home?{region:journey.home.region(),path:journey}:undefined;
    const baseRegion=world?.region;
    const region=baseRegion&&ascent!==undefined&&!journey?.free?
      {...finalAscentRegion(baseRegion,ascent),ascent}:
      baseRegion&&journey?.home?.intro&&session&&!journey.free?prepareKingPassage(baseRegion):baseRegion;
    if(region&&journey&&session?.checkpoint&&ascent===undefined)restoreEvents(region,journey,session.checkpoint);
    const preset=fromQuery(base,query),setup=privateLab?tuneLab(preset,query):preset;
    const interactive=offline?base:region?worldFixture(setup,region,query):encounter(setup,query);
    const f:typeof interactive=offline||query.has('bench')?interactive:{...interactive,movementProfile:'agile'};
    if((!f.actors.length&&region?.id!==-1)||!f.art.player_idle)throw Error('Fixture incomplet');
    const preferred=scaleForWorld();
    const scale=region&&region.id>=0?preferred:1.5;
    // Release the previous renderer and its input handlers before loading
    // the next biome. Only the live campaign object crosses a portal.
    const travel=(url:string)=>{
      history.replaceState(null,'',url);
      message.textContent='';
      showLoading('Travessant el portal…');
      window.vortexPreview=undefined;
      const path=world!.path;
      if(path.free&&!new URL(url,location.href).searchParams.has('lliure')){
        session?.slots.clearFree();
        location.assign(url);
        return;
      }
      if(session&&!new URL(url,location.href).searchParams.has('mon'))session.save(path);
      const gl=(game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
      game.events.once(Phaser.Core.Events.DESTROY,()=>setTimeout(()=>{
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        void start(path);
      },0));
      game.destroy(true);
    };
    showLoading('Preparant l’escena…');
    const game=new Phaser.Game({type:Phaser.WEBGL,parent:'app',width:Math.round(f.width*scale),height:Math.round(f.height*scale),pixelArt:true,roundPixels:true,
      disablePreFX:true,disablePostFX:true,clearBeforeRender:!!region,maxTextures:2,
      backgroundColor:'#101620',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},fps:{target:144,smoothStep:false,forceSetTimeOut:false},scene:[new CombatScene(f,region,world?.path,travel)],banner:false});
  }catch(e){hideLoading();message.textContent='No s’ha pogut obrir VORTEX. '+String(e)}
}
void start();
