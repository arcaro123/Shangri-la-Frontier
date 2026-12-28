const loader=document.getElementById('vortex-loading') as HTMLElement|null;
const stage=document.getElementById('vortex-loading-stage');

export function showLoading(label:string){
  if(stage&&stage.textContent!==label)stage.textContent=label;
  if(loader)loader.hidden=false;
}

export function hideLoading(){
  if(loader)loader.hidden=true;
}
