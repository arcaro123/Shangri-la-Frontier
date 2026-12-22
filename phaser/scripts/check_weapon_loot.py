"""Exercise chest/equipment flow in a Vite dev build with a clean Chromium."""
import os
import sys
from urllib.parse import urljoin

from playwright.sync_api import expect, sync_playwright


def verify(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 960, 'height': 540})
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(urljoin(url, '?mon=0&llavor=415'))
        page.wait_for_function('window.vortexPreview?.tick>15')
        # This test-only hook gets the live simulation and places the character
        # at a real generated chest. Opening, inspecting and swapping below all
        # go through the public keyboard and dialog interactions.
        page.evaluate("""async() => {
          const {Expedition}=await import('/src/world/expedition.ts');
          const step=Expedition.prototype.step;
          Expedition.prototype.step=function(...args){
            Expedition.prototype.step=step;window.testExpedition=this;
            const p=this.arena.p;p.invuln=300;
            const chest=this.r.objects.find(o=>o.kind==='chest'&&o.reward?.kind==='weapon'&&!p.kit.includes(o.reward.id));
            if(!chest)throw Error('No generated weapon chest');
            this.setPosition([chest.x,chest.y]);step.apply(this,args);
          };
        }""")
        page.wait_for_function('!!window.testExpedition')
        def kit():
            return page.evaluate('window.testExpedition.arena.p.kit')

        original=kit()
        page.keyboard.press('g')
        page.wait_for_function('window.testExpedition.weaponLoot.drops.length===1')
        assert kit()==original and page.locator('.vx-weapon-swap').count()==0
        offered=page.evaluate("""() => {
          const g=window.testExpedition,d=g.weaponLoot.drops[0];
          g.setPosition([d.x,d.y]);return {id:d.gear.id,x:d.x,y:d.y};
        }""")
        panel=page.get_by_role('dialog',name='Canvia d’arma')
        swap=panel.get_by_role('button',name='Substitueix K',exact=True)
        page.keyboard.press('g')
        panel.wait_for()
        expect(panel.get_by_role('button',name='Substitueix J',exact=True)).to_be_in_viewport()
        expect(swap).to_be_in_viewport()
        assert swap.is_enabled()
        assert panel.locator('.numbers').count()==3
        if screenshot:=os.getenv('VORTEX_LOOT_SCREENSHOT'):
            page.screenshot(path=screenshot)
        panel.get_by_role('button',name='Deixa-la a terra').click()
        panel.wait_for(state='detached')
        assert kit()==original
        page.keyboard.press('g')
        swap.click()
        panel.wait_for(state='detached')
        assert kit()==[original[0],offered['id']]
        assert page.evaluate("""() => {
          const d=window.testExpedition.weaponLoot.drops[0];
          return {id:d.gear.id,x:d.x,y:d.y};
        }""") == {**offered,'id':original[1]}
        page.keyboard.press('g')
        swap.click()
        panel.wait_for(state='detached')
        assert kit()==original and not errors, errors[:5]
        print('Playwright: animated chest drop, safe cancel, K swap and recovery passed.')
        browser.close()


if __name__ == '__main__':
    verify(sys.argv[1])
