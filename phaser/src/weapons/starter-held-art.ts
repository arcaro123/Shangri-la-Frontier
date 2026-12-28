import {weaponSVG} from './held-relic-art';

const outlined=(d:string,c:string)=>`<path d="${d}" fill="${c}" stroke="#201e29" stroke-width="2" paint-order="stroke"/>`;
const ink=(d:string,c:string)=>`<path d="${d}" fill="${c}"/>`;
// Preserve the hand pivots and scale of the original atlas cells. These
// are side-on in-world sprites, not copies of the inventory icons.
const sword=weaponSVG(outlined('M2 28h14v-5h5v5h23l6 4-6 4H21v5h-5v-5H2z','#96664f')+
  ink('M20 27h22l9 5-9 5H20z','#677e8b')+ink('M21 27h21l9 5h-9l-3-2H21z','#e2e0ce')+
  ink('M25 35h8v2h-8zm12-3h4v2h-4zm7 2h3v1h-3z','#a35e45')+
  ink('M16 23h3v6h-3zm0 12h3v6h-3zm-12-5h3v4H4zm5 0h3v4H9z','#dfaa6d'));
const dagger=weaponSVG(outlined('M1 29h10v-4h3v4h12l10 3-10 5H14v3h-3v-4H1z','#614137')+
  ink('M14 28h10l12 4-11 5H14z','#7b9d91')+ink('M15 28h9l12 4h-8l-5-2h-8z','#d7efdb')+
  ink('M10 25h3v16h-3zm-7 5h2v4H3zm4 0h2v4H7z','#ceaf76'));
const throwKnife=weaponSVG(outlined('M4 29h11v-4h4v3h12l7 4-7 4H19v4h-4v-5H4z','#6b5650')+
  ink('M19 28h11l8 4-8 4H19z','#8198af')+ink('M19 28h11l8 4H26l-4-2h-3z','#ecede9')+
  ink('M6 29h3v6H6zm5 0h2v6h-2zm4-4h3v15h-3z','#d6a86a'));
function boneBow(drawn:boolean){
  return weaponSVG('<path d="M25 9L'+(drawn?'8':'24')+' 32 25 55" stroke="#d7ccaf" fill="none" stroke-width="2"/>'+
    outlined('M23 7h8v4h6v5h5v8h6v16h-6v8h-5v5h-6v4h-8v-4h6v-5h4v-6h5v-8h4v-4h-4v-8h-5v-6h-4v-5h-6z','#a99777')+
    ink('M24 7h6v4h5v5h5v8h4v5h-3v-5h-5v-8h-4v-5h-8zm17 31h4v4h-4v6h-5v5h-6v3h-6v-3h6v-5h5v-6h6z','#eadaba')+
    ink('M42 25h6v14h-6z','#574048')+ink('M42 27h6v2h-6zm0 4h6v2h-6zm0 4h6v2h-6z','#b67a5f'));
}
const art:Record<string,string>={espasa:sword,daga:dagger,daga_llancadissa:throwKnife,arc:boneBow(false),arc_drawn:boneBow(true)};
export function starterHeldArt(id:string,drawn=false){return art[id+(drawn?'_drawn':'')]}
