# VORTEX — Pla de migració seqüencial
No substituir main ni modificar altres jocs. Es treballa en ordre, sense aprovacions intermèdies; el desplegament que substitueixi la versió original requereix aprovació de l'usuari.

## Estat a 16/12/2026
| Fase | Estat | Criteri de tancament |
|---|---|---|
| F0 Auditoria | Tancada a nivell d'inventari | Font candidata identificada, hashes, inventari i benchmark de combat. No implica revisió semàntica de cada línia. |
| F1 Arquitectura | Tancada | TypeScript strict, Vite, WebGL, separació de motor i render, tests de motor sense navegador. |
| F2 Prototip | En curs | Escenari representatiu comparable, proves diferencials, fidelitat gràfica/sonora i benefici de rendiment suficient. |
| F3 Combat | Pendent | Migrar tots els sistemes d'armes, classes, habilitats i modificadors originals amb proves diferencials. |
| F4 Animacions | Pendent | Reutilitzar art i animacions aprovades amb els timings originals. |
| F5 Enemics i guardians | Pendent | Catàleg, IA, patrons, variants i escalat de dificultat complet. |
| F6 Generació del món | Pendent | Mapes, biomes, sales, secrets i exploració. |
| F7 Santuari, història i progressió | Pendent | NPC, diàlegs, decisions, esdeveniments, relíquies i progressió. |
| F8 Interfícies i àudio | Pendent | Menús, HUD, inventaris, música, sons i configuració. |
| F9 Rendiment | Pendent | Campanya completa, càrrega, memòria i objectiu 60 FPS. |
| F10 Desaments | Pendent | Lectura, migració segura, comprovacions i preservació dels desaments originals. |
| F11 Publicació i proves | Pendent | Previsualització separada a GitHub Pages; proves completes, sense substituir main sense validació. |

## F2 — cua estricta
1. [x] Paritat dels contactes del combat de l'escenari: execució 49800718890 amb correcció de l'atordiment, 14 tests i firstDivergence={} durant els 600 ticks. Comparació x/y amb tolerància 0,5 px i HP/contactes/dany amb tolerància 0,001. El nou test de regressió també passa: execució 49801590855, 15/15 tests i firstDivergence={}.
2. [ ] En curs: revisió visual. Les captures antigues a >=90 no coincideixen temporalment i no són vàlides per comparar poses. Afegides captures congelades a ticks 90 i 180 en sessions separades i a 960×540; validades a 49801590855 i revisades visualment. S'observen diferències de HUD, torxes, barres dels enemics, avisos del guardià, llums i poses. S'han separat les quatre cel·les originals de torxa del fons i portat els indicadors de salut i estat; pendent de nova CI i revisió. El HUD de campanya complet correspon a F8. No barrejar readback de pantalla amb el benchmark. Conservació de recursos i comportaments dinàmics. L'àudio es valida després del punt visual.
3. [ ] Rendiment comparable: mateixa resolució i càrrega; mesurar FPS/percentils/microaturades, memòria i resposta de controls. Diferenciar latència lògica i física. Mesurar en GPU real abans de concloure 60 FPS estables.
4. [ ] Tancar F2 només amb evidències de benefici suficient i comparabilitat. Després començar F3.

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
