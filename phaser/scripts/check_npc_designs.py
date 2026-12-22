"""Desktop smoke: residents render and their role cards preserve dialogue."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def verify(url):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 1360, 'height': 768})
        failures = []
        page.on('pageerror', lambda e: failures.append(str(e)))
        page.set_default_timeout(25000)
        page.goto(url+'?santuari=visita')
        page.wait_for_function('window.vortexPreview?.tick>15')
        page.evaluate("""async() => {
          const {Hall}=await import('/src/sanctuary/hall.ts');
          const draw=Hall.prototype.draw;
          Hall.prototype.draw=function(...args){
            window.testHall=this;Hall.prototype.draw=draw;draw.apply(this,args);
          };
        }""")
        page.wait_for_function('!!window.testHall')
        wanted=os.getenv('VORTEX_NPC_SCREENSHOTS')
        for role in ['iora','bram','neri']:
            page.evaluate("""id => {
              const h=window.testHall;
              h.run.setPosition([h.h.book.people[id].position[0]+38,h.h.book.people[id].position[1]]);
            }""",role)
            page.wait_for_function('id=>window.testHall.actors[id].visible && window.testHall.kit.commandBuffer.length>0',arg=role)
            page.wait_for_timeout(240)
            if wanted:
                page.screenshot(path=Path(wanted)/f'VORTEX-NPC-{role}.png')
        page.keyboard.press('q')
        page.get_by_role('button',name='Habitants',exact=True).click()
        cards=page.locator('.vx-guild figure.resident')
        assert cards.count()==9
        assert len(set(cards.locator('figcaption').all_text_contents()))==9
        assert len(set(cards.locator('svg path').evaluate_all("n=>n.map(x=>x.getAttribute('d'))")))==9
        page.wait_for_function('[...document.querySelectorAll(".vx-guild .resident img")].every(i=>i.complete&&i.naturalWidth>0)')
        if wanted:
            page.screenshot(path=Path(wanted)/'VORTEX-NPC-Habitants.png')
        cards.first.locator('xpath=..').get_by_role('button',name='Parla').click()
        assert page.locator('.vx-guild figure.face figcaption').text_content()=='Estoig de cartes'
        page.get_by_role('button',name='Escolta la seva història').click()
        assert page.locator('.vx-guild blockquote').text_content()
        assert not failures, failures
        print('Playwright: three new silhouettes in the sanctuary, nine role cards, and resident dialogue.')
        browser.close()


if __name__ == '__main__':
    verify(sys.argv[1])
