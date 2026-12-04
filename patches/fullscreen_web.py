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

# Use actual game textures and the authored goblin frame, not a painted mockup.
from PIL import Image, ImageOps, ImageEnhance
import re
assets=p.parent.parent.parent/"assets"
out=p.parent
size=(960,540)
depth=assets/"biome_depth"
layers=[depth/f"cripta_{name}.png" for name in ("far","mid","near")]
if all(path.is_file() for path in layers):
    scene=ImageOps.fit(Image.open(layers[0]).convert("RGBA"),size,Image.Resampling.NEAREST)
    for path in layers[1:]:
        scene.alpha_composite(ImageOps.fit(Image.open(path).convert("RGBA"),size,Image.Resampling.NEAREST))
    scene=ImageEnhance.Brightness(scene.convert("RGB")).enhance(.76)
else:
    scene=ImageEnhance.Brightness(ImageOps.fit(Image.open(assets/"title_art.png").convert("RGB"),size)).enhance(.55)
# Indexed, lightweight image, shipped outside the large game archive.
scene.quantize(colors=128).save(out/"loading-menu.png",optimize=True)
atlas=assets/"pixel"/"player_atac_llanca.png"
assert atlas.is_file(), "Missing original goblin animation atlas"
hero=Image.open(atlas).convert("RGBA").crop((0,0,128,128))
bbox=hero.getbbox()
assert bbox and bbox[2]-bbox[0]>12 and bbox[3]-bbox[1]>20
hero.crop(bbox).save(out/"loading-goblin.png",optimize=True)

