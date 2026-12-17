# VORTEX · migració experimental, bloc 0–2
Base immòbil: 6af885aeef09fc68950e85125dc11a7aba9579fd. No és la substitució del joc, ni una versió reduïda presentada com a final. La branca main i els ZIP originals no es modifiquen.

## Prova de rendiment F2

La fase 2 s’ha tancat per a la [sala comparativa](ROADMAP.md#resultat-final-de-f2). Els apartats d'iteracions de més avall conserven resultats històrics.

Per mesurar la GPU de l'ordinador, descarrega l'artefacte **VORTEX-F2** de la migració a GitHub Actions. Extreu el ZIP i obre `VORTEX-F2.html` en un navegador de sobretaula amb acceleració gràfica. Mantén la pestanya visible durant els 600 passos i prem **Descarrega informe JSON**. L'HTML funciona sense connexió i no envia cap dada. El fitxer conté la revisió, el dispositiu que declara WebGL, els intervals de fotograma, el temps descartat i la traça de combat. Si el navegador oculta el dispositiu, l'absència d'un avís de renderització per programari no acredita que s'hagi utilitzat una GPU física.

L'artefacte **phaser-preview-static** és la versió jugable. Amb un servidor estàtic a l'arrel de l'artefacte, obre `index.html` per jugar amb so o `index.html?bench=1&report=1` per executar la prova silenciada.

### Reproducció tècnica

La preparació completa dels ZIP, els pegats i els recursos es troba a [phaser-migration.yml](../.github/workflows/phaser-migration.yml). Després de preparar els dos motors, executa des de l'arrel del repositori les comprovacions següents.

```sh
python phaser/scripts/pack_benchmark.py
python phaser/scripts/check_audio.py
python phaser/scripts/compare_browser.py
python phaser/scripts/check_benchmark.py
```

Per a la comparativa local es pot indicar l'executable amb `VORTEX_CHROMIUM` i activar el compositor per CPU amb `VORTEX_CPU_COMPOSITOR=1`. Els dos motors comparteixen els paràmetres de Chromium. El dispositiu WebGL continua sent SwiftShader. Les regressions de la simulació o de les poses fan fallar la prova. L'informe `phaser-results/comparison.json` separa la paritat mesurada de la sala (`arenaParity`) de la decisió que pot prendre la CI per si sola (`gate`). La CI utilitza SwiftShader i deixa pendent la prova de maquinari. La decisió final de la revisió comprovada consta al pla de migració. La comprovació de l'HTML descarregable desactiva la xarxa i compara els seus 600 passos amb la traça de Phaser.

## Auditoria
- Publicat: a48d32ce4bcb1500e230699558733978ce768830, Actions 49752307377 (success).
- Candidat més recent: 6af885aeef09fc68950e85125dc11a7aba9579fd, Actions 49752436056 i 49752436057 (success): inclou correcció de visibilitat del jugador i totes les millores de combat i rendiment. Els arbres de main i candidat tenen històries diferents perquè les publicacions són commits d'arbres validats.
- La font autoritativa és **els dos ZIP + tots els passos d'instal·lació i de bake del workflow candidat**. No es porta directament un fitxer antic del ZIP. Els hashes ZIP es verifiquen. El workflow experimental replica la preparació completa i exporta l'inventari del Python resultant amb SHA256, classes i funcions, catàleg d'armes, classes, biomes, animacions i hashes d'assets. Aquest inventari és una auditoria mecànica, no una revisió semàntica de cada línia.
- Combat/col·lisions: entities, collision, combat_polish, combat_flow, vortex_motion, impact_polish, weapon_mastery, vortex_gear, vortex_legends.
- Armes/classes: weapons, classes, progression, vortex_attunements, vortex_guild, vortex_refuge.
- Enemics i guardians: entities, bosses, minibosses, enemy_motion, enemy_scale, pack_ai, approved_enemy_roster, exceptional_enemies, vortex_variants, boss_identity, boss_patterns, guardian_challenges.
- Art: sprites, pixel_enemies, player_attack_art, animation_timing, full_enemy_animation, vortex_animation, boss_motion, biome_depth, environment_lighting.
- Món: rooms, maze, levels, map_geometry, map_art, cartography, exploration, rare_landmarks, vortex_routes, vortex_galleries, biome_dynamic.
- Santuari/narrativa: sanctuary, npc_life, narrative, resident_visits, story, encounter_context, expedition_features, vortex_encounters, sanctuary_life_upgrade, vortex_guild, bonds, memories.
- Progressió: relics, legacy, achievements, chronicle, longquest, ascension, vortex_fractures, vortex_refuge.
- Desaments/interfície/àudio: persistence, game, release_polish, interface_theme, field_bestiary, vortex_overview, sound, browser_audio, native_audio.js, main_web.
- La prova anterior al primer bioma tenia 59,97 FPS i 0 intervals >50 ms durant la mostra; **no** és una prova de combat equivalent. No es reutilitza com a prova A/B.

## Arquitectura
Phaser 3 + WebGL obligatori, TypeScript strict i Vite base relativa. Motor independent sense dependència de Phaser: core, physics, player, combat, weapons, enemies, bosses, world. Adaptador de textures a animations/rendering i HUD ui. La resta de dominis tenen fitxer d'abast explícit, sense aparentar que han estat portats. Pas fix de 60 Hz amb interpolació a la freqüència real de render; màxim 5 passos per frame, temps descartat mesurat. El prototip usa el terreny, sprite sheets originals, geometria, dimensions, armes i classes exportats de la versió candidata.

## Sala comparativa
Arena real generada amb llavor 31749 del bioma 0, capità original, esquelet, arquer i ratpenat. Càmera fixada per a la comparació, mateix inici, script d'entrada i equip espasa/arc. Llanca seleccionable manualment al prototip. Pygame executa el seu motor real en un build separat sense desar progrés; Phaser executa un primer model de combat de la sala, **no la IA/combos/col·lisions completes**. El fons i el terreny provenen del dibuix original de la sala. Les torxes, les partícules i la il·luminació es calculen per separat. Els resultats corresponen a aquest escenari concret.
Controls: A/D o fletxes, espai/W salt, C/Shift esquiva, J/K atac; 1 espasa, 2 llança, 3 arc (només manual). R recarrega la sala. Dispositius mòbils bloquejats. No escriu localStorage, no importa ni modifica desaments.
Benchmark: 600 passos de simulació, mateix input tick a tick. Mesura intervals de render, p50/p95/p99/màxim, temps CPU simulació i draw, aturades >50/>250 ms, contactes, dany, temps descartat, heap JS (no és la memòria total de WASM/GPU). Latència hardware no mesurada. Resultats i captures del navegador a l'artefacte de CI. No es confon refresh amb FPS.
Execució: la CI construeix el directori game/ amb el pipeline original, executa export_fixture.py, compila Vite i una variant de benchmark Pygbag. Sense deploy; el directori phaser-preview es genera com artefacte. Fase 11 decidirà desplegament separat, mai substituir main sense aprovació.

## Refinament de la comparativa
Mateixos límits de viewport i resolució de sortida 960×540 (món lògic 640×360); la sala de proves no modifica el generador de campanya. Afegits contactes efectius cos a cos i projectils, comptador de ticks vius i latència lògica del primer input d'atac (no latència física). Cada motor s'executa en una instància Chromium independent; es mesura PSS/RSS de processos i heap JS, no VRAM dedicada. Inventari complet d'assets SHA256 fora de la web estàtica. Es reutilitza també el dibuix original de les armes i la versió d'arc tensat, amb punt d'agafada aproximat per als clips genèrics. La porta de fase 2 continua NOT_APPROVED fins que hi hagi paritat i proves.

## Tercera iteració del bloc 0–2: paritat diferencial
La segona execució 49779883243 va obtenir 46,29/59,98 FPS, P95 34,9/17,2 ms i 6/1 intervals >50 ms (Pygame/Phaser), 960×540 en ambdós casos. PSS de l'última mostra 741,44/369,42 MiB. No equivalència de dany ni IA; porta NOT_APPROVED. La ruta de l'artefacte d'auditoria estava mal indicada; corregida.
- Port del desplaçament físic natiu: resolució de cara més propera, subpassos TILE/4, recuperació d'encaixos, esglaó, plataformes unidireccionals, suport i flags de paret/sostre. El port es comprova amb 1296 passos de Body.move real exportats durant CI.
- Atac abans del moviment, subpassos de 120 Hz durant preparació/contacte i 60 durant recuperació, mateixa finestra, hitbox, dany base i final de combo. 48 traces originals de tres armes, ambdues direccions i quatre freqüències, inclouen llançament d'arc. La prova aïlla la detecció temporal i geomètrica; no cobreix modificadors/impactes complets.
- Esquelet: ossos i resurrecció única; arquer: retirada i fletxa dirigida; hitbox real de jugador, impuls aeri en contacte, resistència temporal a interrupcions. Valors de cooldown/armadura/vulnerabilitat exportats. IA del guardià, navegació completa, render dinàmic i àudio encara parcials. No es declara paritat. S'exporta també una còpia del codi Python muntat (només artefacte d'auditoria) per evitar portar fonts antigues.

