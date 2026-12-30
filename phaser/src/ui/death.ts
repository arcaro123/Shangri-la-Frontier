/** A single explicit step between a failed run and the sanctuary. */
export function deathScreen(returnToSanctuary:()=>void,label='Torna al santuari'){
  const dialog=document.createElement('dialog');
  dialog.className='vx-death';
  dialog.setAttribute('aria-labelledby','vx-death-title');
  dialog.innerHTML=`
    <style>
      .vx-death{color:#f2dfbe;width:min(470px,calc(100vw - 48px));box-sizing:border-box;
        padding:38px 28px;text-align:center;background:radial-gradient(ellipse at top,#37202e,#161824 70%);
        border:1px solid #aa7768;box-shadow:0 12px 110px #000b;border-radius:12px}
      .vx-death::backdrop{background:#0b0a14d9}
      .vx-death .ember{color:#e39878;font:1.75rem Georgia}
      .vx-death h2{font:600 clamp(2.2rem,7vw,3.8rem) Georgia;margin:7px 0 24px}
      .vx-death button{background:#eee0bb;border:1px solid #fff3cc;color:#211b23;border-radius:6px;
        min-height:48px;padding:0 20px;font:bold 1rem system-ui;cursor:pointer}
      .vx-death button:focus-visible{outline:2px solid #ffe4a3;outline-offset:5px}
    </style>
    <div class="ember" aria-hidden="true">✦</div><h2 id="vx-death-title">Has caigut</h2>
    <button type="button" autofocus>Torna al santuari</button>`;
  const button=dialog.querySelector('button')!;button.textContent=label;
  dialog.oncancel=ev=>ev.preventDefault();
  dialog.onkeydown=ev=>ev.stopPropagation();
  button.onclick=()=>{
    if(button.disabled)return;
    button.disabled=true;
    dialog.close();dialog.remove();returnToSanctuary();
  };
  document.body.append(dialog);dialog.showModal();
}
