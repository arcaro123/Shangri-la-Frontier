"""Build and smoke-test the Phaser edition alongside the existing Pages game."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import shutil
import subprocess
import threading

SOURCE = Path(__file__).resolve().parents[1]
PHASER = SOURCE / 'phaser'


def publish(root, revision):
    # The legacy Pages job has already unpacked, patched and built this game.
    game = root.resolve().parents[1]
    fixture = PHASER / 'public' / 'fixture'
    subprocess.run(['python', 'phaser/scripts/export_fixture.py', str(game), str(fixture)],
                   cwd=SOURCE, check=True, timeout=360)
    subprocess.run(['npm', 'install', '--no-package-lock', '--no-audit', '--no-fund'],
                   cwd=PHASER, check=True, timeout=150)
    # Run the long portal traversal batch on its own so its simulation does
    # not compete with the other map generators for worker updates.
    subprocess.run(['npm', 'test', '--', '--pool=threads', '--minWorkers', '1', '--maxWorkers', '1',
                    'tests/traversal.test.ts'], cwd=PHASER, check=True, timeout=480)
    # The armory and transition tests require the real portal.
    subprocess.run(['npm', 'test', '--', '--pool=threads', '--minWorkers', '1', '--maxWorkers', '2',
                    'tests/two-maps.test.ts', 'tests/biome-identity.test.ts', 'tests/layout-snapshot.test.ts',
                    'tests/boss-progression.test.ts', 'tests/boss-body.test.ts', 'tests/boss-cels.test.ts', 'tests/final-bosses.test.ts', 'tests/exit-key.test.ts', 'tests/biome-hazards.test.ts', 'tests/combat-rooms.test.ts', 'tests/weapon-loot.test.ts',
                    'tests/field-visuals.test.ts', 'tests/terrain-backdrop.test.ts', 'tests/secret-rooms.test.ts', 'tests/chart.test.ts', 'tests/preferences.test.ts',
                    'tests/bestiary-record.test.ts', 'tests/neutral-territory.test.ts', 'tests/armory.test.ts', 'tests/residents.test.ts',
                    'tests/living-scenery.test.ts', 'tests/biome-ambience.test.ts', 'tests/ceiling-detail.test.ts', 'tests/biome-decor.test.ts', 'tests/story-scenery.test.ts', 'tests/scenery-craft.test.ts', 'tests/scenery-spacing.test.ts', 'tests/scenery-contact.test.ts', 'tests/fortress-masonry.test.ts', 'tests/inlaid-scenery.test.ts', 'tests/decor-readability.test.ts', 'tests/scene-engraving.test.ts', 'tests/ember-orb.test.ts', 'tests/storm-needle.test.ts', 'tests/refuge-transition.test.ts', 'tests/guardian-loot.test.ts', 'tests/secret-stonework.test.ts', 'tests/adaptive-bosses.test.ts', 'tests/boss-render-motion.test.ts', 'tests/sanctuary-condition.test.ts', 'tests/thrown-dagger.test.ts', 'tests/route-scenes.test.ts', 'tests/player-attack-flow.test.ts', 'tests/background-anchors.test.ts', 'tests/crystal-pressure.test.ts',
                    'tests/scene-art.test.ts', 'tests/enemy-performance.test.ts', 'tests/vista-materials.test.ts', 'tests/guardian-performance.test.ts', 'tests/material-impact.test.ts',
                    'tests/combat-input.test.ts', 'tests/campaign-cues.test.ts', 'tests/mobility-feel.test.ts', 'tests/legacy.test.ts',
                    'tests/chest-choice.test.ts', 'tests/weapon-metrics.test.ts', 'tests/weapon-portrait.test.ts', 'tests/black-sun.test.ts', 'tests/refuge-motion.test.ts', 'tests/erase-campaign.test.ts', 'tests/field-tactics.test.ts', 'tests/free-expedition.test.ts', 'tests/boss-platforms.test.ts', 'tests/hazard-clearance.test.ts', 'tests/pitfalls.test.ts', 'tests/sites.test.ts'], cwd=PHASER, check=True, timeout=240)
    subprocess.run(['npm', 'run', 'build'], cwd=PHASER, check=True, timeout=120, env={**os.environ, 'VITE_VORTEX_LAB': '0'})
    # Both the HTTPS shortcut and the public build are separate from the owner site.
    dist = PHASER / 'dist'
    for bundle in (dist / 'assets').glob('*.js'):
        code = bundle.read_text(encoding='utf-8')
        if any(marker in code for marker in ('Laboratori de Vortex', 'Panell d’administració',
                                              'vx.owner-web.unlocked', 'vx-laboratori')):
            raise RuntimeError('Private workbench in the public build')
    # Serve resources as separate lazy-loaded files. Do not copy debug maps,
    # audit traces or original source-game saves into the public site.
    target = root / 'phaser'
    shutil.copytree(dist, target, ignore=shutil.ignore_patterns('*.map'))
    (target / 'version.txt').write_text(revision + '\n', encoding='utf-8')
    smoke(root)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def smoke(root):
    from playwright.sync_api import sync_playwright
    handler = functools.partial(Quiet, directory=str(root.resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/phaser/'
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                headless=True, executable_path=os.environ.get('VORTEX_CHROMIUM'),
                args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1360, 'height': 768})
            page.set_default_timeout(30000)
            failures = []
            page.on('pageerror', lambda e: failures.append(str(e)))
            page.on('response', lambda r: failures.append(f'{r.status}: {r.url}') if r.status >= 400 else None)
            lab_url = 'https://vortex-laboratori-arnau.umberbow256.chatgpt.site/'
            page.context.route(lab_url, lambda route: route.fulfill(status=200, body='Owner lab test stub'))

            def no_lab_or_arena():
                assert page.get_by_role('link', name='Laboratori privat', exact=True).count() == 0
                assert page.get_by_role('button', name='Sala de combat', exact=True).count() == 0

            page.goto(url)
            no_lab_or_arena()
            assert page.locator('#vortex-loading').is_hidden()

            # A reset needs confirmation and affects only campaign keys.
            campaign_key = 'vortex.phaser.campaign.v1'
            free_key = 'vortex.phaser.free.v1'
            page.evaluate("""({c,f})=>{localStorage.setItem(c,'campaign');localStorage.setItem(c+'.previous','backup');localStorage.setItem(f,'free')}""", {'c':campaign_key, 'f':free_key})
            page.get_by_role('button', name='Opcions', exact=True).click()
            page.get_by_role('button', name='Partida', exact=True).click()
            page.get_by_role('button', name='Esborra la partida', exact=True).click()
            assert page.evaluate("document.activeElement?.textContent") == 'No, conserva-la'
            page.get_by_role('button', name='No, conserva-la', exact=True).click()
            assert page.evaluate("(c)=>localStorage.getItem(c)", campaign_key) == 'campaign'
            page.get_by_role('button', name='Esborra la partida', exact=True).click()
            with page.expect_navigation():
                page.get_by_role('button', name='Sí, esborra la campanya', exact=True).click()
            assert page.evaluate("(c)=>localStorage.getItem(c)===null&&localStorage.getItem(c+'.previous')===null", campaign_key)
            assert page.evaluate("(f)=>localStorage.getItem(f)", free_key) == 'free'
            page.evaluate("(f)=>localStorage.removeItem(f)", free_key)

            def check_loading(route):
                try:
                    assert page.locator('#vortex-loading').is_visible()
                    assert page.locator('#vortex-loading-stage').text_content() == 'Carregant els recursos…'
                except AssertionError as error:
                    failures.append(f'Loading screen: {error or "unexpected state"}')
                finally:
                    route.continue_()

            page.route('**/fixture/fixture.json', check_loading, times=1)
            page.goto(url+'?mon=0')
            page.wait_for_function('window.vortexPreview?.tick>15')
            page.locator('#vortex-loading').wait_for(state='hidden')
            page.keyboard.press('Escape')
            no_lab_or_arena()
            page.keyboard.press('Escape')
            page.get_by_role('dialog').wait_for(state='hidden')
            with page.expect_popup() as popup:
                page.keyboard.press('NumpadMultiply')
            popup.value.wait_for_url(lab_url)
            popup.value.close()
            page.keyboard.press('q')
            page.get_by_label('Mapa del bioma', exact=True).select_option('2')
            page.get_by_role('button', name='Explora', exact=True).click()
            page.wait_for_url('**tracat=2')
            page.wait_for_function('window.vortexPreview?.tick>15')
            page.keyboard.press('q')
            page.get_by_text('Vortex · Cartografia · Mapa 2', exact=True).wait_for()
            page.get_by_label('Bioma', exact=True).select_option('3')
            page.get_by_label('Mapa del bioma', exact=True).select_option('1')
            page.get_by_role('button', name='Explora', exact=True).click()
            page.wait_for_url('**mon=3**')
            page.wait_for_function('window.vortexPreview?.tick>15')
            page.keyboard.press('q')
            page.get_by_role('heading', name='Les Coves de Gel', exact=True).wait_for()
            no_lab_or_arena()

            page.goto(url)
            page.evaluate("() => { crypto.getRandomValues = a => { a[0]=31749; return a }; }")
            page.add_init_script("crypto.getRandomValues = a => { a[0]=31749; return a };")
            page.evaluate("(c)=>localStorage.setItem(c,'unchanged campaign')", campaign_key)
            page.get_by_role('button', name='Expedició lliure', exact=True).click()
            page.get_by_role('button', name='Tria la classe i comença', exact=True).click()
            for cls in ('Espadatxí', 'Tanc', 'Arquer'):
                assert page.get_by_role('button', name='Juga amb '+cls, exact=True).is_visible()
            page.get_by_role('button', name='Juga amb Tanc', exact=True).click()
            page.wait_for_url(lambda u: 'lliure=1' in u and 'classe=tanc' in u)
            page.wait_for_function('window.vortexPreview?.tick>15', timeout=65000)
            assert page.evaluate("(c)=>localStorage.getItem(c)", campaign_key) == 'unchanged campaign'
            page.goto(url)
            page.get_by_role('button', name='Expedició lliure', exact=True).click()
            page.get_by_role('button', name='Continua l’expedició lliure', exact=True).click()
            page.wait_for_function('window.vortexPreview?.tick>15', timeout=65000)
            assert 'classe=tanc' in page.url
            assert not failures, failures
            browser.close()
        server.shutdown()
    print('Phaser Pages smoke: title, campaign reset, hidden lab shortcut, maps and separate free saves passed.')
