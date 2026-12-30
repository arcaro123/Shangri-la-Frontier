import type {Expedition} from '../world/expedition';
import type {FieldObject} from '../world/features';
import type {Encounter,Journey} from './journey';
import {emberWords} from '../progression/currency';

const need='No tens prou brases.';
const full='Ja tens tota la vida.';
const stocked='Ja tens tots els flascons.';
const pending='Ja tens una recompensa pendent d’aquest tipus.';
const grants:Record<string,string>={merchant:'merchant',market:'merchant',traveler:'traveler',missing:'traveler',
  library:'compass',creature:'seed',chamber:'heart',refuge:'seed',altar:'clock'};
const price=(j:Journey,n:number)=>j.equipped.has('merchant')?Math.round(n*.8):n;
const restored='Aquesta restauració ja està registrada.';

export function describe(j:Journey,k:string,biome:number):Encounter{
  const scene=j.data.scenes[k];
  const e={...scene,description:emberWords(scene.description),choices:scene.choices.map(c=>({...c,label:emberWords(c.label),detail:emberWords(c.detail).replaceAll('persistent','de la ruta').replace('; ','. ')}))};
  if(k==='merchant'||k==='market'){
    const [a,b]=k==='merchant'?[18,30]:[12,22];
    e.choices[0].label='Medicina · '+price(j,a)+' brases';
    e.choices[1].label='Flascó · '+price(j,b)+' brases';
  }
  if(k==='spring'&&j.spring){
    e.description='El brollador és net gràcies a una restauració anterior.';
    e.choices[0].detail='Recupera un 25 % de vida';
    e.choices[1].detail='Ja has restaurat la xarxa de fonts';
  }
  if(k==='missing'&&j.deliveries.has(k)){
    e.title='Rastre d’una altra caravana';e.description='El sarró porta la mateixa marca que el que vas retornar al refugi.';
  }
  if(k==='traveler'&&j.deliveries.has(k)){
    e.title='Un altre caminant';e.description='El viatger ha sentit parlar del camí segur cap al refugi.';
  }
  if(k==='library'&&j.records.size){
    e.title='Arxiu dels caminants';e.description='Alguns símbols coincideixen amb els records de les cambres secretes.';
  }
  if(j.free){
    if(k==='merchant'||k==='market')
      e.choices[1]={label:'Demana indicacions',detail:'Descobreix els voltants'};
    for(const choice of e.choices){
      if(choice.effect==='flask')Object.assign(choice,{label:'Demana indicacions',detail:'Descobreix els voltants',effect:'reveal',amount:8,cost:0});
      if(choice.effect==='trade'||choice.effect==='forge')Object.assign(choice,{label:'Negocia amb el caminant',detail:'+12 brases per al viatge',effect:'cells',amount:12,cost:0});
      if(choice.effect==='delivery')choice.detail='Brases en passar al següent nivell.';
      if(choice.effect==='garden')choice.detail='Comparteix les llavors · Recupera un 10 % de vida';
    }
    if(k==='traveler'||k==='missing')e.choices[1].detail='Aconsegueix 25 brases en passar al següent nivell.';
  }
  if(k==='memorial'&&j.memorials.has(biome))e.choices[1].detail='Aquest testimoni ja està restaurat';
  return e;
}

