import type {Journey} from '../campaign/journey';
import {ioraGallery} from '../narrative/iora-gallery';
import {neriEarlyGuardians} from '../narrative/neri-early-guardians';

export const residentJobs={
  iora:'Traça una ruta al mapa', neri:'Comprova la corretja de l’escut', bram:'Ajusta una llosa amb el martell',
  luma:'Prepara un remei al morter', orun:'Anota un record al còdex', sira:'Cus un pedaç al sarró',
  ves:'Tria i lliga les herbes', tarek:'Treballa una fulla a l’enclusa', eloi:'Encén una espelma'
} as const;
type Id=keyof typeof residentJobs;
type Voice={greeting:string;self:string;default:string;story:string;bond:string;topics:[RegExp,string][]};
const voices:Record<Id,Voice>={
  iora:{
    greeting:'Deixa’m acabar aquest traç. Va, digues: què has vist a fora?',
    self:'Soc l’Iora. Abans dibuixava fronteres; ara dibuixo els llocs per on la gent pot tornar viva.',
    default:'Si em dius un lloc o què busques, et puc orientar. Sé de rutes, passadissos i registres.',
    story:'El primer mapa que vaig fer era al revers d’una carta. Vaig marcar la tornada abans que la sortida.',
    bond:'La confiança és com un mapa: es guanya anotant també allò que no coneixem.',
    topics:[
      [/secret|ocult|amag|esquerd|run(e|a)|segell/,'Atura’t si veus una esquerda fina. Busca els relleus del segell a l’entorn; forçar-lo a cops no et resoldrà la pista.'],
      [/map|orient|rut|sortid|porta|bioma/,'Obre el mapa amb Q i pren l’entrada com a referència. Si un camí baixa i torna a pujar, mira si connecta amb una ruta que ja coneixes.'],
      [/recor|arxiu|memori/,'Cada record té una posició. Dos records relacionats poden dir molt més que un de sol; porta’ls a l’arxiu.']]
  },
  neri:{
    greeting:'Un moment. Si aquesta sivella cedeix, també cedirà el meu braç. Què necessites?',
    self:'Soc la Neri, guardiana del santuari. Protegeixo aquesta gent, no les parets.',
    default:'Puc parlar-te de guardians, de com defensar-te o del que fem quan ens assetgen.',
    story:'Vaig perdre el primer escut perquè no sabia cedir terreny. Des d’aleshores en deixo sempre una mica per a la retirada.',
    bond:'Em refio de qui avisa abans d’actuar i de qui sap aturar-se quan algú li demana espai.',
    topics:[
      [/esquiv|bloque|escut|defens|parad|salta/,'No esquivis quan veus el senyal: prepara’t i mou-te quan comença l’atac. Després recupera la distància.'],
      [/jefe|boss|guardia|custodi|embosc/,'Mira què fa el guardià després del cop. El seu descans acostuma a ser millor oportunitat que una entrada a cegues.'],
      [/cop|agress|atac|lluit|arma/,'Dins del santuari no brandis l’arma contra ningú. Un avís no és una invitació a provar sort una altra vegada.']]
  },
  bram:{
    greeting:'T’has fixat que aquesta llosa encara balla? Aguanta’m la conversa mentre l’ajusto.',
    self:'Soc en Bram. Allò que els altres donen per perdut, jo ho passo pel nivell abans de decidir.',
    default:'De pedra, reforços i restauració et diré tot el que sé. Sobre encanteris, parla amb algú més valent.',
    story:'Vaig aprendre l’ofici arreglant una escola. Els alumnes corregien les meves mides amb guix quan no mirava.',
    bond:'Per mi, ajudar és fer-se present quan encara queda la part pesada de la feina.',
    topics:[
      [/restaur|constru|obra|sala|santuari/,'Comença per les sales d’ús diari. Restaurar el santuari obre espai per a més gent i alguns projectes necessiten ajuda trobada fora.'],
      [/fragments?|material|generador/,'Els fragments són per a obres i projectes del santuari. Comprova els requisits a Restauració abans de gastar-los.'],
      [/pedra|passadis|mur|terra/,'Una junta nova en una paret vella no menteix. Mira-la de prop abans de decidir que el passadís s’ha acabat.']]
  },
  luma:{
    greeting:'Vigila el morter, encara és calent. Explica’m què et preocupa.',
    self:'Soc la Luma. Tinc remeis per a moltes ferides i sentit comú per a les altres.',
    default:'Parla’m de ferides, flascons, fogueres o de la font. Si no sé què et passa, no t’endossaré cap remei.',
    story:'En una inundació vaig salvar la capsa de llavors i vaig perdre la dels remeis. Va resultar que havia salvat la més important.',
    bond:'No cal que em demostris res aguantant un dolor que pots evitar.',
    topics:[
      [/cur|flasc|poci|ferid|vida|malalt/,'A camp obert, busca un moment segur abans de curar-te: el flascó et demana temps i un cop el pot interrompre.'],
      [/foguera|descans|refugi/,'Una foguera et deixa tornar-hi amb els recursos recuperats. No la deixis enrere per orgull si ja estàs al límit.'],
      [/font|aigua|remei|herb/,'No totes les aigües són iguals. Si la font es pot restaurar, aquesta ajuda es nota més enllà de la primera vegada.']]
  },
  orun:{
    greeting:'No tanquis el còdex encara: aquesta tinta necessita un moment. Parla, t’escolto.',
    self:'Soc l’Orun. Ara custodio allò que la memòria, tota sola, no sabria conservar.',
    default:'Puc explicar-te què sabem dels records, de la Fractura o dels vincles. No els confonc amb les llegendes.',
    story:'El meu mestre deixava una pàgina en blanc després de cada certesa. Deia que era el lloc de les proves que encara no teníem.',
    bond:'M’importa que em preguntis què sé i què només sospito. Així m’ajudes a no barrejar-ho.',
    topics:[
      [/recor|vincl|arxiu|codex|memori/,'Un record explica una escena. Els vincles apareixen quan reuneixes les peces relacionades; llavors s’entén qui hi va intervenir.'],
      [/fractura|historia|llegenda|origen/,'No tenim una sola versió de la Fractura. El que veus i allò que decideixes compartir pot canviar com l’expliquem.'],
      [/final|decisi|secre|custodi/,'Els finals depenen també de les decisions, els testimonis i la restauració. Cap trofeu no substitueix escoltar la gent que hi era.']]
  },
  sira:{
    greeting:'Quasi he acabat de cosir el sarró. On vols anar?',
    self:'Soc la Sira. He après més de les tornades improvisades que de totes les sortides ben planificades.',
    default:'Si em parles de camins, refugis o caravanes et puc ser útil; sobretot si has perdut el nord.',
    story:'Una vegada vaig seguir una caravana només pel so del seu fanal. En arribar, em van demanar a mi que els guiés.',
    bond:'Si promets una cosa pel camí, compleix-la quan arribis. Els refugis es mantenen amb promeses així.',
    topics:[
      [/cam[ií]|rut|map|bioma|explo/,'Deixa una ruta de retirada oberta. El ramal curt t’estalvia temps; el llarg et dona opcions si hi ha problemes.'],
      [/caravan|lliur|promes|encarrec/,'Acceptar un encàrrec no és completar-lo. Porta el que has promès fins al refugi abans de donar-lo per fet.'],
      [/refugi|portal|sortid/,'Entre zones, aprofita el refugi per anotar què t’ha fallat i comprovar l’equip abans de triar cap a on vas.']]
  },
  ves:{
    greeting:'No barregis les fulles tendres amb les seques. I ara sí: què em vols preguntar?',
    self:'Em dic Ves. Recullo el que creix allà on ningú no miraria.',
    default:'Demana’m per plantes, criatures o recursos. Si t’has perdut, la Sira sabrà orientar-te millor.',
    story:'El primer test que vaig fer era un casc esquerdat. Va donar una flor abans que el jardí del rei.',
    bond:'M’estimo més que m’expliquis què has observat que no pas que em diguis que sí a tot.',
    topics:[
      [/herb|plant|bolet|jardi|llavor|panta/,'Fixa’t en les fulles, no només en el color. Els bolets del pantà s’assemblen de lluny; alguns reaccionen si t’hi quedes a tocar.'],
      [/animal|monstre|criatur|neutr/,'No tot el que respira a les coves et vol fer mal. Mira què protegeix abans de decidir si val la pena provocar-lo.'],
      [/recur|brasa|brase|cel.les|fragments?/,'Recullo només el que puc aprofitar. Si duus recursos per a les millores, no els gastis tots en la primera oportunitat.']]
  },
  tarek:{
    greeting:'Escolta aquest so: encara no és el d’una bona fulla. Què vols provar?',
    self:'Soc en Tarek, el ferrer. No faig la mateixa arma per a dues mans diferents.',
    default:'Puc parlar de fulles, gravats, armes o com comparar-ne el ritme. Digues què vols canviar.',
    story:'Vaig passar un hivern fent una espasa massa llarga per a la porta del taller. Des d’aleshores provo les eines abans d’enllustrar-les.',
    bond:'Un bon ferrer escolta el que no t’ha funcionat. Digue-m’ho sense por; el ferro no s’ofèn.',
    topics:[
      [/forja|grav|millor|experien|mestr/,'A la forja pots comparar què fa cada gravat. El requisit d’experiència és de l’arma que vols millorar, no pas del personatge.'],
      [/arma|espasa|arc|mal|dany|obrir|desbloq/,'Quan trobis una arma, compara el dany i el ritme. La més forta sobre el paper no t’ajudarà si el cop no arriba a temps.'],
      [/veloc|rapid|combo|escut|pes/,'Si et costa acabar un atac sense rebre un cop, prova una arma amb recuperació més curta en lloc de només més dany.']]
  },
  eloi:{
    greeting:'Una espelma petita també fa camí. Seu un moment si vols parlar.',
    self:'Soc l’Eloi. Porto molt de temps caminant i encara canvio d’opinió quan aprenc una cosa nova.',
    default:'Parla’m de la Fractura, els pelegrins o de com t’ha anat fora. No et prometo respostes per a tot.',
    story:'El meu primer pelegrinatge va acabar a mig camí. Hi vaig tornar anys després i vaig veure que aquell lloc era també una arribada.',
    bond:'Hi ha coses que no es perdonen de seguida. Però un primer pas sincer ja compta.',
    topics:[
      [/fractura|historia|origen|pelegr|ritual/,'Abans de la Fractura enteníem els portals com a camins. Ara sabem que també porten els rastres de qui els ha travessat.'],
      [/derrot|mor|fracass|por/,'Tornar viu no és fracassar. Tria una cosa concreta per provar diferent abans de fer un altre intent.'],
      [/santuari|refugi|espelma|descans/,'El santuari no és només el lloc d’on surts. És on pots aprendre per què val la pena tornar.']]
  }
};

