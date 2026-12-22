// The public game only opens an owner-authenticated site. It does not contain
// the password check, game-lab code, session state or private assets.
const destination='https://vortex-laboratori-arnau.umberbow256.chatgpt.site/';
const available=()=>location.protocol==='https:'||
  location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname);

export function privateLabEntry(kind:'title'|'pause'){
  if(!available())return;
  const entry=document.createElement('div');
  entry.className='vx-private-lab vx-private-lab--'+kind;
  const link=document.createElement('a');
  link.href=destination;link.target='_blank';link.rel='noopener noreferrer';
  link.textContent='Laboratori privat';
  const hint=document.createElement('p');
  hint.id='vx-lab-hint-'+kind;
  hint.textContent='Compte de ChatGPT · Pestanya nova · Drecera *';
  link.setAttribute('aria-describedby',hint.id);
  const css=document.createElement('style');
  css.textContent=`
    .vx-private-lab{box-sizing:border-box;padding:.55rem .75rem;border:1px solid #aa8b52;border-radius:4px;background:#131d2cee;color:#e5d7b8}
    .vx-private-lab a{display:inline-block;color:#ffe4a8;font:700 1rem/1.35 system-ui;text-decoration:underline;text-underline-offset:.2em}
    .vx-private-lab a:focus-visible{outline:2px solid #fff4d7;outline-offset:3px}
    .vx-private-lab p{margin:.25rem 0 0;color:#e5d7b8;font:.75rem/1.35 system-ui}
    .vx-private-lab--title{position:absolute;right:2%;bottom:2.6%;max-width:31%;padding:1cqh 1.6cqh}
    .vx-private-lab--title a{font-size:clamp(.65rem,2.7cqh,1.1rem)}
    .vx-private-lab--title p{font-size:clamp(.52rem,1.95cqh,.77rem)}
    .vx-private-lab--pause{margin-top:.8rem}
  `;
  entry.append(css,link,hint);
  return entry;
}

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
