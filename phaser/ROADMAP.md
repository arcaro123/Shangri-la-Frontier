# VORTEX — Pla de migració seqüencial
No substituir main ni modificar altres jocs. Es treballa en ordre, sense aprovacions intermèdies; el desplegament que substitueixi la versió original requereix aprovació de l'usuari.

## Estat a 16/12/2026
| Fase | Estat | Criteri de tancament |
|---|---|---|
| F0 Auditoria | Tancada a nivell d'inventari | Font candidata identificada, hashes, inventari i benchmark de combat. No implica revisió semàntica de cada línia. |
| F1 Arquitectura | Tancada | TypeScript strict, Vite, WebGL, separació de motor i render, tests de motor sense navegador. |
| F2 Prototip | Pendent de prova amb GPU física | Escenari representatiu comparable, proves diferencials, fidelitat gràfica/sonora i benefici de rendiment suficient. |
| F3 Combat | Pendent | Migrar tots els sistemes d'armes, classes, habilitats i modificadors originals amb proves diferencials. |
| F4 Animacions | Pendent | Reutilitzar art i animacions aprovades amb els timings originals. |
| F5 Enemics i guardians | Pendent | Catàleg, IA, patrons, variants i escalat de dificultat complet. |
| F6 Generació del món | Pendent | Mapes, biomes, sales, secrets i exploració. |
| F7 Santuari, història i progressió | Pendent | NPC, diàlegs, decisions, esdeveniments, relíquies i progressió. |
| F8 Interfícies i àudio | Pendent | Menús, HUD, inventaris, música, sons i configuració. |
| F9 Rendiment | Pendent | Campanya completa, càrrega, memòria i objectiu 60 FPS. |
| F10 Desaments | Pendent | Lectura, migració segura, comprovacions i preservació dels desaments originals. |
| F11 Publicació i proves | Pendent | Previsualització separada a GitHub Pages; proves completes, sense substituir main sense validació. |

## Validació de la sala F2

1. [x] **Combat.** S'han comparat els 600 passos de la llavor 31749 amb Pygame/Pygbag. Coincideixen les posicions dels cinc personatges amb tolerància de 0,5 px i la vida, la vida mostrada, els contactes i el dany amb tolerància de 0,001. Tots dos motors registren 8 contactes, 92 de dany i 68,8 de vida final. El primer atac s'inicia al mateix pas que l'entrada, el 30 amb índex d'inici 0. És latència lògica.
2. [x] **Animacions i revisió visual.** 600 de 600 mostres de selecció de fotograma i orientació per al jugador, l'ogre, l'esquelet, l'arquer i el ratpenat. L'arquer es dibuixa durant 309 passos, inclosa la derrota. Després se'n comprova l'absència. La comparació de les captures 90 i 180 a 960 × 540 confirma la ubicació dels actors, els avisos, les ones, la barra de vida i els impactes. Hi ha petites diferències de mostreig dels píxels, text, esvaïment i llum d'impacte. La interfície de campanya, inclosos el minimapa i el progrés, queda per a F8.
3. [x] **Àudio de combat.** Les 64 peticions, els 34 efectes admesos i els 38 canvis de guany coincideixen en la prova determinista. S'exclouen dos sons de recollida de monedes del botí aleatori. Chromium descodifica els 48 OGG originals i es verifica senyal a la sortida de Web Audio després de la interacció. Vegeu [la prova d'àudio](src/audio/README.md).
4. [x] **Comparativa per programari.** S'han superat les 58 proves, la compilació TypeScript/Vite i la comparació dels dos motors. La llum optimitzada manté la mateixa traça de simulació que la llum a freqüència completa.
5. [ ] **GPU física i decisió final.** Cal comprovar la fluïdesa a 60 FPS en un ordinador amb acceleració gràfica. La prova per programari no ho pot establir. F3 continua pendent.

### Mostra local de rendiment

Chromium 156.0.8078.79 en processos separats, SwiftShader, compositor per CPU, àudio silenciat i resolució de 960 × 540. Les mètriques d'interval corresponen als passos 61–600. Les captures s'han obtingut en altres sessions. Pygame dibuixa un fotograma per pas i Phaser pot fer diversos passos de simulació per fotograma. La sala de Phaser reutilitza el fons exportat i un HUD de combat reduït.

