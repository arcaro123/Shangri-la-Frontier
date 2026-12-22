"""Desktop playback in Vite: inspect the staging room, use G and claim its real drop."""
import os
import sys
from playwright.sync_api import sync_playwright


def verify(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1360, 'height': 768})
        failures = []
        page.on('pageerror', lambda e: failures.append(str(e)))
        page.set_default_timeout(25000)
        page.goto(url+'?mon=0&llavor=415&tracat=2')
        page.wait_for_function('window.vortexPreview?.tick>15')
        page.evaluate("""async() => {
          const {Expedition}=await import('/src/world/expedition.ts');
          const step=Expedition.prototype.step;
          Expedition.prototype.step=function(...args){
            window.testSecret=this;Expedition.prototype.step=step;step.apply(this,args);
          };
        }""")
        page.wait_for_function('!!window.testSecret')
        page.evaluate("""() => {
          const g=window.testSecret;
          const o=g.r.objects.find(o=>o.id==='clue');
          g.setPosition([o.x,o.y]);g.arena.p.invuln=300;
        }""")
        page.wait_for_function('window.testSecret.transit.found.has(0)')
        page.keyboard.press('g')
        page.wait_for_function('window.testSecret.notice.includes("Primer la pedra")')
        if out := os.getenv('VORTEX_SECRET_SCREENSHOT'):
            page.wait_for_timeout(200)
            page.screenshot(path=out)
        for id in ['stone0', 'stone1', 'stone2']:
            page.evaluate("""id => {
              const g=window.testSecret,o=g.r.objects.find(o=>o.id===id);g.setPosition([o.x,o.y]);
            }""", id)
            page.wait_for_timeout(100)
            page.keyboard.press('g')
        page.wait_for_function('window.testSecret.solved')
        if page.evaluate('window.testSecret.r.objects.some(o=>o.id==="vault")'):
            page.evaluate("""() => {
              const g=window.testSecret,o=g.r.objects.find(o=>o.id==='vault');g.setPosition([o.x,o.y]);
            }""")
        page.wait_for_function('window.testSecret.secretOffering && window.testSecret.secretPads.length===2')
        assert page.evaluate('window.testSecret.weaponLoot.drops.length') == 0
        if out := os.getenv('VORTEX_OFFER_SCREENSHOT'):
            page.wait_for_timeout(230)
            page.screenshot(path=out)
        page.evaluate("""() => {
          const g=window.testSecret,pad=g.secretPads[1];g.setPosition([pad.x,pad.y]);
        }""")
        page.wait_for_function('window.testSecret.secretReward && window.testSecret.weaponLoot.drops.length===1')
        assert page.evaluate('!window.testSecret.secretOffering')
        assert page.evaluate('window.testSecret.weaponLoot.drops[0].gear.finish') == 3
        assert page.evaluate('window.testSecret.weaponLoot.drops[0].gear.q') == 1
        page.evaluate("""() => {
          const g=window.testSecret,d=g.weaponLoot.drops[0];g.setPosition([d.x,d.y]);
        }""")
        page.keyboard.press('g')
        page.get_by_role('dialog', name='Canvia d’arma').wait_for()
        assert not failures, failures
        print('Playwright: G reveals clue, the seal opens two choices, standing still claims only one, and comparison opens.')
        browser.close()


if __name__ == '__main__':
    verify(sys.argv[1])
