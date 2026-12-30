import {panel} from '../sanctuary/menu';
import {clearFreeSave,hasExpeditionSave} from '../saves/slots';

export function openFreeSetup(done:()=>void){
  const {dialog,title,add,main,button,status,cancel}=panel();
  dialog.setAttribute('aria-label','Expedició lliure');
  title('Expedició lliure','Una ruta sense santuari','Desament independent');
  const rules=()=>{
    add(main,'p','Aquesta expedició és independent de la campanya. No hi ha santuari ni refugi entre nivells: trobaràs els caminants al llarg de la ruta.');
    add(main,'p','Totes les armes poden sortir als cofres. Els flascons només es reomplen en passar de nivell. Si mors, s’acaba l’expedició lliure, però no perds res de la campanya.');
  };
  const choose=()=>{
    main.replaceChildren();
    add(main,'h3','Tria la teva classe');
    rules();
    const classes=add(main,'section');
    for(const [id,name,detail] of [
      ['espadatxi','Espadatxí','Equilibra el combat de prop i a distància.'],
      ['tanc','Tanc','Aguanta més cops i protegeix-te amb l’escut.'],
      ['arquer','Arquer','Mantén la distància i busca bones línies de tir.']
    ]){
      const card=add(classes,'article');
      add(card,'h3',name);add(card,'p',detail);
      button(card,'Juga amb '+name,()=>location.assign('?lliure=1&nova='+id));
    }
  };
  const overview=()=>{
    main.replaceChildren();rules();
    if(hasExpeditionSave()){
      const row=add(main,'section');
      button(row,'Continua l’expedició lliure',()=>location.assign('?lliure=1'));
      button(row,'Comença una expedició nova',()=>{
        main.replaceChildren();
        add(main,'blockquote','Es perdrà el progrés de l’expedició lliure actual. No es tocarà la campanya.');
        const keep=button(main,'No, conserva-la',()=>{overview();main.querySelector('button')?.focus()},true);
        button(main,'Esborra l’Expedició lliure i torna a començar',()=>{
          if(clearFreeSave())choose();else status.textContent='No s’ha pogut esborrar l’expedició.';
        });
        keep.focus();
      });
    }else button(main,'Tria la classe i comença',choose);
  };
  overview();
  cancel.textContent='Torna al menú';
  dialog.onkeydown=ev=>ev.stopPropagation();
  dialog.onclose=()=>{dialog.remove();done()};
  document.body.append(dialog);dialog.showModal();
}
