"""Smoke the real menu entry and reduced-motion captions in isolated Chromium."""
import os
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    ])
    page = browser.new_page(viewport={'width':1360,'height':768})
    failures=[]
    page.on('pageerror',lambda e: failures.append(str(e)))
    page.goto(url);page.get_by_role('button',name='Campanya',exact=True).click()
    film=page.get_by_role('dialog',name='VORTEX')
    film.wait_for()
    clip=film.locator('video')
    page.wait_for_function('document.querySelector(".chronicle video")?.currentTime>.1')
    assert abs(clip.evaluate('v=>v.duration') - 55) < .1
    film.get_by_role('button',name='Pausa',exact=True).click()
    assert clip.evaluate('v=>v.paused')
    film.get_by_role('button',name='Capítol 04: Els mapes d’Iora').click()
    assert 'IORA' in film.locator('h3').inner_text()
    assert .05 > abs(clip.evaluate('v=>v.currentTime') - 26)
    film.get_by_role('button',name='Activa el so').click()
    assert not clip.evaluate('v=>v.muted')
    film.get_by_role('button',name='Reprodueix',exact=True).click()
    page.wait_for_function('document.querySelector(".chronicle video")?.currentTime>26.2')
    film.get_by_role('button',name='Omet el pròleg').click()
    film.wait_for(state='detached')
    page.wait_for_function('window.vortexPreview?.tick>15')
    assert not failures,failures
    calm=browser.new_page(viewport={'width':960,'height':600},reduced_motion='reduce')
    calm.on('pageerror',lambda e: failures.append(str(e)))
    calm.goto(url);calm.get_by_role('button',name='Campanya',exact=True).click()
    dialogue=calm.get_by_role('dialog',name='VORTEX')
    dialogue.wait_for()
    assert dialogue.locator('.still').is_visible()
    assert dialogue.get_by_role('button',name='Reprodueix',exact=True).is_visible()
    assert not dialogue.locator('video').get_attribute('src')
    dialogue.get_by_role('button',name='Capítol 05: La Casa dels Gremis').click()
    assert 'Casa dels Gremis' in dialogue.locator('p').inner_text()
    calm.keyboard.press('Escape')
    dialogue.wait_for(state='detached')
    assert not failures,failures
    print('Prologue: real 55s stream, pause, chapter seeking, sound, skip, reduced-motion posters and text passed.')
    browser.close()
