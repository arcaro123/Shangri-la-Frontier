import {panel} from '../sanctuary/menu';
import {stage} from './migrate';
import {check,readJSON,type Snapshot} from './snapshot';
import {Slots,slot,resources,type Session} from './slots';

function download(raw:string){
  const href=URL.createObjectURL(new Blob([raw],{type:'application/json'})),a=document.createElement('a');
  a.href=href;a.download='VORTEX-Phaser-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(href),3000);
}
export async function saves(done:()=>void,session?:Session,live?:()=>Snapshot){
  const {dialog,title,add,main,button,status,cancel,nav}=panel();
  title('Desaments');cancel.textContent='Torna';
  dialog.onclose=()=>{dialog.remove();done()};
  document.body.append(dialog);dialog.showModal();
  status.textContent='Carregant les dades de campanya…';
  const failure=()=>{status.textContent='No s’ha pogut validar la còpia. La partida actual es conserva.'};
  try{
    const slots=session?.slots??new Slots(await resources());
    if(!dialog.open)return;
    const c=slots.catalog;
    add(main,'p','La campanya es desa en aquest navegador. En reprendre-la tornaràs a l’última foguera o a l’entrada del bioma. Els canvis del refugi es desen quan tries una ruta.');
    add(main,'p','Importa una còpia JSON de Phaser o tria alhora meta.json i savegame_arquitectura.json de Pygame. Pots importar només el progrés permanent. Els originals es conserven.');
    const area=add(main,'section'),source=add(area,'article');
    add(source,'h3','Importa fitxers');
    const picker=add(source,'input');picker.type='file';picker.accept='.json,application/json';picker.multiple=true;
    picker.style.maxWidth='94%';picker.ariaLabel='Fitxers de partida';
    const stageArea=add(main,'div');
    function preview(save:Snapshot,notes:string[]){
      stageArea.replaceChildren();const h=save.home;
      add(stageArea,'h3',(save.run?c.rules.charts[save.run.level].name:'Santuari')+'   ·   '+save.fragments+' fragments');
      add(stageArea,'p',h.unlocked.length+' armes   ·   '+h.wins+' victòries   ·   '+h.restoration+'/3 restauracions   ·   Llavor '+h.seed);
      for(const line of notes)add(stageArea,'p',line);
      button(stageArea,'Confirma la importació',()=>{
        try{
          slots.write(save,true);
          if(session)session.stopped=true;
          location.assign('?campanya=1');
        }catch{status.textContent='No s’ha pogut substituir la partida. Comprova l’espai disponible i les altres pestanyes.'}
      },true);
      status.textContent='En confirmar, es conservarà una còpia de la partida anterior de Phaser.';
    }
    let generation=0;
    picker.onchange=async()=>{
      const current=++generation;
      stageArea.replaceChildren();
      try{
        const files=Array.from(picker.files??[]);
        if(files.length>2||files.some(f=>f.size>2_000_000))throw Error();
        const raw=await Promise.all(files.map(f=>f.text()));
        if(current!==generation)return;
        const {save,notes}=stage(raw,c);preview(save,notes);
      }catch{failure()}
    };
    const exportBtn=button(nav,'Exporta la partida',()=>{
      try{download(live?JSON.stringify(check(live(),c)):slots.get(slot.active)!);status.textContent='Còpia exportada.'}catch{failure()}
    });
    exportBtn.disabled=!live&&!slots.get(slot.active);
    for(const [key,name] of [[slot.backup,'Últim desament anterior'],[slot.protected,'Abans de la importació']]){
      const raw=slots.get(key);if(!raw)continue;
      button(nav,name,()=>{generation++;stageArea.replaceChildren();try{preview(check(readJSON(raw),c),['Revisa la còpia abans de recuperar-la.'])}catch{failure()}});
    }
    const clean=add(area,'article');add(clean,'h3','Torna a començar');
    add(clean,'p','Guarda una còpia si vols conservar més d’una campanya.');
    button(clean,'Prepara una campanya nova',()=>{
      generation++;
      const {save}=stage([JSON.stringify({fragments:0,restoration:0,unlocked:[]})],c);
      save.home.intro=false;preview(save,['Es començarà des del pròleg.']);
    });
    status.textContent=session?.error||'Només es modifica la partida de Phaser si confirmes la importació.';
  }catch{failure()}
}
