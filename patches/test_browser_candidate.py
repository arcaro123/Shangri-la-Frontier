"""Browser smoke test of the actual unpublished Pygbag package.
This does not pretend to be a full playthrough or device benchmark.
"""
from pathlib import Path
import json,time,threading,functools,statistics
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root=Path("game/build/web").resolve()
out=Path("browser-preview");out.mkdir(exist_ok=True)
# Match the ordinary GitHub Pages hosting environment. Requiring CORP
# here prevents Pygbag's external runtime scripts from loading, even
# though the same resources are allowed on the real deployment.
class Handler(SimpleHTTPRequestHandler):
    pass
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
url="http://127.0.0.1:%d/"%server.server_port
report={"url":"local ephemeral runner","errors":[],"failed_requests":[],"http_errors":[],"boot_completed":False}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--autoplay-policy=no-user-gesture-required"])
        context=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1)
        page=context.new_page()
        page.on("pageerror",lambda e:report["errors"].append(str(e)))
        page.on("response",lambda r:report["http_errors"].append({"url":r.url,"status":r.status}) if r.status>=400 else None)
        page.on("requestfailed",lambda req:report["failed_requests"].append({"url":req.url,"failure":req.failure}))
        start=time.perf_counter()
        page.goto(url,wait_until="domcontentloaded",timeout=60000)
        # Some pygbag bootstraps require a user gesture.
        page.locator("body").click(position={"x":640,"y":400},timeout=10000)
        try:
            page.wait_for_function("""() => {
            const c=document.querySelector('canvas#canvas,canvas.emscripten');
            return c && c.width>0 && c.height>0 && !document.getElementById('dc-loading')
                && typeof window.dcLoading==='object';
        }""",timeout=180000)
        except Exception as exc:
            report["startup_error"]=str(exc)
            page.screenshot(path=str(out/"startup-blocked.png"))
            raise
        report["startup_seconds"]=round(time.perf_counter()-start,3)
        canvas=page.locator("canvas#canvas,canvas.emscripten").first
        canvas.screenshot(path=str(out/"desktop-menu.png"))
        # The Pygbag canvas must remain within the viewport, with correct ratio.
        cdp=context.new_cdp_session(page)
        def geometry(w,h):
            # The first click may activate the game's fullscreen mode.
            # Restore the window before resizing; verify the actual canvas,
            # rather than ignoring the mobile layout check.
            page.evaluate("async () => { if(document.fullscreenElement) await document.exitFullscreen(); }")
            win=cdp.send("Browser.getWindowForTarget")["windowId"]
            cdp.send("Browser.setWindowBounds",{"windowId":win,"bounds":{"windowState":"normal"}})
            page.wait_for_timeout(150)
            page.set_viewport_size({"width":w,"height":h})
            page.wait_for_timeout(500)
            box=canvas.bounding_box()
            assert box and box["width"]>0 and box["height"]>0
            assert box["x"]>=-2 and box["y"]>=-2
            assert box["x"]+box["width"]<=w+2 and box["y"]+box["height"]<=h+2
            assert abs(box["width"]/box["height"]-16/9)<.04,box
            return box
        report["desktop_geometry"]=geometry(1280,800)
        report["mobile_geometry"]=geometry(390,844)
        page.screenshot(path=str(out/"mobile-layout.png"))
        report["landscape_geometry"]=geometry(844,390)
        page.screenshot(path=str(out/"landscape-layout.png"))
        geometry(1280,800)
        # Actual browser paint scheduling, not falsely labelled as game FPS.
        report["raf_ms"]=page.evaluate("""() => new Promise(resolve => {
            let samples=[], last=performance.now();
            function f(now){samples.push(now-last);last=now;
              if(samples.length>=90)resolve(samples.slice(1));else requestAnimationFrame(f)}
            requestAnimationFrame(f)
        })""")
        report["raf_median_ms"]=round(statistics.median(report.pop("raf_ms")),3)
        # Real Python game-step telemetry, not requestAnimationFrame FPS.
        page.wait_for_function("() => window.vortexTelemetry && window.vortexTelemetry.latest !== null",timeout=30000)
        samples=[]
        for _ in range(6):
            page.wait_for_timeout(1050)
            sample=page.evaluate("window.vortexTelemetry.latest")
            assert 0<sample["fps"]<=65 and sample["cpu"]>=0 and sample["p95"]>=0
            samples.append(sample)
        report["engine_menu_samples"]=samples
        report["engine_menu_median_fps"]=round(statistics.median(s["fps"] for s in samples),2)
        report["engine_menu_median_cpu_ms"]=round(statistics.median(s["cpu"] for s in samples),2)
        report["audio_cache"]=page.evaluate("window.shangriAudio.cacheStats()")
        # No device-specific FPS threshold: runners differ. Persist real values
        # and fail on missing telemetry or runtime errors, not hardware speed.
        assert page.evaluate("typeof window.shangriAudio === 'object'"),"Native audio bridge unavailable"
        # Verify the keyboard can reach the game; menu transitions must alter pixels.
        page.keyboard.press("ArrowDown");page.wait_for_timeout(200)
        canvas.screenshot(path=str(out/"desktop-after-input.png"))
        assert (out/"desktop-menu.png").read_bytes()!=(out/"desktop-after-input.png").read_bytes(),"No visible frame change"
        # Errors are recorded rather than hidden; loader must actually reach ready.
        assert not report["errors"],report["errors"]
        report["boot_completed"]=True
        context.close();browser.close()
finally:
    server.shutdown()
    (out/"browser-report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False))
print("Actual Chromium Pygbag startup, responsive canvas, audio bridge and frame scheduling:",report)
