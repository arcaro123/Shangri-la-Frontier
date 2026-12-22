"""Exercise the actual Vite game in a clean browser; inject one loss by test-only module access."""
import json
import os
import sys
from playwright.sync_api import sync_playwright

KEY = 'vortex.phaser.campaign.v1'


def verify(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 960, 'height': 540})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(30000)

        def ready():
            page.wait_for_function('window.vortexPreview?.tick>15')
            assert not errors, errors

        def click(label):
            page.get_by_role('button', name=label, exact=True).click()

        def run():
            value = page.evaluate('(key)=>localStorage.getItem(key)', KEY)
            return json.loads(value) if value else None

        def force_death():
            page.evaluate("""async() => {
              const {Expedition}=await import('/src/world/expedition.ts');
              const step=Expedition.prototype.step;
              Expedition.prototype.step=function(...args){
                Expedition.prototype.step=step;
                this.arena.p.hp=0; step.apply(this,args);
              };
            }""")

        page.goto(url)
        click('Campanya')
        page.locator('.chronicle').wait_for()
        page.keyboard.press('Escape')
        ready()
        page.keyboard.press('p')
        page.locator('.vx-guild input').fill('415')
        click('Comença →')
        page.wait_for_url('**/*mon=0*')
        ready()
        assert run()['run']['level'] == 0
        page.keyboard.press('m')
        assert page.locator('.vx-chart').count() == 0
        page.keyboard.press('q')
        page.locator('.vx-chart').wait_for()
        legend = page.locator('.vx-chart .legend span').all_text_contents()
        assert 'Tu' in legend and 'Porta d’entrada' in legend, legend
        assert set(legend) <= {'Tu', 'Porta d’entrada', 'Porta tancada', 'Foguera', 'Cofre obert', 'Cofre tancat'}, legend
        page.keyboard.press('q')
        page.locator('.vx-chart').wait_for(state='detached')
        page.keyboard.press('Escape')
        click('Desaments')
        assert page.get_by_role('button', name='Exporta la partida').count() == 0
        click('Torna')
        force_death()
        page.get_by_role('heading', name='Has caigut').wait_for()
        page.keyboard.press('Escape')
        assert page.locator('.vx-death[open]').is_visible()
        assert run()['run']['level'] == 0
        click('Torna al santuari')
        page.wait_for_function('location.search.indexOf("mon=")===-1 && window.vortexPreview?.tick>15')
        assert 'run' not in run() and run()['home']['defeats'] == 1
        before = run()

        page.goto(url+'?mon=0&tracat=2')
        ready()
        page.keyboard.press('q')
        page.get_by_text('Vortex · Cartografia · Mapa 2', exact=True).wait_for()
        page.keyboard.press('q')
        force_death()
        click('Torna al santuari')
        page.wait_for_url('**/?santuari=visita')
        ready()
        assert run() == before
        print('Playwright: Q/map markers, no export, campaign death and visit-only sanctuary passed.')
        browser.close()


if __name__ == '__main__':
    verify(sys.argv[1])