// An error keeps the dialog open. Costs and one-use rewards are committed
// together only after checking all preconditions.
export function resolveEvent(g:Expedition,o:FieldObject,index:0|1,guarded:boolean):string{
  const j=g.journey!,p=g.arena.p,k=o.kind,option=o.event!.choices[index];
  const heal=(percent:number)=>{p.hp=Math.min(p.maxHp,p.hp+p.maxHp*percent/100)};
  const reveal=(radius:number)=>g.features.reveals.push({x:o.x,y:o.y,radius});
  const before=g.cells;
  let message=option.label;
  if(o.event!.npc){
    if(guarded)return 'Encara hi ha enemics a prop.';
    const {effect,amount:n=0,cost=0}=option;
    if(g.cells<cost)return need;
    if(effect==='heal'&&p.hp>=p.maxHp)return full;
    if(effect==='flask'&&p.flasks>=p.maxFlasks)return stocked;
    if(effect&&j.benefits[effect])return pending;
    if((effect==='archive'||effect==='garden')&&j.aid.has(effect))return 'Aquesta ajuda ja està registrada.';
    g.cells-=cost;
    switch(effect){
      case 'cells':g.cells+=n;break;
      case 'heal':heal(n);break;
      case 'flask':p.flasks=Math.min(p.maxFlasks,p.flasks+n);break;
      case 'reveal':reveal(n);break;
      case 'archive':j.aid.add(effect);g.features.fragments++;break;
      case 'garden':j.aid.add(effect);heal(10);break;
      case 'trade':case 'route':case 'delivery':case 'forge':
        j.benefits[effect]=n;
        if(effect==='forge')j.aid.add(effect);
        break;
    }
    const npc=o.event!.npc;
    if(index===0)j.trust[npc]=Math.min(10,(j.trust[npc]??0)+1);
    j.discoveries.add(k.slice(3));
    message=option.detail;
  }else switch(k){
    case 'merchant':case 'market':{
      if(j.free&&index===1){reveal(8);break}
      const cost=price(j,(k==='merchant'?[18,30]:[12,22])[index]);
      if(g.cells<cost)return need;
      if(index===0&&p.hp>=p.maxHp)return full;
      if(index===1&&p.flasks>=p.maxFlasks)return stocked;
      g.cells-=cost;
      if(index)p.flasks++;else heal(25);
      message=index?'Flascó comprat':'Medicina comprada';
      break;
    }
    case 'traveler':case 'missing':
      if(index){
        if(j.benefits[k])return pending;
        j.benefits[k]=25;message=j.free?'Promesa acceptada · Passa al següent nivell':'Promesa acceptada · Arriba al refugi';
      }else reveal(k==='traveler'?10:8);
      break;
    case 'altar':
      if(index){
        if(p.hp<=p.maxHp*.15)return 'No tens prou vida per acceptar.';
        p.hp-=p.maxHp*.15;g.cells+=25;message='Ofrena acceptada';
      }else reveal(10);
      break;
    case 'library':
      if(index){g.features.fragments++;message='Record recuperat · +1 fragment'}else reveal(18);
      break;
    case 'creature':
      if(index){g.features.companion=true;message='La criatura t’acompanya durant aquest bioma.'}
      break;
    case 'chamber':
      if(index)reveal(8);
      else if(guarded)return 'La cambra encara està protegida.';
      else{g.cells+=35;message='Cambra ancestral'}
      break;
    case 'refuge':if(index)reveal(8);else heal(20);break;
    case 'cartographer':case 'spring':case 'memorial':{
      const cost=index?({cartographer:15,spring:12,memorial:10})[k]:0;
      if(index&&(k==='spring'&&j.spring||k==='memorial'&&j.memorials.has(g.r.id)))return restored;
      if(g.cells<cost)return need;
      if(k==='spring'&&!index&&p.hp>=p.maxHp)return full;
      g.cells-=cost;
      if(k==='cartographer')reveal(index?22:7);
      if(k==='spring'){if(index)j.spring=true;else heal(j.spring?25:15)}
      if(k==='memorial'){if(index)j.memorials.add(g.r.id);else reveal(8)}
      break;
    }
    default:return 'Trobada desconeguda.';
  }
  if(grants[k]){
    j.owned.add(grants[k]);
    if(j.equipped.has('traveler'))g.cells+=j.equipped.has('merchant')?6:4;
  }
  j.choices.push({kind:k,biome:g.r.id,choice:index});
  const delta=g.cells-before;
  g.say(message+(delta&&option.effect!=='cells'?' · '+(delta>0?'+':'')+delta+' brases':''),4);
  return '';
}
