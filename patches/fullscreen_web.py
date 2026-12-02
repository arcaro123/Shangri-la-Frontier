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
