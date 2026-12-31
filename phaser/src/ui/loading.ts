const loader=document.getElementById('vortex-loading') as HTMLElement|null;
const stage=document.getElementById('vortex-loading-stage');
let reveal:Animation|undefined;

export function showLoading(label:string){
  if(stage&&stage.textContent!==label)stage.textContent=label;
  reveal?.cancel();
  reveal=undefined;
  if(loader){
    loader.hidden=false;
    loader.style.pointerEvents='';
  }
}

export function hideLoading(smooth=false){
  if(!loader||loader.hidden)return;
  reveal?.cancel();
  reveal=undefined;
  if(!smooth||typeof loader.animate!=='function'){
    loader.hidden=true;
    return;
  }
  // The scene is already ready; the old curtain must not hold up controls.
  loader.style.pointerEvents='none';
  const animation=reveal=loader.animate([{opacity:1},{opacity:0}],{duration:165,easing:'ease-out',fill:'forwards'});
  animation.onfinish=()=>{
    if(reveal!==animation)return;
    loader.hidden=true;
    animation.cancel();
    reveal=undefined;
  };
}
