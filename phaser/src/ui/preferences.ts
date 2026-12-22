export const controls:Record<string,string>={KeyA:'Esquerra',KeyD:'Dreta',Space:'Salta',KeyS:'Baixa',KeyC:'Esquiva',KeyJ:'Arma esquerra',KeyK:'Arma dreta',
  KeyE:'Habilitat 1',KeyR:'Habilitat 2',KeyF:'Flascó',KeyG:'Interactua',KeyX:'Puja',KeyZ:'Baixa amb ascensor',KeyB:'Equipament',KeyN:'Bestiari',KeyQ:'Mapa',KeyP:'Expedició'};
const key='vortex.phaser.preferences.v1';
export function defaults(){
  const reduceMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  return {quality:'auto',volume:100,music:100,effects:100,minimap:true,fps:false,reduceMotion,bindings:Object.fromEntries(Object.keys(controls).map(k=>[k,k])) as Record<string,string>};
}
export function normalize(raw:unknown){
  const out=defaults();
  if(!raw||typeof raw!=='object')return out;
  const r=raw as Partial<typeof out>;
  if(r.quality&&['auto','fluid','detail'].includes(r.quality))out.quality=r.quality;
  for(const name of ['volume','music','effects'] as const){
    const value=r[name];
    if(typeof value==='number'&&Number.isFinite(value))out[name]=Math.max(0,Math.min(100,Math.round(value)));
  }
  for(const name of ['minimap','fps','reduceMotion'] as const)if(typeof r[name]==='boolean')out[name]=r[name];
  if(r.bindings&&typeof r.bindings==='object'){
    // Move the old default from M to Q, preserving deliberate rebindings.
    const rawBindings={...r.bindings};
    if(rawBindings.KeyQ===undefined&&allowed(rawBindings.KeyM)){
      const former=rawBindings.KeyM;
      rawBindings.KeyQ=former==='KeyM'?'KeyQ':former;
      if(former==='KeyM')for(const k of Object.keys(rawBindings))
        if(k!=='KeyM'&&k!=='KeyQ'&&rawBindings[k]==='KeyQ')rawBindings[k]='KeyM';
    }
    const pairs=Object.keys(controls).map(k=>[k,rawBindings[k]]);
    if(pairs.every(([,v])=>allowed(v))&&new Set(pairs.map(([,v])=>v)).size===pairs.length)out.bindings=Object.fromEntries(pairs);
  }
  return out;
}
function allowed(code:string){return typeof code==='string'&&/^(Key[A-UW-Z]|Space|Digit[4-9])$/.test(code)&&code!=='KeyW'}
export const prefs=defaults();
try{Object.assign(prefs,normalize(JSON.parse(localStorage.getItem(key)??'null')))}catch{/* Storage is optional. */}
export function storePreferences(){
  try{localStorage.setItem(key,JSON.stringify(prefs));return true}catch{return false}
}
export function rebind(action:string,physical:string){
  if(!(action in controls)||!allowed(physical))return false;
  const old=Object.keys(controls).find(k=>prefs.bindings[k]===physical);
  if(old)prefs.bindings[old]=prefs.bindings[action];
  prefs.bindings[action]=physical;return true;
}
export function translate(code:string){
  const action=Object.keys(controls).find(k=>prefs.bindings[k]===code);
  return action??(code in controls?'':code);
}
export function keyName(action:string){
  const code=prefs.bindings[action]??action;
  return code==='Space'?'Espai':code.replace(/^(Key|Digit)/,'');
}
