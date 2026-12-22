"""Boot the downloadable game with HTTP disabled, from an extracted ZIP."""
import os
import tempfile
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright


def verify(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 960, 'height': 540}, offline=True)
        page.set_default_timeout(45000)
        failures = []
        page.on('pageerror', lambda e: failures.append(str(e)))
        page.on('request', lambda r: failures.append(r.url) if r.url.startswith('http') else None)
        page.on('console', lambda m: failures.append(m.text[:160]) if m.type == 'error' else None)

        def ready():
            page.wait_for_function('window.vortexPreview?.tick>15')
            assert not failures, failures[:4]

        def click(text):
            page.get_by_role('button', name=text, exact=True).click()

        try:
            page.goto(url)
            click('Campanya')
            page.locator('.chronicle').wait_for()
            page.wait_for_function('document.querySelector("video")?.currentTime>0.1')
            page.keyboard.press('Escape')
            ready()
            page.keyboard.press('p')
            page.locator('.vx-guild input').fill('415')
            click('Comença →')
            page.wait_for_function('window.vortexPreview?.tick>15 && localStorage.getItem("vortex.phaser.campaign.v1") && JSON.parse(localStorage.getItem("vortex.phaser.campaign.v1")).run?.level===0')
            ready()
            page.keyboard.press('q')
            page.locator('.vx-chart').wait_for()
            page.keyboard.press('Escape')
            page.locator('.vx-chart').wait_for(state='detached')
            page.reload()
            ready()
            page.keyboard.press('Escape')
            click('Torna al santuari')
            click('Abandona i torna')
            page.wait_for_function('!JSON.parse(localStorage.getItem("vortex.phaser.campaign.v1")).run')
            ready()
            page.goto(url)
            click('Sala de combat')
            ready()
            assert not failures, failures[:4]
            print('Offline ZIP: title, film, hall, expedition, map, reload, return and arena passed')
        finally:
            print('Offline diagnostics:', failures[:4], page.locator('#message').text_content(timeout=3000))
            browser.close()


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as folder, zipfile.ZipFile('phaser-results/VORTEX-Phaser.zip') as archive:
        archive.extractall(folder)
        verify((Path(folder)/'VORTEX.html').as_uri())
