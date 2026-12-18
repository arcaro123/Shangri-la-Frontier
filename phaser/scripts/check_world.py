"""Exercise map navigation, pause and lazy loading against the static build."""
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
        page.on("request", lambda r: requests.append(r.url.split("/")[-1]) if "/world/" in r.url else None)

        def ready():
            page.wait_for_function("window.vortexPreview?.tick>=10", timeout=60000)
            assert not errors, errors

        page.goto(url)
        ready()
        assert not requests, requests
        page.keyboard.press("v")
        page.wait_for_url("**/*mon=0*")
        ready()
        assert "31749-0.json" in requests and "landmarks.png" in requests
        assert "land-tron.png" not in requests and "land-exterior.png" not in requests
        page.keyboard.down("d")
        page.wait_for_function("vortexPreview.tick>=60")
        page.keyboard.press("Space")
        page.keyboard.up("d")
        chart = page.locator("dialog.vx-chart")
        page.keyboard.press("m")
        chart.wait_for()
        tick = page.evaluate("vortexPreview.tick")
        page.get_by_label("Amplia", exact=True).click()
        page.get_by_role("button", name="Centra", exact=True).click()
        assert page.evaluate("vortexPreview.tick") == tick
        page.keyboard.press("Escape")
        chart.wait_for(state="detached")
        page.wait_for_function("t=>vortexPreview.tick>t", arg=tick)
        page.keyboard.press("m")
        chart.wait_for()
        page.get_by_label("Bioma", exact=True).select_option("5")
        page.get_by_label("Llavor", exact=True).select_option("31750")
        page.get_by_role("button", name="Explora", exact=True).click()
        page.wait_for_url("**/*mon=5*")
        ready()
        assert "llavor=31750" in page.url
        assert {"31750-5.json", "land-tron.png", "land-exterior.png"} <= set(requests), requests
        page.keyboard.press("m")
        chart.wait_for()
        page.get_by_role("button", name="Sala de combat", exact=True).click()
        page.wait_for_url(url)
        ready()
        browser.close()
        print("World: arena, exploration, map pause, zoom, resume, biome change, seed and return passed")


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=str(Path("phaser/dist").resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            check(f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
