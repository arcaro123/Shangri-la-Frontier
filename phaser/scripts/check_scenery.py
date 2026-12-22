"""Find an authentic cave library and exercise its in-game set and event."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url = sys.argv[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.getenv('VORTEX_CHROMIUM'), args=[
        '--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    ])
    page = browser.new_page(viewport={'width':1360,'height':768})
    failures=[]
    page.on('pageerror',lambda e: failures.append(str(e)))
    page.goto(url)
    seed=page.evaluate("""async() => {
      const {readRegion}=await import('/src/world/region.ts');
      for(let seed=301; seed<450; seed++){
        const {region:r}=await readRegion(0,seed);
        if(r.events.some(o=>o.kind==='library'||o.kind==='v2:archive'))return seed;
      }
    }""")
    assert seed is not None
    page.goto(url+'?mon=0&llavor='+str(seed))
    page.wait_for_function('window.vortexPreview?.tick>15')
    page.evaluate("""async() => {
      const {FeatureView}=await import('/src/rendering/feature-view.ts');
      const draw=FeatureView.prototype.draw;
      FeatureView.prototype.draw=function(...args){
        window.sceneryTest=this;FeatureView.prototype.draw=draw;draw.apply(this,args);
      };
    }""")
    page.wait_for_function('window.sceneryTest')
    page.evaluate("""() => {
      const view=window.sceneryTest,g=view.run;
      const o=window.archive=g.features.objects.find(o=>o.event?.scene==='library');
      g.setPosition([o.x+48,o.y]);g.arena.p.invuln=300;
    }""")
    page.wait_for_function("""() => {
      const node=window.sceneryTest.images.get(window.archive);
      return node?.visible && node.texture.key==='vx-scenery-coves-archive-0'
        && node.width===146 && node.height===94
        && node.originY===1 && node.y===window.archive.y;
    }""")
    output=Path(os.getenv('VORTEX_SCENERY_OUT','VORTEX-Arxiu-Prova.png'))
    page.wait_for_timeout(600)
    page.screenshot(path=str(output))
    page.keyboard.press('g')
    page.locator('dialog.vx-discovery').wait_for()
    page.locator('dialog.vx-discovery section button').first.click()
    page.wait_for_function("""() => {
      const node=window.sceneryTest.images.get(window.archive);
      return window.archive.done && node?.visible && node.texture.key==='vx-scenery-coves-archive-1';
    }""")
    assert not failures, failures
    print(f'Cave seed {seed}: grounded 146x94 archive drawn; G opens authentic event; still visible after use.')
    browser.close()