loader=r"""<link rel="preload" as="image" href="loading-menu.png">
<style id="dc-loading-style">
html,body{background:#12151d!important}
#dc-loading{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;overflow:hidden;background:#151b24 url('loading-menu.png') center/cover no-repeat;color:#dfd3b6;font-family:Georgia,serif;text-align:center;isolation:isolate;transition:opacity .24s linear;pointer-events:none}
#dc-loading::before{content:'';position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse at 50% 40%,#11152026 0,#080c14aa 75%),linear-gradient(0deg,#080c14e0,transparent 58%)}
#dc-loading .dc-panel{position:relative;width:min(78vw,540px);margin-top:4vh;padding:0 20px 24px;box-sizing:border-box}
#dc-loading .dc-hero{height:clamp(74px,18vh,148px);width:auto;image-rendering:pixelated;display:block;margin:0 auto 0;filter:drop-shadow(3px 4px 0 #11141b)}
#dc-loading .dc-platform{height:9px;width:144px;margin:0 auto 24px;border-top:3px solid #6c796d;border-bottom:3px solid #313d40;background:repeating-linear-gradient(90deg,#3b4747 0 23px,#303839 23px 25px);box-shadow:0 3px 0 #141923}
#dc-loading .dc-eyebrow{font:bold clamp(10px,1.3vw,12px) system-ui,sans-serif;color:#b1a486;letter-spacing:.23em;text-transform:uppercase;margin:0 0 9px}
#dc-loading h1{font-size:clamp(21px,4.2vw,40px);font-weight:normal;line-height:1.15;letter-spacing:-.02em;color:#ede0c1;margin:0 0 22px;text-shadow:0 2px #151722}
#dc-loading .dc-track{height:12px;width:100%;margin:auto;border:2px solid #89775b;outline:2px solid #24292c;background:#10151d;box-shadow:inset 0 2px 0 #090e13;overflow:hidden;position:relative;box-sizing:border-box}
#dc-loading .dc-fill{width:0;height:100%;background:repeating-linear-gradient(90deg,#8e6eab 0 12px,#b194c8 12px 14px);border-top:2px solid #d5c1e6;box-sizing:border-box;transition:width .22s ease}
#dc-loading .dc-track[data-busy] .dc-fill{width:24%;animation:dc-travel 1.65s ease-in-out infinite alternate}
#dc-loading .dc-label{font:13px system-ui,sans-serif;color:#c0b49d;margin:13px 0 0;min-height:1.3em}
#dc-loading .dc-tip{font:clamp(12px,1.35vw,15px)/1.5 system-ui,sans-serif;color:#c5baa4;max-width:440px;margin:25px auto 0;min-height:2em}
#dc-loading .dc-tip::before{content:'CONSELL  ·  ';font-size:.76em;letter-spacing:.1em;color:#b6986c;font-weight:bold}
#dc-loading .dc-help{font:12px/1.5 system-ui,sans-serif;color:#d0c7b9;margin:10px 0 0;min-height:1em}
#dc-loading[data-ready]{opacity:0}
@keyframes dc-travel{from{transform:translateX(-20%)}to{transform:translateX(335%)}}
@media(max-height:360px){#dc-loading .dc-panel{margin:0;padding:0 12px 6px}#dc-loading .dc-hero{height:65px}#dc-loading .dc-platform{margin-bottom:8px}#dc-loading h1{margin-bottom:12px}#dc-loading .dc-tip{margin-top:12px}}
@media(prefers-reduced-motion:reduce){#dc-loading,#dc-loading .dc-fill{transition:none}#dc-loading .dc-track[data-busy] .dc-fill{animation:none;width:24%}}
</style>
<script id="dc-loading-bridge">
(function(){
  var pct=0,label='Carregant el motor i els recursos...',done=false,el=null;
  var tips=[
    'Les relíquies i els pergamins poden transformar una expedició.',
    'Explora les sales opcionals: poden amagar recursos i recompenses.',
    'Observa els avisos dels bosses abans d'atacar.',
    'Cada bioma té els seus propis perills i reserves ocultes.',
    'L’esfera de foc necessita temps per carregar-se.'
  ];
  // Escape apostrophes in tip strings in the Python template before publishing.
  var tipIndex=0;
  function refresh(){
    if(!el)return;
    var track=el.querySelector('.dc-track'),fill=el.querySelector('.dc-fill');
    el.querySelector('.dc-label').textContent=label;
    if(pct>0){track.removeAttribute('data-busy');track.setAttribute('aria-valuenow',String(pct));fill.style.width=pct+'%';}
    if(done){el.setAttribute('data-ready','');setTimeout(function(){if(el)el.remove();el=null;},260);}
  }
  window.dcLoading={
    stage:function(n,msg){if(done)return;pct=Math.max(pct,Math.min(99,Number(n)||0));label=String(msg);refresh();},
    ready:function(){if(done)return;done=true;pct=100;label='Expedició preparada';refresh();},
    mount:function(){
      if(el||done)return;
      el=document.getElementById('dc-loading');if(!el)return;
      tipIndex=Math.floor(Math.random()*tips.length);
      el.querySelector('.dc-tip').textContent=tips[tipIndex];refresh();
      var rotate=setInterval(function(){
        if(done||!el){clearInterval(rotate);return;}
        tipIndex=(tipIndex+1)%tips.length;el.querySelector('.dc-tip').textContent=tips[tipIndex];
      },6500);
      setTimeout(function(){if(!done&&el)el.querySelector('.dc-help').textContent='Si el navegador ho demana, fes clic per iniciar.';},12000);
      setTimeout(function(){if(!done&&el)el.querySelector('.dc-help').textContent='La càrrega està tardant. Si no avança, recarrega la pàgina.';},75000);
    }
  };
})();
</script>"""
# Native loader draws on canvas while the page is starting. Mount the overlay
# immediately after the body tag, not after the remote bootstrap finishes.
markup="""<div id="dc-loading" role="status" aria-label="Carregant Shangri-La Frontier">
  <div class="dc-panel">
    <img class="dc-hero" src="loading-goblin.png" alt="">
    <div class="dc-platform" aria-hidden="true"></div>
    <p class="dc-eyebrow">Shangri-La Frontier</p>
    <h1>Preparant l’expedició…</h1>
    <div class="dc-track" data-busy role="progressbar" aria-label="Preparació del joc" aria-valuemin="0" aria-valuemax="100"><div class="dc-fill"></div></div>
    <p class="dc-label">Carregant el motor i els recursos...</p>
    <p class="dc-tip">Les relíquies i els pergamins poden transformar una expedició.</p>
    <p class="dc-help"></p>
  </div>
</div><script>window.dcLoading.mount();</script>"""
# Keep the loader self-contained and ensure JS strings remain valid.
loader=loader.replace("abans d'atacar.", "abans d\\'atacar.")
s=p.read_text(encoding="utf-8")
if 'id="dc-loading-style"' not in s:
    assert "</head>" in s
    s=s.replace("</head>",loader+"\n</head>",1)
    body=re.search(r"<body\b[^>]*>",s,re.IGNORECASE)
    assert body,"Pygbag body missing"
    s=s[:body.end()]+markup+s[body.end():]
    p.write_text(s,encoding="utf-8")
print("Installed compact pixel-art loading screen with real game assets and engine-stage bridge.")
