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
1. [ ] Paritat dels contactes del combat: primera divergència a tick 180. La traça de l'execució 49795306220 detecta acceleració prematura de l'arquer a tick 163 (últim pas d'atordiment). Correcció i test de regressió a 9eb29b7e2b53c23b46e2b9879a8a527647669d19 i 787cf7f51b093a0aa0c5512df1b219ee3ddc6670; pendent de CI. No declarar paritat per coincidència de totals.
2. [ ] Revisió visual de les captures reals i l'àudio de la sala. Conservació de recursos i comportaments dinàmics.
3. [ ] Rendiment comparable: mateixa resolució i càrrega; mesurar FPS/percentils/microaturades, memòria i resposta de controls. Diferenciar latència lògica i física. Mesurar en GPU real abans de concloure 60 FPS estables.
4. [ ] Tancar F2 només amb evidències de benefici suficient i comparabilitat. Després començar F3.

Referència validada anterior: Actions 49795306220, 14 tests; 8/8 contactes, 92/92 dany, 68,8/68,8 vida final. FPS estables (després del primer segon de simulació) 39,51/29,74; PSS final 747,64/387,56 MiB (Pygame/Phaser). SwiftShader per programari; no prova de GPU física. F2 NOT_APPROVED.
