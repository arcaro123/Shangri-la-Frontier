"""Check the real production browser UI, the lazy assets and the paused clock."""
import functools
import threading
from http.server import ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright
from check_audio import Handler


def check(url):
    errors, requests = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, args=[
            "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 960, "height": 540})
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.on("request", lambda r: requests.append(r.url) if "/motion" in r.url else None)
        page.goto(url)
        page.wait_for_function("window.vortexPreview?.ready", timeout=60000)
        assert not requests, requests
        page.keyboard.press("n")
        book = page.locator("dialog.vx-book")
        book.wait_for()
        tick = page.evaluate("vortexPreview.tick")

        def ready():
            page.wait_for_function("""document.querySelector('.vx-book .play:enabled')
                && !document.querySelector('.vx-book .loading').textContent""", timeout=10000)
            assert page.evaluate("vortexPreview.tick") == tick

        ready()
        assert len(requests) < 10, requests
        assert book.locator(".roster button").count() == 8
        page.get_by_label("Aspecte", exact=True).select_option("Fase 3")
        page.get_by_label("Moviment", exact=True).select_option("phase")
        ready()
        assert any(p.endswith("/dragon_3_phase.png") for p in requests)
        book.locator(".mirror").click()
        book.locator(".play").click()
        still = book.locator(".playback input").input_value()
        page.wait_for_timeout(150)
        assert book.locator(".playback input").input_value() == still
        book.locator("nav button").first.click()
        assert book.locator(".roster button").count() == 10
        book.locator('[data-id="Mage"]').click()
        page.get_by_label("Aspecte", exact=True).select_option(index=1)
        page.get_by_label("Moviment", exact=True).select_option("rare")
        ready()
        assert any(p.endswith("/rare_mage_attack.png") for p in requests)
        assert book.locator("canvas").evaluate("""c=>c.getContext('2d').getImageData(
            0,0,c.width,c.height).data.some((x,i)=>i%4===3 && x>0)""")
        page.keyboard.press("Escape")
        book.wait_for(state="detached")
        page.wait_for_function("t=>vortexPreview.tick>t", arg=tick)
        page.keyboard.press("n")
        book.wait_for()
        page.get_by_label("Mida", exact=True).select_option("gran")
        page.get_by_label("Amb reforç", exact=True).check()
        page.get_by_role("button", name="Lluita", exact=True).click()
        page.wait_for_url("**/*duel=Mage*")
        page.wait_for_function("window.vortexPreview?.tick>=30", timeout=60000)
        assert "parella=1" in page.url and "mida=gran" in page.url
        page.keyboard.press("n")
        book.wait_for()
        page.get_by_role("button", name="Sala original", exact=True).click()
        page.wait_for_url(url)
        page.wait_for_function("window.vortexPreview?.tick>=5", timeout=60000)
        page.keyboard.press("n")
        book.wait_for()
        book.locator("nav button").last.click()
        book.locator('[data-id="KingBoss"]').click()
        page.get_by_label("Fase inicial", exact=True).select_option("3")
        page.get_by_label("Pols extra", exact=True).check()
        book.locator(".fight-boss").click()
        page.wait_for_url("**/*guardia=KingBoss*")
        page.wait_for_function("window.vortexPreview?.tick>=100", timeout=60000)
        assert "fase=3" in page.url and "pols=1" in page.url
        assert any("/king_3_" in path for path in requests), requests
        assert any(path.endswith("/chamber.png") for path in requests), requests
        assert not errors, errors
        browser.close()
        print("Bestiary: deferred art, phase, exceptional variant, pause, resume, duel and guardian passed")


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=str(Path("phaser/dist").resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            check(f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
