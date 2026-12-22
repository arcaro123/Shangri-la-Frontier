"""Use an isolated browser profile and synthetic Pygame saves only."""
import functools
import json
from pathlib import Path
import threading
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from check_audio import Handler

KEY = 'vortex.phaser.campaign.v1'


def verify(url):
    data = json.loads(Path('phaser/phaser-audit/save-samples.json').read_text())[2]
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, args=[
            '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 960, 'height': 540})
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.set_default_timeout(30000)

        def ready():
            page.wait_for_function('window.vortexPreview?.tick>10', timeout=60000)
            assert not errors, errors

        def click(text):
            page.get_by_role('button', name=text, exact=True).click()

        def value():
            return page.evaluate('key=>JSON.parse(localStorage.getItem(key))', KEY)

        def upload(name, obj):
            return dict(name=name, mimeType='application/json', buffer=json.dumps(obj).encode())

        page.goto(url)
        page.evaluate('''() => {
          localStorage.setItem("meta.json","reference-profile");
          localStorage.setItem("savegame_arquitectura.json","reference-run");
        }''')
        click('Campanya')
        page.locator('.chronicle').wait_for(timeout=60000)
        page.keyboard.press('Escape')
        ready()
        assert value()['home']['intro']
        page.keyboard.press('m')
        click('Habitants')
        page.get_by_role('button', name='Parla', exact=True).first.click()
        click('Escolta la seva història')
        page.keyboard.press('Escape')
        page.locator('.vx-guild').wait_for(state='detached')
        assert value()['home']['stories']['iora'] == 1
        page.keyboard.press('p')
        page.locator('.vx-guild input').fill('415')
        click('Comença →')
        page.wait_for_url('**/*mon=0*')
        ready()
        assert value()['run']['level'] == 0
        page.reload()
        ready()
        assert value()['home']['seed'] == 415
        assert value()['trust']['iora'] == 1
        page.keyboard.press('Escape')
        click('Desaments')
        with page.expect_download() as info:
            click('Exporta la partida')
        copy = json.loads(info.value.path().read_text())
        assert copy['home']['seed'] == 415 and copy['run']['level'] == 0
        picker = page.get_by_label('Fitxers de partida')
        current = value()
        picker.set_input_files(upload('wrong.json', {'version': 999}))
        page.locator('[role=status]', has_text='No s’ha pogut validar').wait_for()
        assert value() == current
        picker.set_input_files([upload('meta.json', data['profile']), upload('savegame_arquitectura.json', data['run'])])
        confirm = page.get_by_role('button', name='Confirma la importació')
        confirm.wait_for()
        assert value() == current
        confirm.click()
        page.wait_for_url('**/*mon=2*')
        ready()
        assert value()['home']['role'] == 'tanc'
        assert value()['run']['bench'] == data['run']['bench'][1:]
        assert value()['cells'] == 82 and value()['fragments'] == 19
        page.keyboard.press('Escape')
        click('Desaments')
        click('Abans de la importació')
        confirm.click()
        page.wait_for_url('**/*mon=0*')
        ready()
        assert value()['home']['seed'] == 415 and value()['trust']['iora'] == 1
        assert page.evaluate('localStorage.getItem("meta.json")') == 'reference-profile'
        assert page.evaluate('localStorage.getItem("savegame_arquitectura.json")') == 'reference-run'
        assert not errors, errors
        print('Saves: profile, reload, expedition, export, rejected file, native pair, confirmation and rollback passed')
        browser.close()


if __name__ == '__main__':
    handler = functools.partial(Handler, directory=str(Path('phaser/dist').resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            verify(f'http://127.0.0.1:{server.server_port}/')
        finally:
            server.shutdown()
