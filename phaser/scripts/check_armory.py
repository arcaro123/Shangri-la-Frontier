"""Browser exercise: a real chest, visible enemy earnings, a plan and reserve."""
import os
import re
import sys
from playwright.sync_api import sync_playwright

url=sys.argv[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('VORTEX_CHROMIUM'),args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1360,'height':768})
    page.set_default_timeout(25000)
    failures=[]
    page.on('pageerror',lambda e: failures.append(str(e)))
    page.goto(url)
    page.get_by_role('button',name='Campanya',exact=True).click()
    page.locator('.chronicle').wait_for()
    page.keyboard.press('Escape')
    page.wait_for_function('window.vortexPreview?.tick>15')
    page.keyboard.press('p')
    panel=page.locator('.vx-guild')
    panel.get_by_role('heading',name='Totes les classes estan disponibles des del principi').wait_for()
    count=panel.locator('section').first.get_by_role('button').count()
    assert count>=5 and panel.locator('section').first.locator('button:disabled').count()==0,count
    panel.locator('input').fill('415')
    panel.get_by_role('button',name='Comença →').click()
    page.wait_for_function('window.vortexPreview?.tick>15 && location.search.includes("mon=0")')
    page.evaluate("""async() => {
      const {Expedition}=await import('/src/world/expedition.ts');
      const step=Expedition.prototype.step;
      Expedition.prototype.step=function(...args){
        Expedition.prototype.step=step;window.testExpedition=this;
        this.arena.p.invuln=300;
        window.emberChest=this.r.objects.find(o=>o.kind==='chest'&&o.reward?.kind==='cells'&&!o.reward.curse&&!o.reward.vault_guard);
        if(!window.emberChest)throw Error('Missing test chest');
        this.setPosition([window.emberChest.x,window.emberChest.y]);
        step.apply(this,args);
      };
    }""")
    page.wait_for_function('window.emberChest')
    page.keyboard.press('g')
    page.wait_for_function('window.testExpedition.rewards.sparks(false).length>=2')
    page.wait_for_function('window.testExpedition.cells===window.emberChest.reward.n')
    page.evaluate("""() => {
      const g=window.testExpedition,e=g.arena.enemies.find(e=>(e.spec.cells??0)>0);
      window.beforeKill=g.cells;
      e.hp=0;e.enter('dead',0);g.arena.defeated(e);
    }""")
    page.wait_for_function('window.testExpedition.rewards.drops.length===1')
    page.wait_for_function('window.testExpedition.cells>window.beforeKill')
    page.evaluate("""() => {
      const g=window.testExpedition;
      g.cells=500;g.r.objects.forEach((o,i)=>{if(o.kind==='boss')g.cleared.add(i)});
      g.setPosition(g.r.portal);
    }""")
    page.keyboard.press('g')
    page.get_by_role('button',name='Entra al refugi').click()
    refuge=page.locator('.vx-refuge')
    refuge.get_by_role('button',name='Plànols',exact=True).click()
    refuge.get_by_role('button',name='Desa 75 brases a la reserva').click()
    refuge.get_by_text('Reserva al santuari · 75 brases',exact=True).wait_for()
    plan=refuge.get_by_role('button',name=re.compile(r'^Desbloqueja ')).first
    plan.click()
    refuge.get_by_text('Plànol après.',exact=False).wait_for()
    assert page.evaluate('window.testExpedition.journey.home.emberReserve')==75
    assert not failures,failures
    print(f'{count} selectable classes, chest burst, one enemy payout and refuge reserve + blueprint verified.')
    browser.close()
