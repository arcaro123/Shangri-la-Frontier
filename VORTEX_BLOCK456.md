# VORTEX · Bloc 4–6 (en desenvolupament)

Base aprovada: 1fba9703. Les dues compilacions del bloc 1–3 han passat. Sense desplegament.

## Primera iteració
Fase 4: galeries superiors opcionals amb dues entrades, plataformes alternades i comprovació prèvia de la geometria. Cap canvi als identificadors de les aparicions prèvies.
Fase 5: arquitectura modular pixel art específica de cada família de biomes, dibuixada darrere de les col·lisions.
Fase 6: recompenses de galeria diferenciades per bioma amb l'actual sistema de plànols i cofres. Encara no és el sistema complet de mutacions i sinergies.

Proves de generació, preservació de les aparicions, i captures reals per a revisió. No es declara acabat el bloc fins a la verificació visual i funcional.

## Segona iteració
- Aïllada la regressió del test dels secrets antics: conserva la comparació exacta de la geometria antiga mentre el nou test comprova les galeries i els identificadors previs.
- Dues peces decoratives de pixel art pròpies, amb materials de cada bioma i motes animades. Afegida comprovació dels identificadors d'armes.

## Tercera iteració · disciplines de l'expedició
- Altar de galeria: tria entre Vigor, Ressonància i Cadència; rangs limitats, una elecció per galeria i sinergies d'equip mixt i combos. Els efectes es calculen en preparar cada atac i no alteren els diccionaris globals d'armes.
- Les eleccions es desen amb l'expedició i desapareixen en començar-ne una de nova. Les ubicacions dels esdeveniments antics es calculen amb els mateixos tiles i spawns previs a la galeria.
- Afegides proves de menú, aplicació a l'arma, recompensa única, càrrega i reinici. Pendent de validació del motor.

## Fase 4 · recorreguts comprovables
- Plataformes contínues a les dues entrades de cada galeria; distància vertical màxima de tres caselles. Permet pujar sense doble salt i baixar amb el control original.
- Prova del controlador real a les dues entrades de cada bioma, en els dos sentits, sense teletransportar el personatge entre plataformes.
- Les proves dels esdeveniments contextuals continuen exigint les ubicacions originals i ara comproven l'altar de galeria separadament.

## Correcció de recorreguts
Es verifica el terra real de cada entrada, inclosos els fossats afegits després de generar els perfils. Es preserven cofres, portes i trampes preexistents. Mostra de 128 mapes, prova horitzontal del controlador i obertura/persistència dels cofres natius. Pendent de superar les proves.

## Accessibilitat i orientació
Senyal físic a la base de les dues entrades i marcador de servei al mapa només quan el jugador ha descobert l'altar; desapareix en reclamar-lo. S'eliminen només les decoracions amb suport perdut en la nova geometria. La validació específica inclou el comportament del marcador.

## Fase 5 · identitat de les galeries
Vuit peces centrals originals, de siluetes diferents: segell d'arrels, engranatge de mina, hivernacle, cascada congelada, geoda, vitrall reial, escut de torre i arxiu submergit. Textura de píxel limitada a les formes pintades, memòria cau i render darrere dels actors. No modifica la geometria validada. Proves de dimensions, diferenciació i captures reals afegides; pendent de verificar aquesta nova iteració.

## Fase 5 · materials i paisatges
Les vuit plataformes tenen materials originals diferenciats (pissarra, metall, arrels, gel, mosaic cristal·lí, cornisa, maçoneria i maó submergit), amb una vora de col·lisió uniforme. Els fons llunyans incorporen siluetes arquitectòniques i naturals específiques de cada bioma. Es conserva la resolució i la geometria. Afegida una làmina dels materials reals i proves de transparència, lectura de les vores i render de tots els nivells. Pendent de CI.

## Fase 6 · llegat i noves disciplines
Base gràfica 4c038c2: proves específiques i globals superades. Afegides les disciplines Bastió (guarda per combo final amb contacte, compartint la recàrrega de mestratge) i Flux (recàrrega de les habilitats després d'un ús confirmat). Es desbloquegen permanentment després de descobrir altars en 2 i 4 biomes diferents. Llegat complet als 8 biomes: 1 fragment únic. Les ofertes queden fixades per expedició/bioma; els rangs tornen a zero en reiniciar. El menú mostra rangs, sinergies actives i progrés permanent. Proves de desbloqueig, idempotència, ofertes, límits i desament afegides. La prova d'habilitat usa el wrapper real amb callback controlat, no una partida completa. Pendent de CI.

## Publicació parcial
La versió 4c038c2, amb les proves globals superades, s'ha incorporat a main amb el pipeline de publicació VORTEX. Les disciplines ampliades encara estan en desenvolupament: corregit un error de salt de línia a l'instal·lador detectat per CI. La publicació efectiva depèn de l'èxit del workflow de Pages.

## Bloc final · primeres correccions 7–9
Els patrons especials dels set guardians reserven la preparació, les pulsacions encadenades i la recuperació: els atacs normals no es poden iniciar simultàniament. La IA de moviment no es bloqueja. Les sinergies de la pantalla de ressonàncies tenen text ajustat a l'espai disponible. La decoració utilitza un índex espacial dels spawns per evitar escanejar tot el nivell a cada consulta, amb prova d'equivalència amb l'algorisme anterior. Pendent de CI; no és encara el bloc final complet.

## Bloc final · informació contextual i renderització
Publicació estable e40a78c confirmada; segona publicació 9793928 iniciada des de la versió 4949ed2 amb proves globals correctes. El següent canvi mostra preparació, pulsació encadenada i recuperació amb informació textual al guardià, afegeix un resum de ressonàncies a la pausa sense moure els botons i indexa els detalls de mur per dibuixar només els visibles conservant-ne l'ordre. Proves de dibuix dels guardians, col·lisions de la interfície i equivalència dels índexs afegides. Pendent de CI.

Correcció de la prova d'indexació: el filtre M8 exclou també escenografia, altars, bancs, portals i trampes. La comparació de referència conserva aquest mateix filtre i només substitueix l'índex de spawns pel recorregut lineal original.
