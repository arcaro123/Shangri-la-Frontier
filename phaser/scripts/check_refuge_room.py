"""Browser check for the walkable refuge using the game route picker and actual catalogues.

Run against Vite, with the public fixtures present:
  VORTEX_CHROMIUM=/path/to/chromium python scripts/check_refuge_room.py http://127.0.0.1:5173/
"""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

url=sys.argv[1]
output=sys.argv[2] if len(sys.argv)>2 else ''
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('VORTEX_CHROMIUM'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1360,'height':768},reduced_motion='reduce')
    failures=[]
    page.on('pageerror',lambda e: failures.append(str(e)))
    # Stay in the same Vite origin but start from an empty document. This tests
    # the production portal -> route picker -> refuge without rendering a field
    # or letting the title fetch unrelated audio.
    page.route('**/__refuge_check__',lambda req:req.fulfill(status=200,content_type='text/html',body='<html lang="ca"><body></body></html>'))
    # Service inventory graphics do not affect the interaction assertions.
    page.route('**/fixture/hud-weapon_*.png',lambda req:req.fulfill(status=200,content_type='image/svg+xml',body='<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"/>'))
    page.goto(url.rstrip('/')+'/__refuge_check__')
    destination=page.evaluate("""async() => {
      const [{FieldView},{loadFixture},{Legacy},{Journey},{Expedition,worldFixture},{generateRegion}]=await Promise.all([
        import('/src/rendering/field-view.ts'),import('/src/core/fixture.ts'),import('/src/narrative/history.ts'),
        import('/src/campaign/journey.ts'),import('/src/world/expedition.ts'),import('/src/world/generation/index.ts')
      ]);
      const [f,rules,book]=await Promise.all([loadFixture(),
        fetch('/fixture/world/rules.json').then(r=>r.json()),fetch('/fixture/home/home.json').then(r=>r.json())]);
      const j=new Journey(rules.campaign);j.home=new Legacy(book);j.home.seed=31749;
      const r=generateRegion(rules,0,31749,j);
      const run=new Expedition(worldFixture(f,r,new URLSearchParams()),r,'',j,true);
      run.hasExitKey=true;
      r.objects.forEach((o,i)=>{if(o.kind==='boss')run.cleared.add(i)});
      run.setPosition(r.portal);run.cells=640;
      if(!run.use())throw Error('Missing production portal interaction');
      const view=Object.create(FieldView.prototype);
      Object.assign(view,{run,travel:url=>{window.refugeTravel=url}});
      view.exit(()=>{},()=>{window.refugeSaves=(window.refugeSaves||0)+1});
      return f.difficultyRules.names[run.routes[0]];
    }""")
    page.get_by_role('dialog',name='Sortida del bioma').get_by_role('button',name=destination,exact=True).click()
    room=page.get_by_role('dialog',name='Refugi dels caminants')
    room.wait_for()
    def check_layout():
        # All six pixel-art scenes and labels stay in their own station, and
        # their actual SVG viewport is grounded on the floor, within one pixel.
        assert room.locator('.station').count()==6
        assert room.locator('.station svg[preserveAspectRatio="xMidYMax meet"]').count()==6
        floor=room.locator('.floor').bounding_box()['y']
        previous=0
        for button in room.locator('.station').all():
            frame=button.bounding_box()
            label=button.locator('span').bounding_box()
            drawing=button.locator('svg').bounding_box()
            assert frame['x']>=previous-1
            assert frame['x']-1<=label['x'] and label['x']+label['width']<=frame['x']+frame['width']+1
            assert abs(drawing['y']+drawing['height']-floor)<=1.1
            previous=frame['x']+frame['width']
    check_layout()
    page.wait_for_function("""async() => new Promise(resolve => {
      const sprite=new Image();sprite.onload=()=>resolve(sprite.naturalWidth>0);sprite.onerror=()=>resolve(false);
      sprite.src='/fixture/player_idle.png';
    })""")
    if output:
        stem=Path(output)
        page.screenshot(path=str(stem)+'-desktop.png')
    # The player uses the in-game pose cells, accelerated movement, an
    # actual arc followed by landing, and the same C/Maj dodge aliases.
    sprite=room.locator('.traveler')
    def pose(name):
        return f"document.querySelector('.traveler').style.backgroundImage.includes('player_{name}.png')"
    page.keyboard.down('Space')
    page.wait_for_function(pose('jump')+" && parseFloat(document.querySelector('.traveler').style.getPropertyValue('--lift'))>25")
    if output:page.screenshot(path=str(stem)+'-salt.png')
    page.keyboard.up('Space')
    page.wait_for_function("parseFloat(document.querySelector('.traveler').style.getPropertyValue('--lift'))===0")
    x=sprite.evaluate('el=>parseFloat(el.style.left)')
    page.keyboard.press('c')
    page.wait_for_function(pose('roll')+f" && parseFloat(document.querySelector('.traveler').style.left)>{x}+2")
    if output:page.screenshot(path=str(stem)+'-voltereta.png')
    page.wait_for_function("!("+pose('roll')+")")
    page.keyboard.down('a')
    page.wait_for_function("parseFloat(document.querySelector('.traveler').style.left)<7")
    page.keyboard.up('a')
    # Keyboard movement + G opens a station. Mouse controls and service-close
    # callbacks are then checked separately for every other station.
    page.keyboard.down('d')
    page.wait_for_function("document.querySelector('.station.market').hasAttribute('data-near')")
    page.keyboard.up('d')
    page.keyboard.press('g')
    page.locator('.vx-refuge').get_by_role('heading',name='Mercat',exact=True).wait_for()
    page.locator('.vx-refuge').get_by_role('button',name='Torna a la sala').click()
    for name in ['Forja','Mutacions','Relíquies','Plànols']:
        room.get_by_role('button',name=name,exact=True).click()
        panel=page.locator('.vx-refuge')
        panel.get_by_role('heading',name=name,exact=True).wait_for()
        panel.get_by_role('button',name='Torna a la sala').click()
    page.keyboard.press('Escape')
    page.get_by_role('button',name='Continua al refugi').click()
    room.wait_for()
    page.set_viewport_size({'width':390,'height':620})
    check_layout()
    if output:page.screenshot(path=str(stem)+'-narrow.png')
    room.get_by_role('button',name=destination,exact=True).click()
    page.wait_for_function('window.refugeTravel?.includes("mon=")')
    assert room.count()==0
    assert page.evaluate('window.refugeSaves')>=2
    assert not failures,failures
    print('Portal route, six grounded stations, narrow layout, walk + G, jump, landed and dodge, all five service dialogs, Esc and travel verified.')
    browser.close()
