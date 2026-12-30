// The public game only opens an owner-authenticated site. It does not contain
// the password check, game-lab code, session state or private assets.
const destination='https://vortex-laboratori-arnau.umberbow256.chatgpt.site/';
const available=()=>location.protocol==='https:'||
  location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);

if(available()){
  window.addEventListener('keydown',event=>{
    if(event.repeat||event.isComposing||event.altKey||event.metaKey||event.ctrlKey)return;
    if(event.key!=='*'&&event.code!=='NumpadMultiply')return;
    if(event.target instanceof HTMLElement&&
      (event.target.isContentEditable||event.target.closest('input, textarea, select, [role="textbox"]')))return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.open(destination,'_blank','noopener,noreferrer');
  },true);
}