| Mesura | Pygame | Phaser |
|---|---:|---:|
| FPS mitjans després del primer segon de simulació | 40,83 | 46,65 |
| Interval P50 | 21,8 ms | 16,4 ms |
| Interval P95 | 33,6 ms | 45,5 ms |
| Interval P99 | 61,1 ms | 61,2 ms |
| Intervals de més de 50 ms | 9 | 6 |
| Intervals de més de 250 ms | 0 | 0 |
| Última mostra PSS dels processos | 724,28 MiB | 486,04 MiB |

En aquesta execució, Phaser ha obtingut un 14,2 % més de FPS i ha utilitzat un 32,9 % menys de memòria PSS. El P95 ha empitjorat i el rellotge de Phaser ha descartat 50 ms en total. Els resultats varien amb la càrrega de la màquina. La freqüència de simulació de 60 Hz per si sola no indica quants fotogrames es presenten per segon.

## Historial de comparatives anteriors

Referència validada anterior: Actions 49795306220, 14 tests; 8/8 contactes, 92/92 dany, 68,8/68,8 vida final. FPS estables (després del primer segon de simulació) 39,51/29,74; PSS final 747,64/387,56 MiB (Pygame/Phaser). SwiftShader per programari; no prova de GPU física. F2 NOT_APPROVED.

## Seguiment visual
Actions 49806937556: compilació correcta, 21 tests superats, 74 primitives ambientals comparades i firstDivergence={} durant els 600 ticks. Captures sincronitzades 90/180 revisades: les poses, HUD i avisos no són encara equivalents, i faltaven números d'impacte. S'han incorporat etiquetes de combat de 0,8 s amb desplaçament de 40 px/s, pool de 32, panell de preparació/recuperació del guardià i indicador de preparació dels enemics. Nova CI pendent. No es declara paritat gràfica ni rendiment suficient; F2 continua en curs. FPS totals del benchmark SwiftShader 38,85/24,44 (Pygame/Phaser).

## Seguiment seqüencial
- F2.1: tancada per a la sala comparativa, no per a tota la campanya.
- F2.2: en curs. Punts d'agafada de les armes i cicles originals de cursa, frenada, gir, salt, aterratge i parpelleig incorporats. El mòdul independent player-motion.ts ha compilat localment amb TypeScript strict i ha superat sis assercions de Node. La integració i els tests de GitHub encara requereixen comprovació. No s'inicia F2.3 fins a revisar la compilació i les captures.
- F2.3: fidelitat sonora pendent. F2.4: rendiment pendent. F2.5: validació final pendent. Les fases F3–F11 no han començat.

## F2.2 — Evidència validada i pas següent
- Actions 49838041373: 49/49 tests, 600/600 fotogrames del guardià (sheet/index/face), firstDivergence={}, firstShownHpDivergence=null. Les quatre discrepàncies de frontera s'han resolt amb el rellotge absolut de canvi d'estat. Aquesta validació correspon només a l'escenari i seqüència comparats.
- Següent subpunt: comparar la selecció real de cel·la del jugador, incloent el fallback de fotogrames transparents, amb diagnòstic de locomoció i atac. Després, enemics normals. No es declara paritat gràfica global.
- Rendiment CI per programari: 46,13 FPS Pygame / 24,76 FPS Phaser; PSS final 724,33/408,77 MiB. No s'ha demostrat el benefici de rendiment ni 60 FPS en GPU real. F2 NOT_APPROVED; main i publicació intactes.

## F2.2 — Jugador validat
Actions 49847542165: 50/50 proves, jugador i guardià 600/600 fotogrames cadascun (sheet/index/face), firstDivergence={}, firstShownHpDivergence=null. L'última diferència del jugador al tick 557 queda resolta amb el rellotge de cursa en coordenades del món. Següent subpunt: registre individual dels fotogrames dibuixats pels enemics normals i comparació amb els selectors TypeScript. Pendent de CI. No implica paritat gràfica completa ni 60 FPS.