const clean=(value:string)=>value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const apology=/\b(perdo|perdona(?:m)?|perdon|disculpa(?:m)?|ho sento|lo siento|sorry|em sap greu)\b/;
const appreciation=/\b(gracies|muchas gracias|agradezco|agraeixo|agrait|thanks|thank you|t'ho agraeixo)\b/;
const insult=/\b(imbecil|inutil|gilipollas|idiota|estupid|estupida|et matare|et pegare|te voy a matar|et fare mal)\b/;
const negated=/\b(no et matare|no et pegare|no et fare mal|no ets (?:un |una )?|no vull insultar|no et vull fer mal)\b/;
const addressed=/^(?:(?:ets|eres|mira) )?(?:(?:un|una) )?(?:imbecil|inutil|gilipollas|idiota|estupid|estupida)(?:[\s!.,]|$)|\b(?:ets|eres) (?:un |una )?/;

export function residentSpeech(j:Journey,id:string,message:string){
  const voice=voices[id as Id];
  if(!voice||!j.home)return {text:'No t’he entès. Pots fer-me una pregunta més concreta?',delta:0};
  const source=clean(message.slice(0,200));
  const trust=j.trust[id]??0,quoted=/["“”«»]/.test(message);
  const hostile=!quoted&&!negated.test(source)&&insult.test(source)&&(addressed.test(source)||/\b(et matare|et pegare|te voy a matar|et fare mal)\b/.test(source));
  if(hostile){
    const delta=change(j,id,'rude',-1);
    return {text:trust<-2?'Ja t’he avisat. Deixa’m espai.':'No et parlaré com si no hagués passat res. Si tens una pregunta, fes-la sense amenaces ni insults.',delta};
  }
  if(!quoted&&apology.test(source)&&!/\b(no em sap greu|no ho sento|no lo siento)\b/.test(source)){
    const delta=trust<0?change(j,id,'repair',Math.min(2,-trust)):0;
    return {text:delta?'T’agraeixo que hagis fet el primer pas. Donem-nos una mica de temps.':trust<0?'Ja t’he sentit. Deixa que els fets acompanyin les paraules.':'D’acord. No ens cal tornar-hi; què vols saber?',delta};
  }
  const polite=!quoted&&appreciation.test(source)&&!/\b(no t'ho agraeixo|no et dono les gracies|no ho agraeixo)\b/.test(source);
  const topic=voice.topics.find(([pattern])=>pattern.test(source));
  const gallery=/\b(muntacarregues|ferreria|gremis|drecera)\b/.test(source)?ioraGallery(j,id):undefined;
  const guardian=/\b(ogre|miners?|refugis?|mines)\b/.test(source)?neriEarlyGuardians(j,id):undefined;
  const details=gallery??guardian??topic?.[1]??(
    /\b(confian[cç]a|amistat|relacio)\b/.test(source)?voice.bond:
    /\b(qui ets|com et dius|com te llamas|who are you|que (?:hi )?fas|quin ofici|de que treballes|la teva feina)\b/.test(source)?voice.self:
    /\b(la teva historia|el teu passat|d'on vens|d'on ets|la teva vida|record teu|tu historia)\b/.test(source)?voice.story:
    /^(hola|bon dia|bone?s? (?:tarda|nit)|hello|ei)[!. ]*$/.test(source)?voice.greeting:''
  );
  if(polite){
    const delta=trust>=0?change(j,id,'thanks',1):0;
    return {text:details?'Gràcies a tu. '+details:trust<0?'Gràcies. Encara ens queda una conversa pendent.':trust>=4?'Gràcies a tu per tornar i explicar-me com t’ha anat.':'De res. Pots tornar quan tinguis una altra pregunta.',delta};
  }
  if(details)return {text:details,delta:0};
  if(/\b(com estas|com va|que tal|estas be)\b/.test(source))
    return {text:(trust<0?'Encara necessito una mica d’espai.':trust>=4?'Millor que l’última vegada. ': '')+voice.greeting,delta:0};
  return {text:voice.default,delta:0};
}

const change=(j:Journey,id:string,event:string,amount:number)=>{
  const h=j.home!;
  const key=id+':'+event;
  if(h.social[key]===h.attempts)return 0;
  h.social[key]=h.attempts;
  const before=j.trust[id]??0;
  j.trust[id]=Math.max(-10,Math.min(10,before+amount));
  return j.trust[id]-before;
};
export function residentProvocation(j:Journey,id:string,armed:boolean){
  if(!j.home)return 0;
  return change(j,id,armed?'fight':'warning',armed?-2:-1);
}
