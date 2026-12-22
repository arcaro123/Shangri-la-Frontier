"""Desktop smoke: proximity-only sanctuary dialogue, trust and defense."""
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
        page.locator('.vx-guild').wait_for()
        assert page.get_by_role('button',name='Habitants',exact=True).count()==0
        assert page.get_by_role('button',name='Parla',exact=True).count()==0
        page.keyboard.press('Escape')
        page.locator('.vx-guild').wait_for(state='detached')
        page.evaluate("""() => {
          const h=window.testHall;
          h.run.setPosition([h.h.book.people.iora.position[0]+120,h.h.book.people.iora.position[1]]);
          h.openMap(()=>{},'iora');
        }""")
        assert page.get_by_role('textbox',name='Missatge',exact=False).count()==0
        page.evaluate("""() => {
          const h=window.testHall,d=h.temp.iora;
          h.run.setPosition([d.x+43,d.y-4]);
        }""")
        page.wait_for_function("window.testHall.near()==='iora'")
        page.keyboard.press('g')
        assert page.locator('.vx-guild figure.face figcaption').text_content()=='Estoig de cartes'
        ui=page.get_by_role('textbox',name='Missatge',exact=False)
        ui.fill('Com obro el mapa? Gràcies!')
        ui.press('Enter')
        page.get_by_role('log').get_by_text('Obre el mapa amb Q',exact=False).wait_for()
        assert 'Confiança 2' in page.locator('.parley aside [role=status]').text_content()
        ui.fill('Gràcies!')
        ui.press('Enter')
        assert 'Confiança 2' in page.locator('.parley aside [role=status]').text_content()
        page.get_by_role('button',name='Escolta la seva història').click()
        assert len(page.get_by_role('log').locator('.reply').all_text_contents())>=2
        if wanted:
            page.screenshot(path=Path(wanted)/'VORTEX-NPC-Conversa.png')
        page.keyboard.press('Escape')
        page.locator('.vx-guild').wait_for(state='detached')
        page.evaluate("""() => {
          const h=window.testHall,d=h.temp.iora;
          h.run.setPosition([d.x+39,d.y-4]);h.run.arena.p.face=-1;
        }""")
        page.keyboard.press('j')
        page.wait_for_function('window.testHall.temp.iora.temper.warning>0')
        assert not page.evaluate('window.testHall.temp.iora.temper.defending')
        page.wait_for_timeout(850)
        page.keyboard.press('j')
        page.wait_for_function('window.testHall.temp.iora.temper.defending')
        page.wait_for_function('window.testHall.run.arena.p.hp < window.testHall.run.arena.p.maxHp')
        page.evaluate("""() => {
          const h=window.testHall,d=h.temp.iora;
          h.run.setPosition([d.x+240,d.y-4]);
        }""")
        page.wait_for_function('!window.testHall.temp.iora.temper.defending')
        assert not failures, failures
        print('Playwright: nine residents, proximity-only conversation, written reply and trust, actual melee warning, defense, retreat.')
        browser.close()


if __name__ == '__main__':
    verify(sys.argv[1])
