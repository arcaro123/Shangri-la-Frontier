"""Same Chromium process, resolution, script and isolated contexts.
Record observations; do not automatically approve a non-parity prototype."""
import functools,json,threading,statistics,sys,psutil,time,math
from PIL import Image
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
out=Path("phaser-results");out.mkdir(exist_ok=True)
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
servers=[]
def serve(root):
    s=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(Path(root).resolve())))
    servers.append(s);threading.Thread(target=s.serve_forever,daemon=True).start()
    return f"http://127.0.0.1:{s.server_port}/"
native=serve("game/build/web");phaser=serve("phaser/dist")
result={"gate":"NOT_APPROVED","reasons":["Prototype AI, collision and dynamic rendering do not yet have semantic/visual parity","Process PSS and JS heap measured; dedicated GPU VRAM and physical input-to-photon latency not measured"],"runs":{}}
try:
    with sync_playwright() as pw:
        launch_args=["--autoplay-policy=no-user-gesture-required","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]
        for name,url,ready,tick,report in [
            ("pygame",native,"window.vortexNative && window.vortexNative.isReady","window.vortexNative.tick","window.vortexNative.result"),
            ("phaser",phaser+"?bench=1","window.vortexPreview && window.vortexPreview.ready","window.vortexPreview.tick","window.vortexPreview.report"),
            ("phaser_full_light",phaser+"?bench=1&light=full","window.vortexPreview && window.vortexPreview.ready","window.vortexPreview.tick","window.vortexPreview.report")]:
            before={p.pid for p in psutil.Process().children(recursive=True)}
            browser=pw.chromium.launch(headless=True,args=launch_args)
            def process_memory():
                # Linux PSS includes proportional shared pages and is more
                # meaningful than JS heap alone. Entire newly launched
                # Chromium process tree, not GPU VRAM or platform hardware.
                total=0;rss=0;count=0
                for p in psutil.Process().children(recursive=True):
                    if p.pid in before:continue
                    try:
                        mem=p.memory_full_info();total+=getattr(mem,"pss",0);rss+=mem.rss;count+=1
                    except (psutil.NoSuchProcess,psutil.AccessDenied):pass
                return dict(pssMiB=round(total/1048576,2),rssMiB=round(rss/1048576,2),processes=count)
            context=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1)
            page=context.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            cdp=context.new_cdp_session(page)
            if name=="pygame":
                page.add_init_script("""window.vortexNative={isReady:false,tick:0,result:null,ready(revision){this.revision=revision;this.isReady=true},progress(i){this.tick=i},finish(s){this.result=JSON.parse(s)}};""")
            page.goto(url,wait_until="domcontentloaded",timeout=60000)
            if name=="pygame":page.locator("body").click(position={"x":12,"y":12})
            try:
                page.wait_for_function(ready,timeout=180000)
                memory=[process_memory()]
                page.wait_for_function(f"()=>({tick})>=90",timeout=120000)
                # Do not capture while measuring frame timing. Exact-tick
                # images are collected in independent browser sessions below.
                for at in (300,540):
                    page.wait_for_function(f"()=>({tick})>={at}",timeout=120000)
                    memory.append(process_memory())
                page.wait_for_function(report,timeout=180000)
                r=page.evaluate(report);r["js_heap"]=cdp.send("Runtime.getHeapUsage");r["process_memory"]=memory;r["errors"]=errors
                r["canvas_pixels"]=page.locator("canvas").first.evaluate("(c)=>[c.width,c.height]")
                assert r["ticks"]==600,r
                result["runs"][name]=r
                print(name,json.dumps({k:v for k,v in r.items() if k!='trace'}),flush=True)
                assert not errors,errors
            except Exception:
                page.screenshot(path=str(out/(name+"-failure.png")))
                raise
            finally:
                context.close();browser.close()
        # Separate, frozen rendering sessions: no screenshot/readback stalls
        # are included in the benchmark. Normalize CSS display size to the
        # same intrinsic 960x540 canvas resolution before taking the image.
        result["captures"]=[]
        for at in (90,180):
            for name,url,ready in [
                ("pygame",native,"window.vortexNative && window.vortexNative.captured"),
                ("phaser",phaser+f"?bench=1&capture={at}","window.vortexPreview && window.vortexPreview.captured")]:
                browser=pw.chromium.launch(headless=True,args=launch_args)
                try:
                    page=browser.new_page(viewport={"width":960,"height":540},device_scale_factor=1)
                    if name=="pygame":
                        page.add_init_script(f"""window.vortexNative={{isReady:false,tick:0,captureTick:{at},captured:0,result:null,ready(revision){{this.revision=revision;this.isReady=true}},progress(i){{this.tick=i}},finish(s){{this.result=JSON.parse(s)}}}};""")
                    page.goto(url,wait_until="domcontentloaded",timeout=60000)
                    if name=="pygame":page.locator("body").click(position={"x":12,"y":12})
                    page.wait_for_function(f"()=>({ready})==={at}",timeout=180000)
                    canvas=page.locator("canvas").first
                    canvas.evaluate("(c)=>{c.style.width='960px';c.style.height='540px';c.style.maxWidth='none';c.style.maxHeight='none'}")
                    path=out/f"{name}-tick-{at}.png"
                    canvas.screenshot(path=str(path),animations="disabled")
                    with Image.open(path) as im:assert im.size==(960,540),im.size
                    result["captures"].append({"engine":name,"tick":at,"file":path.name})
                finally:browser.close()
    if any(r["contacts"]==0 for r in result["runs"].values()):result["reasons"].append("No contact in one of the runs")
    if any(r["liveTicks"]<540 for r in result["runs"].values()):result["reasons"].append("Insufficient live combat ticks (player defeated before 90% of the scenario)")
    if any(r["canvas_pixels"]!=[960,540] for r in result["runs"].values()):result["reasons"].append("Different render dimensions")
    # Each engine records the state after the same simulation tick. Compare
    # individual fields rather than treating an FPS advantage as combat parity.
    native_trace=result["runs"]["pygame"]["trace"]
    web_trace=result["runs"]["phaser"]["trace"]
    assert len(native_trace)==len(web_trace)==600
    first={}
    for n,w in zip(native_trace,web_trace):
        assert n["tick"]==w["tick"]
        assert len(n["enemyHp"])==len(w["enemyHp"])
        for field in ("x","y","hp","contacts","grossDamage","enemyHp"):
            nv,wv=n[field],w[field]
            delta=max((abs(a-b) for a,b in zip(nv,wv)),default=0) if isinstance(nv,list) else abs(nv-wv)
            tolerance=.5 if field in ("x","y") else .001
            if delta>tolerance and field not in first:
                first[field]={"tick":n["tick"],"pygame":nv,"phaser":wv,"delta":delta}
    result["firstDivergence"]=first
    # Display health is deliberately separate from authoritative combat state.
    visual_first=next(({"tick":n["tick"],"pygame":n["shownHp"],"phaser":w["shownHp"],"delta":abs(n["shownHp"]-w["shownHp"])} for n,w in zip(native_trace,web_trace) if abs(n["shownHp"]-w["shownHp"])>.001),None)
    result["firstShownHpDivergence"]=visual_first
    print("firstShownHpDivergence",json.dumps(visual_first),flush=True)
    # Exact authored cell selection is a distinct visual criterion. Report
    # every mismatch, including role vs. index vs. facing, without treating
    # the physics tolerance or a successful build as visual approval.
    mismatches=[]
    for n,w in zip(native_trace,web_trace):
        if n["bossPose"]!=w["bossPose"]:
            mismatches.append({"tick":n["tick"],"pygame":n["bossPose"],"phaser":w["bossPose"],"nativeClock":n.get("bossVisual"),"webClock":w.get("bossVisual")})
    result["bossPoseComparison"]={"matched":len(native_trace)-len(mismatches),"total":len(native_trace),"mismatches":mismatches}
    print("bossPoseComparison",json.dumps({"matched":len(native_trace)-len(mismatches),"total":len(native_trace),"first":mismatches[:3]}),flush=True)
    if mismatches:result["reasons"].append("Guardian authored pose differs; inspect bossPoseComparison")
    player_mismatches=[]
    for n,w in zip(native_trace,web_trace):
        if n["playerPose"]!=w["playerPose"]:
            player_mismatches.append({"tick":n["tick"],"pygame":n["playerPose"],"phaser":w["playerPose"],"nativeClock":n["playerVisual"],"webClock":w["playerVisual"]})
    result["playerPoseComparison"]={"matched":len(native_trace)-len(player_mismatches),"total":len(native_trace),"mismatches":player_mismatches}
    print("playerPoseComparison",json.dumps({"matched":len(native_trace)-len(player_mismatches),"total":len(native_trace),"first":player_mismatches[:3]}),flush=True)
    if player_mismatches:result["reasons"].append("Player authored pose differs; inspect playerPoseComparison")
    enemy_comparisons={}
    for n,w in zip(native_trace,web_trace):
        assert len(n["enemyPoses"])==len(w["enemyPoses"])
        for a,b in zip(n["enemyPoses"],w["enemyPoses"]):
            assert (a["actor"],a["kind"])==(b["actor"],b["kind"])
            key=str(a["actor"])+":"+a["kind"]
            entry=enemy_comparisons.setdefault(key,{"matched":0,"total":0,"mismatches":[],"nativeDrawn":0})
            entry["total"]+=1
            if a["pose"] is not None:entry["nativeDrawn"]+=1
            if a["pose"]==b["pose"]:entry["matched"]+=1
            else:entry["mismatches"].append({"tick":n["tick"],"pygame":a,"phaser":b})
    result["enemyPoseComparison"]=enemy_comparisons
    print("enemyPoseComparison",json.dumps({k:{"matched":v["matched"],"total":v["total"],"nativeDrawn":v["nativeDrawn"],"first":v["mismatches"][:2]} for k,v in enemy_comparisons.items()}),flush=True)
    if any(v["mismatches"] for v in enemy_comparisons.values()):result["reasons"].append("Enemy authored poses differ; inspect enemyPoseComparison")
    # Capture the nearby actor states to locate the source of the first missed contact.
    if first:
        t=min(event["tick"] for event in first.values())
        result["firstDamageContext"]={"pygame":native_trace[max(0,t-6):t+3],"phaser":web_trace[max(0,t-6):t+3]}
        print("firstDamageContext",json.dumps(result["firstDamageContext"]),flush=True)
    if first:result["reasons"].append("Tick-level state differences remain; inspect firstDivergence")
    print("firstDivergence",json.dumps(first),flush=True)
    # Software WebGL timings are not evidence of physical GPU performance.
    result["environment"]={"browser":"Chromium headless","graphics":"ANGLE SwiftShader (software)","resolution":[960,540],"audio":"muted","simulationHz":60}
    result["reasons"].append("Software-rendered CI cannot establish stable 60 FPS on physical hardware")
    # Rendering optimizations must not change any simulation state.
    full=result["runs"]["phaser_full_light"]
    optimized=result["runs"]["phaser"]
    assert full["trace"]==optimized["trace"],"Lighting mode altered simulation"
    result["lightingAB"]={k:{"full":full[k],"optimized":optimized[k]} for k in ("fps","p95","stalls50","lightRefreshes","lightComposeMs","discardedMs")}
    print("lightingAB",json.dumps(result["lightingAB"]),flush=True)
    # Explicitly no automatic go-ahead even if FPS is numerically higher.
finally:
    (out/"comparison.json").write_text(json.dumps(result,indent=2))
    for s in servers:s.shutdown()
