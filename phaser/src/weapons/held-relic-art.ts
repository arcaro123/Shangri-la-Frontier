/** Side-on combat sprites. Hilt at [14,32], independent of the menu icon.
 * The shield uses its boss/strap centre instead. Everything is pixel-aligned. */
const grip='<path fill="#221d28" d="M3 28h19v8H3l-2-2v-4z"/><path fill="#704a43" d="M4 29h15v6H4z"/><path fill="#a78465" d="M7 29h2v5H7zm6 0h2v5h-2z"/>';
const outline='#201d2b',shine='#fff1ce';
function metal(d:string,color:string){return `<path d="${d}" fill="${color}" stroke="${outline}" stroke-width="2" paint-order="stroke"/>`;}
function glint(d:string,color=shine){return `<path d="${d}" fill="${color}"/>`;}
const relics:Record<string,(c:string)=>string>={
  dent_ogre:c=>grip+metal('M17 25h5v2h9l5-3h10l10 4-6 2-4 5-11 4H22v3h-5z',c)+
    glint('M23 28h9l7-3h11l-7 3-7 3H23z','#eef1cd')+
    glint('M23 34h15l-5 3H23z','#6c8c83')+glint('M16 23h3v19h-3z','#a88653'),
  buf_fornal:c=>grip+metal('M17 29h29v-7h4v-4h5v4h5v4h3v11h-4v5h-8v-4h-5v-3H17z','#674538')+
    glint('M19 30h25v2H19zm29-4h10v3H48zm2 10h10v2H50z','#9c744b')+
    metal('M51 25h5l4 4v5l-4 4h-5l-4-4v-5z',c)+glint('M54 26h3v5h-3zm-4 5h4v5h-4z'),
  fil_reina:c=>grip+metal('M18 28h10l9-10h13l6 4v9l-7 6H34l-4 3v6l6 5h10l7-4h5l-6 7H36l-9-5-3-7 3-8-4 2h-5z',c)+
    glint('M28 30l9-10h12l4 3v6l-5 5H34v-2h13l4-4v-3l-3-2h-9l-7 8z','#edf9c0')+
    glint('M34 38h9v2h-8l-3 4v4l-3-3v-4z','#769d49'),
  agulla_gebre:c=>grip+metal('M17 28h8v-4h3v4h9l12-3 13 7-14 5-11-3h-9v5h-3v-4h-8z',c)+
    glint('M29 29h9l10-3 9 5-9-2-10 2h-9z','#ddf8ff')+
    glint('M43 32h17l-12 4-9-3zm-18 2h2v4h-2z','#4b83a6'),
  ressonador_quars:c=>grip+metal('M17 29h26v-5l6-9h9l4 9v17l-6 7h-8l-5-8v-4H17z','#655077')+
    metal('M43 25l7-12h6l6 10-1 16-7 6-8-5z',c)+
    glint('M49 19l4-5 4 8-2 12-4 9-4-7z','#efe0ff')+
    glint('M57 25l4-2v15l-7 7-1-3z','#865da9')+
    glint('M20 30h21v2H20z','#a688a4'),
  tall_ombra:c=>grip+metal('M17 26h5v3h13l12-2 15-6-4 7-11 7-11 2H22v3h-5z','#704980')+
    glint('M23 30h14l10-2 13-6-8 7-14 4H23z',c)+
    glint('M40 31l9-2 8-4-5 4-11 4z','#f8cfff')+glint('M18 27h3v12h-3z','#c8ae77'),
  corona_invertida:c=>metal('M11 18l7-7 8 3 6-7 6 7 8-3 7 7-2 20-7 11-12 8-12-8-7-11z','#78614a')+
    metal('M15 20l5-6 7 5 5-6 5 6 7-5 5 6-2 17-6 10-9 6-9-6-6-10z',c)+
    metal('M32 20l10 12-10 11-10-11z','#9a6071')+
    glint('M32 23l7 9-7 3-6-3z','#fff2c4')+
    glint('M17 21h2v11h-2zm28 0h2v11h-2z','#eee9c7'),
  ballesta_carmesina:c=>grip+metal('M17 27h23l-5-9-7-5v-5l13 7 8 11h7l5 6-5 5h-7l-8 11-13 7v-5l7-5 5-9H17z','#573543')+
    glint('M29 10l10 5 8 12h-3l-7-11zm0 42l8-6 7-10h3l-8 11z',c)+
    glint('M27 29h27l4 2-4 3H27z','#f0c7ca')+glint('M20 27h4v11h-4z','#a98c69'),
  dall_campana:c=>grip+metal('M17 28h25l4-2V15l-5-7-14-4 4-3h14l10 4 6 12v13l-9 9-11 1H17z','#5f5d60')+
    glint('M27 4l5-2h13l10 4 5 11v12l-5 6 1-13-3-11-9-6-12-2z',c)+
    glint('M43 28h10v4H43zm3-14h7v3h-7z','#bcab70')+
    glint('M19 29h24v2H19z','#c19974'),
};
export function heldRelicArt(id:string,color:string){
 const draw=relics[id];if(!draw)return;
 return weaponSVG(draw(color));
}
export function weaponSVG(body:string){
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" shape-rendering="crispEdges">${body}</svg>`);
}
export const heldStormArt=weaponSVG(grip+metal('M16 27h7v2h15l8-11 14 9 3 5-3 5-14 9-8-11H23v3h-7z','#6256a8')+
 metal('M34 30h8l6-9 12 9 2 2-2 2-12 9-6-9h-8z','#64baff')+
 glint('M41 30l7-7 10 7-10-2-4 4h-10z','#d2f9ff')+
 glint('M17 27h3v11h-3zm8 4h7v2h-7z','#e2a76e'));
