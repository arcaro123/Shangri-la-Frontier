/** Side-on combat sprites. Hilt at [14,32], independent of the menu icon.
 * The shield uses its boss/strap centre instead. Everything is pixel-aligned. */
const grip='<path fill="#221d28" d="M3 28h19v8H3l-2-2v-4z"/><path fill="#704a43" d="M4 29h15v6H4z"/><path fill="#a78465" d="M7 29h2v5H7zm6 0h2v5h-2z"/>';
const outline='#201d2b',shine='#fff1ce';
function metal(d:string,color:string){return `<path d="${d}" fill="${color}" stroke="${outline}" stroke-width="2" paint-order="stroke"/>`;}
function glint(d:string,color=shine){return `<path d="${d}" fill="${color}"/>`;}
// Each guardian has a different material and outline. Keep the 14,32
// pivot and use the same drawing for the dropped object, hand and portrait.
const relics:Record<string,(c:string)=>string>={
  dent_ogre:c=>grip+
    metal('M17 25h6v3h7l5-3 8-2 17 1-7 6-4 6-11 5H23v-5h-6z','#6b7b68')+
    glint('M22 30h8l6-3 8-2h13l-9 5-7 5-9 3H22z',c)+
    glint('M34 28l10-3h12l-9 3-10 5h-8z','#f8eaca')+
    glint('M21 31h9v2h5v2h6l-7 4h-8v2h-4z','#838274')+
    metal('M16 23h3v3h4v11h-4v5h-3l-2-4V27z','#a98151')+
    glint('M16 27h3v3h-3zm2 6h3v3h-3z','#e2b87a'),
  buf_fornal:c=>grip+
    metal('M17 29h23v-4h3v-4h4v-5h4v4h5v-2h4v8h2v12h-2v8h-4v-2h-5v4h-4v-5h-4v-4h-3v-4H17z','#56403b')+
    glint('M19 30h24v3H19zm29-9v5h-4v5h-3v-4h2v-4zm0 20h4v3h-4z','#a47a54')+
    metal('M50 24h7l3 5v7l-4 5h-6l-4-5v-7z','#7b3b34')+
    glint('M50 26h6l3 4v5l-3 3h-5l-3-3v-5z',c)+
    glint('M54 26v4h3v4h-2v3h-4v-4h-2v-2h3v-5z','#fff2ab')+
    glint('M57 18h2v4h-2zm1 22h2v3h-2zm-15-1h2v3h-2z','#cb9057'),
  fil_reina:c=>grip+
    metal('M17 28h8l5-4 3-5 7-5h10l6 4v6l-5 6-7 2-8 1-4 4v5l4 4h11l6-2 5-5v6l-6 7H36l-9-5-3-7 3-7h-5v3h-5z','#57734a')+
    glint('M22 29h5l5-6 8-7h9l5 3v4l-4 5-8 2-5 1-5 2 4-6h8l5-3v-3l-3-2h-6l-7 6-4 6h-7z',c)+
    glint('M36 17h3v2h-3zm10 0h3v2h-3zm-3 10h3v2h-3zm-13 9h3v3h-3zm5 9h2v2h-2zm7 2h3v2h-3zm9-2h3v2h-3z','#e9f1a4')+
    metal('M54 42l7-7v6l-2 5-5 3z','#d7ec80')+
    glint('M20 31h4v4h-4z','#e7ca7b'),
  agulla_gebre:c=>grip+
    metal('M17 27h7v-4h5v4h10l7-5h11l6 10-7 9H45l-6-4H29v5h-5v-5h-7z','#467289')+
    glint('M27 29h13l7-6h9l6 9-11 6-11-3H28z',c)+
    glint('M44 28l6-4h6l5 7-12-3-9 3H29v-2h11z','#e6fbff')+
    glint('M39 33h12l10-1-8 5-9-1z','#4ca3ba')+
    glint('M25 25h2v14h-2zm3 4h4v2h-4z','#ceeffa')+
    glint('M45 18h4v2h-4zm9 25h2v3h-2zm4-20h3v2h-3z','#a7eaff'),
  ressonador_quars:c=>grip+
    metal('M17 28h22v-6h3l3-7 7-5 6 6 4 9v15l-5 11h-9l-7-8v-7H17z','#674f73')+
    metal('M46 22l6-9 5 5 4 8-2 13-6 9-6-5-4-11z',c)+
    glint('M48 22l4-7 4 6-2 14-4 8-3-5-2-10z','#f7e3ff')+
    glint('M47 22h3v3h-3zm11-1l3 5-2 13-6 9 2-11z','#8962ad')+
    glint('M18 29h23v2H18zm19-3h4v12h-4zm6-9h3v4h-3zm-1 24h5v3h-5z','#b5916d')+
    glint('M33 27h3v9h-3zm3 2h3v2h-3z','#e8bf83'),
  tall_ombra:c=>grip+
    metal('M17 25h4v3h11l12-3 10-7 8-5-1 8-5 6-9 5-14 5H21v4h-4z','#41384f')+
    glint('M22 32h12l13-4 9-6 5-6-2 8-7 5-9 4-11 3H22z',c)+
    glint('M33 34l11-3 10-5 5-5-2 4-7 5-10 4-8 2z','#edbff7')+
    glint('M25 29h4v2h-4zm7 0l6-2v2l-5 2h-1zm8-3l5-2v2l-5 2z','#755282')+
    glint('M18 26h2v14h-2zm-4 5h3v3h-3z','#c8ae77'),
  corona_invertida:c=>metal('M7 16h6V8l7 7 6-4 6-5 5 5 7 4 7-7v8h6v13l-4 10-9 12-12 8-12-8-9-12-4-10z','#49383e')+
    metal('M11 21h5V13l5 7 6-4 5-6 5 6 6 4 5-7v8h5v8l-4 10-8 10-9 6-9-6-8-10-4-10z',c)+
    metal('M16 24h5l5-4 6-6 6 6 5 4h5v6l-4 9-6 7-6 4-6-4-6-7-4-9z','#865768')+
    metal('M32 21l8 12-8 10-8-10z','#4f384d')+
    glint('M32 24l5 8-5 6-5-6z','#ffedb5')+
    glint('M14 24h2v5h-2zm33 0h3v5h-3zM23 45h3v4h-3zm16 0h3v4h-3z','#fff0b7'),
  ballesta_carmesina:c=>grip+
    metal('M17 27h20l-5-8-10-7v-5l7 2 10 5 6 8 5 4h6l7 6-7 5h-6l-5 4-6 8-10 5-7 2v-5l10-7 5-8H17z','#563847')+
    glint('M25 10l10 4 7 7 4 6h-3l-7-10-11-5zm0 42l11-7 7-9h3l-6 9-13 7z',c)+
    glint('M19 26h23v2H19zm0 10h23v2H19zm20-6h18l3 2-3 2H39z','#aa755e')+
    glint('M26 30h26l6 1-5 2H26z','#f8d7ce')+
    glint('M20 26h3v13h-3zm10 2h3v8h-3zm20-1h3v4h-3z','#d3ac69'),
  dall_campana:c=>grip+
    metal('M17 28h27l4-4v-7l-4-6-6-3-12-1 4-5h16l10 5 6 11v12l-8 9-8 3H17z','#465d59')+
    glint('M27 6l4-3h15l9 5 6 10v12l-5 5 2-12-3-11-9-6z',c)+
    glint('M41 4h5l9 5 5 9v4l-4-11-8-5z','#e5f6de')+
    metal('M47 24h5v4l3 4v3H44v-3l3-4z','#9c744b')+
    glint('M48 26h2v6h-2zm-2 7h7v1h-7zm4 4h2v2h-2z','#e6bd77')+
    glint('M19 29h22v2H19zm7 3h3v4h-3zm15-5h3v10h-3z','#c49b71'),
};
export function relicPortrait(body:string,color:string,shield=false){
 const silhouette=shield?'translate(6 6) scale(.81)':'translate(30 34) rotate(-35) scale(.92) translate(-32 -32)';
 return weaponSVG('<path fill="#171c26" stroke="#101317" stroke-width="2" d="M12 2h40l10 10v40L52 62H12L2 52V12z"/>'+
   '<path fill="#26353b" stroke="'+color+'" stroke-opacity=".52" stroke-width="1" d="M13 5h38l8 8v38l-8 8H13l-8-8V13z"/>'+
   '<path fill="#7e6a51" d="M12 9h9v2h-9zm32 44h8v2h-8z"/>'+
   '<path fill="'+color+'" opacity=".22" d="M19 26h27v10H19zm5-5h18v20H24z"/><g transform="'+silhouette+'">'+body+'</g>');
}
export function heldRelicArt(id:string,color:string){
 const draw=relics[id];if(!draw)return;
 return weaponSVG(draw(color));
}
export function relicHUDArt(id:string,color:string){
 const draw=relics[id];if(!draw)return;
 return relicPortrait(draw(color),color,id==='corona_invertida');
}
export function weaponSVG(body:string){
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" shape-rendering="crispEdges">${body}</svg>`);
}
const stormBody=grip+
 metal('M16 26h7v3h12l6-6h4v-5h7v4h4v4h5l2 5-2 5h-5v5h-4v4h-7v-5h-4l-6-5H23v3h-7z','#514a8c')+
 metal('M27 30h12l7-7h5l5 5h6v7h-6l-5 6h-5l-7-7H27z','#358fce')+
 glint('M41 30l6-6h4l4 5h6v3h-9l-3-3-4 4H36v-2h5z','#c1efff')+
 glint('M56 32h6v2h-6zm-12 3h4v4h-4z','#63ddf1')+
 glint('M17 27h3v11h-3zm7 3h3v4h-3z','#e1b273')+
 glint('M50 16h2v3h-2zm8 7h3v2h-3zm-4 17h3v3h-3z','#b89cfa');
export const heldStormArt=weaponSVG(stormBody);
export const stormPortraitArt=relicPortrait(stormBody,'#8bd9ff');
