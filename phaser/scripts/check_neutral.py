"""Exercise a naturally generated territorial foe in the real renderer.

The harness only locates the actor and places the player nearby to skip the
journey; the provocation itself must come from the normal keyboard attack.
"""
import os
import sys
from playwright.sync_api import sync_playwright

base = sys.argv[1]
with sync_playwright() as pw:
    with pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
        '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    ]) as browser:
        page = browser.new_page(viewport={'width': 1060, 'height': 620})
        failures = []
        page.on('pageerror', lambda e: failures.append(str(e)))
        page.set_default_timeout(22000)
        page.goto(base)
        position = page.evaluate("""async() => {
          const {readRegion}=await import('/src/world/region.ts');
          for(let id=0;id<8;id++){
            const {region:r}=await readRegion(id,31749);
            if(r.enemies.some(e=>e.neutral))return id;
          }
        }""")
        assert position is not None
        page.goto(f'{base}?mon={position}&llavor=31749')
        page.wait_for_function('window.vortexPreview?.tick>15')
        page.evaluate("""async() => {
          const {Expedition}=await import('/src/world/expedition.ts');
          const step=Expedition.prototype.step;
          Expedition.prototype.step=function(...args){
            Expedition.prototype.step=step;
            if(this.r.id<0)return step.apply(this,args);
            const n=this.arena.enemies.find(e=>e.passive);
            window.territoryTest={game:this,n};
            // Exclude unrelated combat for the controlled direct-hit case.
            for(const e of this.arena.enemies)if(e!==n&&!e.spec.boss)e.enter('dead',0);
            const p=this.arena.p,y=n.y+n.h;
            const x=n.cx-(p.w+n.w)/2-2;
            this.setPosition([x,y]);p.face=1;
            return step.apply(this,args);
          };
        }""")
        page.wait_for_function('window.territoryTest?.n?.passive')
        before = page.evaluate('window.territoryTest.game.arena.p.hp')
        page.wait_for_timeout(1250)
        assert page.evaluate('window.territoryTest.game.arena.p.hp') == before
        page.keyboard.down('j')
        try:
            page.wait_for_function('window.territoryTest.n.enraged')
        finally:
            page.keyboard.up('j')
        assert page.evaluate('window.territoryTest.n.angerTell>0')
        assert not failures, failures
        print(f'Biome {position}: neutral lets player stand nearby, then turns hostile from a genuine J attack.')
