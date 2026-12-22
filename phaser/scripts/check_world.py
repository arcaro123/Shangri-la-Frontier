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
        page.keyboard.press("F2")
        page.locator("#volume-music").fill("34")
        page.get_by_role("button", name="Controls", exact=True).click()
        page.get_by_role("button", name="Mapa   ·   M").click()
        page.keyboard.press("q")
        page.keyboard.press("Escape")
        page.locator(".vx-guild").wait_for(state="detached")
        page.get_by_role("button", name="Sala de combat", exact=True).click()
        page.wait_for_url(url+"?sala=1")
        ready()
        assert not requests, requests
        page.keyboard.press("v")
        page.wait_for_url("**/*mon=0*")
        ready()
        assert "rules.json" in requests and "landmarks.png" in requests
        assert "land-tron.png" not in requests and "land-exterior.png" not in requests
        page.keyboard.down("d")
        page.wait_for_function("vortexPreview.tick>=60")
        page.keyboard.press("Space")
        page.keyboard.up("d")
        chart = page.locator("dialog.vx-chart")
        page.keyboard.press("q")
        chart.wait_for()
        tick = page.evaluate("vortexPreview.tick")
        page.get_by_label("Amplia", exact=True).click()
        page.get_by_role("button", name="Centra", exact=True).click()
        assert page.evaluate("vortexPreview.tick") == tick
        page.keyboard.press("Escape")
        chart.wait_for(state="detached")
        page.wait_for_function("t=>vortexPreview.tick>t", arg=tick)
        page.keyboard.press("q")
        chart.wait_for()
        page.get_by_label("Bioma", exact=True).select_option("5")
        seed = page.get_by_label("Llavor", exact=True)
        seed.fill("4294967296")
        page.get_by_role("button", name="Explora", exact=True).click()
        assert chart.is_visible() and seed.evaluate("s=>!s.validity.valid")
        page.get_by_role("button", name="A l’atzar", exact=True).click()
        assert 1 <= int(seed.input_value()) <= 1000000
        seed.fill("42")
        assert seed.input_value() == "42"
        page.get_by_role("button", name="Explora", exact=True).click()
        page.wait_for_url("**/*mon=5*")
        ready()
        assert "llavor=42" in page.url
        assert "42-5.json" not in requests
        assert {"land-tron.png", "land-exterior.png"} <= set(requests), requests
        page.keyboard.press("q")
        chart.wait_for()
        page.get_by_role("button", name="Sala de combat", exact=True).click()
        page.wait_for_url(url + "?sala=1")
        ready()
        # A cartographer is eight floor tiles to the right of this entrance.
        # Retry G while walking so the test is independent of the display rate.
        page.keyboard.press("Escape")
        page.get_by_role("button", name="So i pantalla").click()
        assert page.locator("#volume-music").input_value()=="34"
        page.get_by_role("button", name="Controls", exact=True).click()
        page.get_by_role("button", name="Restaura les tecles").click()
        page.goto(url + "?mon=0&llavor=415")
        ready()
        discovery = page.locator("dialog.vx-discovery")
        start = page.evaluate("vortexPreview.tick")
        page.keyboard.down("d")
        try:
            for _ in range(120):
                if discovery.is_visible() or page.evaluate("vortexPreview.tick") - start > 120:
                    break
                page.keyboard.press("g")
                page.wait_for_timeout(50)
        finally:
            page.keyboard.up("d")
        discovery.wait_for(timeout=5000)
        assert discovery.locator("h2").text_content() == "Estudi dels passatges"
        tick = page.evaluate("vortexPreview.tick")
        discovery.locator("section button").first.click()
        assert "prou cel·les" in discovery.locator("footer span").text_content()
        assert page.evaluate("vortexPreview.tick") == tick
        page.keyboard.press("ArrowDown")
        page.keyboard.press("Enter")
        discovery.wait_for(state="detached")
        page.wait_for_function("t=>vortexPreview.tick>t", arg=tick)
        assert not errors, errors
        page.goto(url + "?campanya=1")
        page.locator(".chronicle").wait_for(timeout=60000)
        page.wait_for_function('document.querySelector("video")?.currentTime>0.2')
        page.keyboard.press("Escape")
        ready()
        page.keyboard.press("q")
        button = lambda name: page.get_by_role("button", name=name, exact=True)
        button("Habitants").click()
        button("Parla").first.click()
        button("Escolta la seva història").click()
        assert "primer mapa" in page.locator("blockquote").inner_text()
        button("Expedició").click()
        page.get_by_role("button", name="Tanc").click()
        button("Tria aquest camí").first.click()
        page.locator(".vx-guild input").fill("415")
        button("Comença →").click()
        page.wait_for_url("**/*mon=0*")
        ready()
        assert "classe=tanc" in page.url
        page.keyboard.press("Escape")
        button("Torna al santuari").click()
        button("Abandona i torna").click()
        page.wait_for_function('!location.search.includes("mon=")')
        ready()
        assert not page.locator(".chronicle").count()
        page.keyboard.press("q")
        button("Habitants").click()
        assert "Confiança 1" in page.locator("article").first.inner_text()
        print("Campaign: prologue, guild, conversation, class, seed, expedition and return passed")
        browser.close()
        print("World: arena, exploration, map pause, zoom, resume, biome change, seed, return and encounter passed")


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=str(Path("phaser/dist").resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            check(f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