## Quarta iteració del bloc 0–2
Tercera execució 49781788464: 54,97/60,23 FPS, 2/0 intervals >50 ms, PSS final 935,57/360 MiB, nou contactes cadascun, vida final 68,8; dany 102/90. Sis tests superats. S'ha recuperat el codi complet muntat de l'auditoria, i es porta el generador de l'Ogre ancestral (escombrades, càrrega, salt amb ones, recuperació i canvi de vulnerabilitat), incloent la capa de temps mínim i el patró de zones de fase 2/3. Les seqüències natives de cada patró a dues vides són el nou oracle de CI, amb condicions de paret/aterratge controlades; no són una prova de paritat del combat sencer. Selecció aleatòria TS reproduïble però no idèntica a Python. Els efectes i animacions del guardià continuen en revisió, i la il·luminació/àudio originals encara no s'han portat. No s'avança a F3–F5 ni es desplega.

## Cinquena iteració del bloc 0–2
Quarta execució 49783497104: 50,93/60,16 FPS, 2/0 intervals >50 ms, PSS final 749,26/370,62 MiB (Pygame/Phaser); 8 tests, 822 ticks de patrons del guardià. Contactes 9/7 i dany 102/76: no paritat global. S'exporta el fons original abans de la multiplicació i el mapa estàtic de llum natiu (160×90, qualitat adaptativa baixa), sense cremar-hi la llum mòbil del jugador. Les màscares originals de glow s'apliquen a una textura de llum de mida reduïda i amb blending WebGL; llum del jugador i impactes mòbils, sense substituir art. La resta de decoració segueix estàtica. Es copien els OGG originals de 13 esdeveniments i dues pistes, amb prioritats, guanys, cooldowns, exclusió de canals i canvi contextual; desbloqueig per interacció. Les proves de rendiment continuen amb àudio silenciat en ambdós motors. L'àudio manual i la llum requereixen comprovació real. Porta de F2 continua NOT_APPROVED; sense deploy.

## Seguiment de paritat i rendiment
Les execucions 49789151687 i 49789220248 han confirmat que limitar les pujades de la textura de llum no modifica la simulació: les 600 traces de Phaser són idèntiques entre modes. Primera comparativa: 48,65/50,48 FPS (llum completa/optimitzada), 437/237 actualitzacions; segona: 28,57/29,01 FPS. Rendiment variable amb Chromium/SwiftShader; no demostra 60 FPS estables. L'execució 49789629610, amb 9 tests superats, encara no té paritat (9/5 contactes, 102/56 dany i 68,8/31,6 HP final, Pygame/Phaser). El primer dany divergent és una zona temporal de l'Ogre al tick 102, amb patrons diferents pels RNG. Ara l'escenari experimental aïlla la selecció ponderada del boss amb el mateix flux LCG que TS; no força resultats ni altera la campanya publicada. S'ha portat el planificador de persecució de plataformes de pack_ai, amb còpies de simulació, pressupost d'una cerca per tick, i ordre de contactes després de projectils i zones. No es declara paritat de comportament social ni de campanya. Nous tests de persecució pendents de verificació. Porta F2 NOT_APPROVED; sense desplegar.
