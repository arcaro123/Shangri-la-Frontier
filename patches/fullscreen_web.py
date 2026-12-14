"""Adapt the generated Pygbag page to the available viewport."""
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text(encoding="utf-8")
patch="""<style id="shangri-viewport">
html,body{margin:0!important;padding:0!important;width:100%;height:100%;overflow:hidden!important;background:#000!important;}
canvas#canvas,canvas.emscripten{position:fixed!important;inset:0!important;transform:none!important;width:min(100vw,177.7777778vh)!important;height:min(100vh,56.25vw)!important;max-width:none!important;max-height:none!important;margin:auto!important;padding:0!important;border:0!important;object-fit:contain;display:block;pointer-events:auto!important;touch-action:none;cursor:default!important;}
@supports(height:100dvh){canvas#canvas,canvas.emscripten{width:min(100vw,177.7777778dvh)!important;height:min(100dvh,56.25vw)!important;}}
</style>
<script id="shangri-auto-fullscreen">
(function(){
  // Browsers require a trusted user gesture for native fullscreen.
  // The normal first click/tap/key used to play also requests it.
  var attempted=false;
  function enter(e){
    if(attempted||!e.isTrusted)return;
    if(e.type==="keydown"&&(e.key==="Escape"||e.key==="F11"||e.altKey||e.ctrlKey||e.metaKey))return;
    if(e.target&&e.target.closest&&e.target.closest("a, input, textarea, select"))return;
    attempted=true;
    document.removeEventListener("click",enter,true);
    document.removeEventListener("keydown",enter,true);
    if(document.fullscreenElement)return;
    var el=document.documentElement;
    var request=el.requestFullscreen||el.webkitRequestFullscreen;
    if(request){try{var promise=request.call(el);if(promise&&promise.catch)promise.catch(function(){});}catch(_){}}
  }
  document.addEventListener("click",enter,true);
  document.addEventListener("keydown",enter,true);
})();
</script>"""
if 'id="shangri-viewport"' not in s:
    assert "</head>" in s, "Pygbag HTML head not found"
    s=s.replace("</head>",patch+"\n</head>",1)
p.write_text(s,encoding="utf-8")
print("Responsive viewport and first-gesture fullscreen enabled.")

# The web bootstrap draws its own green splash on the canvas before Python runs.
# Cover it with the original menu art; remove only on a real Python frame.
import shutil
source=p.parent.parent.parent/"assets"/"title_art.png"
assert source.is_file(), f"Original menu art not found: {source}"
shutil.copyfile(source,p.parent/"loading-menu.png")
loader=r"""<link rel="preload" as="image" href="loading-menu.png">
<style id="dc-loading-style">
#dc-loading{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;pointer-events:none;overflow:hidden;background:#15101f url('loading-menu.png') center/cover no-repeat;color:#f8dfb2;font-family:Georgia,serif;text-align:center;isolation:isolate;transition:opacity .28s ease;}
#dc-loading::before{content:'';position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse at 50% 43%,rgba(17,11,26,.42),rgba(17,11,26,.05) 72%),linear-gradient(0deg,#0b0715b8,transparent 55%);}
#dc-loading .dc-panel{width:min(72vw,850px);padding:3vh 0 0;filter:drop-shadow(0 3px 4px #09060d);}
#dc-loading .dc-emblem{font-size:clamp(20px,4.2vw,66px);color:#e4b46c;line-height:1;letter-spacing:.3em;}
#dc-loading h1{font-size:clamp(26px,5.6vw,88px);letter-spacing:-.035em;line-height:1;margin:.05em 0 .30em;font-weight:900;color:#f3dbb3;text-shadow:0 3px #8e6147,0 6px #35232c,0 0 24px #100a16;}
#dc-loading h1 span{color:#e64842;text-shadow:0 3px #8c282e,0 6px #3a1724,0 0 24px #100a16;}
#dc-loading .dc-label{font-size:clamp(16px,2.1vw,30px);margin:0 0 .8em;letter-spacing:.04em}
#dc-loading .dc-track{position:relative;width:min(100%,650px);height:clamp(12px,2.4vh,24px);margin:auto;border:3px solid #c29561;outline:2px solid #35202a;background:#180e18;box-shadow:0 0 0 5px #34212b,inset 0 2px 6px black,0 0 18px #120a15;overflow:hidden;}
#dc-loading .dc-fill{height:100%;width:0;background:linear-gradient(90deg,#7f192d,#e84937,#ffe3a1);transition:width .5s ease;box-shadow:0 0 14px #f4a052;}
#dc-loading .dc-track[data-busy]::after{content:'';position:absolute;inset:0;background:linear-gradient(100deg,transparent 25%,#efb16b50 50%,transparent 75%);animation:dc-shimmer 2s linear infinite;}
#dc-loading .dc-hint{margin:1.6em 0 0;font:clamp(12px,1.3vw,18px) system-ui,sans-serif;color:#f4dfbf;min-height:1.5em}
@keyframes dc-shimmer{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
@media(prefers-reduced-motion:reduce){#dc-loading,#dc-loading .dc-fill{transition:none}#dc-loading .dc-track::after{animation:none!important}}
</style>
<script id="dc-loading-bridge">
(function(){
  var pct=0,label='Preparant el món...',done=false,el=null;
  function refresh(){
    if(!el)return;
    el.querySelector('.dc-fill').style.width=pct+'%';
    el.querySelector('.dc-label').textContent=label;
    var track=el.querySelector('.dc-track');
    track.setAttribute('aria-valuenow',String(pct));
    if(done){track.removeAttribute('data-busy');el.querySelector('.dc-hint').textContent='';el.style.opacity='0';setTimeout(function(){el.remove()},320);}
  }
  window.dcLoading={
    stage:function(n,msg){if(done)return;pct=Math.max(pct,Math.min(99,Number(n)||0));label=String(msg);refresh();},
    ready:function(){if(done)return;done=true;pct=100;label='Preparat';refresh();}
  };
  function mount(){
    if(el||done||!document.body)return;
    el=document.createElement('div');el.id='dc-loading';el.setAttribute('role','status');
    el.innerHTML='<div class="dc-panel"><div class="dc-emblem" aria-hidden="true">◆</div><h1><span>VORTEX</span></h1><p class="dc-label"></p><div class="dc-track" data-busy role="progressbar" aria-label="Carregant el joc" aria-valuemin="0" aria-valuemax="100"><div class="dc-fill"></div></div><p class="dc-hint">Carregant el joc…</p></div>';
    document.body.appendChild(el);refresh();
    setTimeout(function(){if(!done&&el)el.querySelector('.dc-hint').textContent='Si el navegador ho demana, fes clic per iniciar.';},12000);
    setTimeout(function(){if(!done&&el)el.querySelector('.dc-hint').textContent='La càrrega està tardant. Si no avança, recarrega la pàgina.';},75000);
  }
  if(document.body)mount();else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
</script>"""
s=p.read_text(encoding="utf-8")
if 'id="dc-loading-style"' not in s:
    assert "</head>" in s
    p.write_text(s.replace("</head>",loader+"\n</head>",1),encoding="utf-8")
print("VORTEX: original menu art and browser bootstrap overlay installed.")

# Branding of the generated browser tab, preserving all internal loader IDs.
import re
s=p.read_text(encoding="utf-8")
s,n=re.subn(r"<title[^>]*>.*?</title>", "<title>VORTEX</title>",s,count=1,flags=re.I|re.S)
if not n:s=s.replace("</head>","<title>VORTEX</title></head>",1)
p.write_text(s,encoding="utf-8")
