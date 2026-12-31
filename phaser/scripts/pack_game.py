"""Build the portable version from the exact static web build, without saves."""
import base64
import hashlib
import json
import re
import zipfile
from pathlib import Path


def pack(dist=Path('phaser/dist'), target=Path('phaser-results/VORTEX-Phaser.zip')):
    page = (dist/'index.html').read_text()
    script, = re.findall(r'<script type="module" crossorigin src="([^"]+)"></script>', page)
    entry = dist/script
    page = page.replace(f'<script type="module" crossorigin src="{script}"></script>',
                        '<script src="dades/portada.js"></script>'
                        '<script>if(location.search)document.write(\'<script src="dades/joc.js"><\\/script>\')</script>'
                        '<script defer src="dades/motor.js"></script>')
    title = {'title_art.png', 'menu_rest.png', 'menu_selected.png', 'wordmark.png', 'sound/music_menu.ogg'}
    base = dist/'fixture'
    files = sorted((p.relative_to(base).as_posix(), p) for p in base.rglob('*')
                   if p.is_file() and p.suffix in {'.png', '.json', '.webm', '.ogg'})
    files.extend((p.relative_to(dist).as_posix(), p) for p in sorted((dist/'scene-art').glob('*.webp')))
    assert len(files) > 400
    target.parent.mkdir(exist_ok=True, parents=True)
    with zipfile.ZipFile(target,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=2) as z:
        z.writestr('VORTEX.html', page)
        z.write(entry, 'dades/motor.js')
        z.write('phaser/node_modules/phaser/LICENSE.md', 'dades/PHASER-LICENSE.md')
        z.write('phaser/node_modules/zod/LICENSE', 'dades/ZOD-LICENSE.txt')
        for cover in (True,False):
            with z.open('dades/portada.js' if cover else 'dades/joc.js','w') as bundle:
                bundle.write(b'window.vortexFiles=window.vortexFiles||{};\n')
                for key, file in files:
                    if (key in title or file.suffix=='.json')!=cover:
                        continue
                    bundle.write(b'window.vortexFiles['+json.dumps(key).encode()+b']="')
                    bundle.write(base64.b64encode(file.read_bytes()))
                    bundle.write(b'";\n')
        z.writestr('LLEGEIX-ME.txt', """VORTEX · Phaser | Candidata de combat i exploració

Aquesta còpia de prova és independent del joc publicat.
Les armes tenen gestos i efectes diferents. Les expedicions noves tenen
replans de salt, baixades i passadissos irregulars. Una expedició ja
començada conserva el seu mapa fins que canviïs de bioma.
Als ascensors, prem G per cridar la cabina, espera a la marca
i prem X o Z quan arribi. A dins pots caminar i saltar.
Pots reduir el moviment visual des de les opcions (F2).

Extreu la carpeta sencera i obre VORTEX.html amb Chrome o Edge en un ordinador amb WebGL.
Mantén la carpeta dades al costat de VORTEX.html. Pots jugar sense connexió.

Campanya obre el pròleg. Prem Esc per ometre’l. Al santuari, prem P per començar o Q per visitar els serveis.
Mou-te amb A i D, salta amb espai, esquiva amb C i interactua amb G.
Prem Q per veure les sales explorades. 0 torna a la vista general i 3 et localitza.
Ataca amb J i K o amb els dos botons del ratolí. E i R activen habilitats. Mantén F per curar-te.
Si veus una esquerda lluminosa, acosta-t’hi. A dins, llegeix la pista amb G i activa els segells.
Tria un dels dos pedestals i queda-t’hi quiet fins que s’ompli l’anell.
L’arma triada cau a terra. Prem G per comparar-la amb les teves.
Esc obre la pausa i F2 dona accés a les opcions.

El joc desa la campanya automàticament en aquest navegador. La còpia de
prova és independent de la versió de Tot. Si mors, prem Torna al santuari.
El desament és automàtic; no hi ha cap gestor manual al menú.
""")
    print('Portable build:', len(files), 'assets,', target.stat().st_size, 'bytes', hashlib.sha256(target.read_bytes()).hexdigest())


if __name__=='__main__':
    pack()
