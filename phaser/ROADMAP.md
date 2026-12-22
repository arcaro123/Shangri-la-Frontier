# VORTEX — Pla de migració seqüencial
No substituir main ni modificar altres jocs. Es treballa en ordre, sense aprovacions intermèdies; el desplegament que substitueixi la versió original requereix aprovació de l'usuari.

## Estat de la migració
| Fase | Estat | Criteri de tancament |
|---|---|---|
| F0 Auditoria | Tancada a nivell d'inventari | Font candidata identificada, hashes, inventari i benchmark de combat. No implica revisió semàntica de cada línia. |
| F1 Arquitectura | Tancada | TypeScript strict, Vite, WebGL, separació de motor i render, tests de motor sense navegador. |
| F2 Prototip | Tancada a la sala comparativa | Escenari representatiu comparable, proves diferencials, fidelitat gràfica/sonora i benefici de rendiment suficient. |
| F3 Combat | Implementada i provada a la sala | Migrar tots els sistemes d'armes, classes, habilitats i modificadors originals amb proves diferencials. |
| F4 Animacions | Implementada i provada per als personatges | Reutilitzar art i animacions aprovades amb els timings originals. |
| F5 Enemics i guardians | Implementada i provada a la sala | 10 espècies, 8 guardians, IA, patrons, variants i dificultat del combat. |
| F6 Generació del món | Implementada i provada als vuit biomes | Generació per llavor, biomes, sales, secrets i exploració. |
| F7 Santuari, història i progressió | Implementada amb proves de recorregut i regles | Santuari, expedicions, missions, decisions i quatre finals. |
| F8 Interfícies i àudio | Implementada i provada a Chromium | Portada, HUD, minimapa, inventaris, música, sons i configuració. |
| F9 Rendiment | Mode de fluïdesa implementat | Vuit biomes mesurats en Chromium. Queda per verificar el rendiment sostingut de campanya en maquinari físic. |
| F10 Desaments | Implementada i provada amb còpies de prova | Continuació, exportació, importació manual i restauració. Els originals es conserven. |
| F11 Publicació i proves | Candidata separada | Previsualització privada i descàrrega portable. Substitució de GitHub Pages pendent de validació del jugador. |

## Distribució F11

La branca de migració compila el joc web i el ZIP portable i els comprova en perfils nous de Chromium. La prova sense connexió obre la portada, reprodueix el pròleg, entra al santuari, comença una expedició, obre el mapa i recarrega la partida. També verifica el retorn al santuari i la sala de pràctica. Consulta les [instruccions de descàrrega](README.md#juga-sense-connexió).

El repositori té un únic desplegament de GitHub Pages, vinculat a `main`. El flux de comprovació de Phaser utilitza permisos de lectura i publica artefactes de prova. No executa el desplegament oficial. La validació del jugador continua pendent abans de substituir l’edició publicada.

## Desaments F10

Les proves obren vuit partides generades pel serialitzador de Pygame i comproven la classe, la vida, les cel·les, l’equipament, els fragments i la posició de la foguera. Vuit recorreguts de desament i reobertura de Phaser verifiquen el mapa, les baixes, les troballes i les trobades. També es comproven versions desconegudes, fitxers malformats, dues pestanyes i manca d’espai. Vegeu [què es recupera de cada format](src/saves/README.md).

## Rendiment F9

Mesura local a 640 × 360 amb SwiftShader i el compositor per CPU. La prova entra amb la llavor 31749, espera 60 passos i manté D i J durant quatre segons. Es compten fotogrames presentats al bucle del navegador. La mitjana de les vuit mostres és de 59,30 FPS. La càrrega inclou les descàrregues des del servidor local. La memòria PSS inclou els processos del navegador i es mesura després de cada tram dins de la mateixa sessió.

| Bioma | Càrrega en ms | FPS | P95 en ms | Intervals de més de 50 ms | PSS en MiB |
|---|---:|---:|---:|---:|---:|
| 0 | 1444 | 57,53 | 19,6 | 2 | 557,3 |
| 1 | 1442 | 59,26 | 18 | 1 | 724,4 |
| 2 | 1083 | 60,01 | 18,0 | 0 | 686,8 |
| 3 | 1061 | 59,25 | 18,7 | 0 | 701,7 |
| 4 | 1205 | 59,26 | 18,6 | 1 | 721,7 |
| 6 | 1062 | 59,52 | 17,9 | 0 | 753,4 |
| 7 | 1216 | 59,76 | 18,2 | 0 | 785,7 |
| 5 | 1711 | 59,77 | 18,0 | 0 | 892,5 |

A 960 × 540 amb les tres capes de paral·laxi, abans d’optimitzar, els biomes 0, 3 i 5 donaven 20,68, 23,20 i 22,94 FPS a la mateixa màquina. El mode de fluïdesa combina les tres capes i evita la boira i la vinyeta. Els dos modes mantenen la simulació a 60 Hz. S’han conservat les animacions dels reforços i les emboscades en limitar la càrrega de recursos als necessaris de cada zona.

### Travessia llarga a WebGL

En la primera travessia completa de la revisió F9 es van reproduir els controls del Tanc de `traversal.test.ts` a Chromium a 640 × 360 amb SwiftShader, llavor 31749 i armes llegendàries. Es van obrir els quatre refugis, aplicar tres mutacions i una relíquia i arribar al portal final. La mostra va incloure 30.890 passos de joc. La mesura de fotogrames omet els menús i el primer segon de cada bioma. Hi havia altres tasques de compilació i proves actives durant part del recorregut.

| Bioma | Fotogrames | FPS | P95 en ms | PSS en MiB |
|---|---:|---:|---:|---:|
| Profunditats | 4.807 | 59,34 | 17,8 | 618 |
| Mines | 4.769 | 57,55 | 19,4 | 836 |
| Gel | 5.990 | 57,42 | 19,5 | 761 |
| Fortalesa | 4.700 | 53,81 | 37,4 | 804 |
| Camí cap a la Llum | 7.417 | 47,86 | 48,1 | 956 |

La mitjana conjunta de 54,22 FPS en 510,5 segons indica que en aquesta màquina el rendiment durant el recorregut complet queda per sota de les mostres curtes. La prova de GPU física de F2 només cobreix la sala fixa.

## Interfícies i àudio F8

El joc reutilitza la portada i els menús de selecció originals. Es comproven el canvi de tecla del mapa, el volum en recarregar, les opcions, la pausa, el bestiari, els duels i el recorregut del santuari. La prova d’àudio comprova 145 fitxers OGG amb Web Audio i detecta senyal a la sortida. L’ambient del pròleg es reprodueix a part, subjecte a les restriccions d’inici automàtic del navegador.

## Progressió F7

La [primera part de F7](README.md#expedicions-i-refugis-de-f7) connecta els biomes durant una expedició. El jugador manté les decisions i les recompenses quan passa pels portals. La campanya comença amb vuit armes desbloquejades. En tornar al santuari es conserven els coneixements, la confiança, els fragments i les troballes. Les proves dels quatre finals parteixen d’estats construïts. Les tres travessies llargues comproven la navegació en mode de pràctica.

La versió web agrupa els viatgers al santuari, simplifica la recollida de cel·les i els plànols dels guardians i presenta els diàlegs en HTML. El pròleg s’exporta a 20 FPS amb subtítols independents. Les sales de fons utilitzen les quatre etapes de restauració del joc original.

| Prova | Cobertura |
|---|---|
| Trobades | 20 situacions, dues opcions per situació i dos estats de vida, flascons i cel·les. Es comparen 80 resultats amb les funcions del joc original. |
| Mercat | 64 inventaris de tres armes amb qualitat, preu i modificadors. Quatre llavors, vuit biomes i dues tandes d’ofertes. |
| Refugi | Compres, recuperació d’armes, forja, descomptes, encàrrecs, nou mutacions, set relíquies i cinc disciplines. |
| Continuïtat | Tres expedicions de cinc biomes amb el Tanc i equipament llegendari. Travessen les Profunditats, les Mines, les Coves de Gel, la Fortalesa i el Camí cap a la Llum. |
| Navegador | La llavor 415 permet arribar caminant a la cartògrafa. Es prova el rebuig per manca de cel·les, la tria amb teclat i la represa del joc. |

## Exploració F6

La [validació de F6](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/50407710012) va superar les 826 proves, les comprovacions de navegador i la comparació dels motors.

La [primera versió jugable](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/50355437576) va superar 698 proves amb 24 mapes preparats. Ara el navegador [genera el món en TypeScript](README.md#exploració-f6) amb les regles de la versió original i la llavor que escull el jugador. Els mapes de Python es queden a `phaser-audit/world` per a les proves. La sala de pràctica i la comparació de F2 funcionen sense descarregar les regles ni l’art del món.

La prova diferencial compara els mapes sencers amb `levels.build_level` per a una primera visita. Són 88 casos, onze llavors per cadascun dels vuit biomes. Inclouen el terreny, les connexions, les galeries, les cambres vigilades, les variants excepcionals dels enemics, les reserves, les trampes, els objectes, les recompenses i la decoració. Les llavors 4, 10, 17 i 40 permeten provar els quatre llocs excepcionals.

La taula resumeix els 24 mapes de recorregut de les llavors 31749, 31750 i 31751.

| Comprovació | Abast |
|---|---|
| Connexions | 423 punts de ruta i 584 punts d’interès accessibles al model geomètric, inclosos 24 portals |
| Desplaçaments | 114 ascensors i escales amb 321 parades. Durant el desenvolupament s’han comparat 414 trajectes entre parades adjacents en tots dos sentits |
| Combat | 1.043 enemics inicials, 24 emboscades, 27 trobades amb guardians i 360 trampes als 24 mapes |
| Exploració | 293 cofres, 48 fogueres, 24 passadissos secrets i vuit enigmes. Els cicles de les reserves es proven amb les fractures 0 i 4 |
| Navegador | Entrada des de la sala, pausa i represa del mapa, zoom, canvi de bioma i llavor, càrrega de l’exterior i retorn a la sala |

La prova `traversal.test.ts` juga els 24 recorreguts des del punt de partida fins al portal. Utilitza la classe Tanc, equipament llegendari i els controls de moviment, combat i interacció. Les visites són independents. La prova comprova que es pot passar pels ascensors, derrotar els guardians i sortir amb vida. L’equilibri de la dificultat amb l’equip inicial queda fora d’aquesta prova.

Les proves d’interacció situen el jugador als punts d’interès per aïllar els efectes dels monòlits, les vagonetes, les recompenses d’emboscada, els altars i la restauració dels llocs excepcionals. La generació reserva espai per als personatges de la història. La progressió entre visites i els desaments corresponen a F7 i F10.

## Enemics F5

La [validació de F5](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/50250444874) va superar les 604 proves, les comprovacions del navegador i la comparació dels dos motors.

L’opció [Lluita](README.md#duels-de-la-fase-5) del bestiari permet practicar contra les 10 espècies normals. S’han exportat 62 perfils de nivell 0 amb les mides, la vida, el dany, l’armadura i les col·lisions dels constructors originals. Es poden provar també les tres variants excepcionals i les quatre d’ascensió. Els combats poden incloure un segon enemic per comprovar la coordinació.

| Prova amb el codi original | Mostres | Comportaments observats |
|---|---:|---|
| Gòlem, ogre i minotaure | 1.408 | Onades, salts, càrregues, impactes, protecció i recuperació |
| Cavaller i mag | 956 | Gir, bloqueig, encanteris, teletransport, curació i interrupció |
| Aranya i llimac | 813 | Caigudes, salts, contacte i aterratge. Hi ha sis casos addicionals de divisió |

Aquestes comparacions aïllen decisions de la IA. La sala de referència manté l’esquelet, l’arquer, el ratpenat i l’Ogre ancestral. Les proves de la sala i dels duels comproven també la integració amb la física, els estats i els recursos carregats.

La [validació dels duels de criatures](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/50187561280) va superar les 435 proves i la comparació dels motors. La [validació amb els guardians](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/50249720238) va superar les 592 proves i les comprovacions de navegador. Els vuit guardians es poden combatre en una sala de 640 × 360 sense plataformes. La Reina aranya i la Maga arcana poden invocar reforços. Quan mor el guardià desapareixen les seves invocacions, els projectils hostils i els atacs d’àrea pendents.

| Prova de guardians | Abast |
|---|---|
| Ogre ancestral | 6 seqüències independents de càrrega, salt i escombrada |
| Altres set guardians | 25 atacs en 3 fases. Els 75 casos cobreixen 10.753 passos i 657 punts de comparació amb Pygame |
| Atacs d’àrea dels set guardians | 1.596 mostres de les fractures 0 i 5 amb avisos, encadenaments, impactes i recuperacions |
| Integració | 24 simulacions dels vuit guardians en les tres fases amb comprovacions de les animacions i la derrota |

Per comparar un atac aïllat es reprodueixen les decisions aleatòries de Pygame. Durant el joc TypeScript utilitza un generador propi amb llavor i pot canviar l’ordre dels atacs. La sala de pràctica no representa la geografia ni la progressió de cada trobada de campanya.

La [dificultat dels duels](README.md#dificultat-dels-duels) es compara amb 3.840 casos natius. Per cada bioma i acte hi ha vuit configuracions de dificultat i 30 perfils de combat. S’hi comproven la vida, el dany, el contacte, la recuperació dels atacs i els flascons. Les proves d’integració cobreixen també els reforços, les invocacions, la divisió del llimac i els llindars de vida dels guardians. La distribució dels enemics, les emboscades i les zones dinàmiques queden per a F6. Els desbloquejos i les recompenses corresponen a F7.

## Animacions F4

La [validació de F4](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/50186385409) va superar les 365 proves i les comprovacions de navegador. Els selectors de fotogrames comparteixen el rellotge de simulació amb el combat. El [bestiari de proves](README.md#bestiari-i-animacions-f4) permet veure els 18 personatges aprovats sense canviar la partida. L’exportador comprova les dimensions dels fulls i en registra els hashes. La sala descarrega els recursos de la fitxa seleccionada quan s’obre el bestiari.

| Mostres del motor de referència | Quantitat | Comparació |
|---|---:|---|
| Jugador | 14.677 | 442 seqüències amb cos, orientació, arma, punt d’agafada, rotació i visibilitat |
| Enemics | 3.752 | Fotograma, orientació i opacitat dels 54 fulls de les 10 espècies |
| Guardians | 3.370 | Selecció de fotogrames i capes, incloses les transicions del Drac i del Rei |

Les proves de F4 comparen dades de dibuix amb estats controlats. Les accions de mostra del bestiari són seqüències preparades. Els patrons de combat, les decisions de la IA i l’aparició de variants a la campanya corresponen a F5 i F6. Els gestos de diàleg estan disponibles per a F7.

## Combat F3

La [validació de F3](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/50128808200) va superar les 298 proves i la comparació dels motors. El motor de combat permet jugar amb totes les armes, classes i habilitats exportades. El selector i els controls es documenten a [Sala de combat F3](README.md#sala-de-combat-f3). Les proves de l’exportació executen les rutines de Pygame abans de comparar els resultats amb TypeScript.

| Prova diferencial | Casos | Què es compara |
|---|---:|---|
| Atacs | 420 | Durada, trajectòria de l’estocada, àrea d’impacte, dany, sons, guarda, càrregues i llançament |
| Habilitats | 14 | Les dues ranures de cada classe, repetició durant la recàrrega, bombes, trampes, curació, protecció i fum |
| Modificadors | 154 | Preparació, gravats, mestratge, qualitat, efectes llegendaris, atributs condicionals, ressonàncies, mutacions, gremis i impactes |

Les proves específiques comproven també l’esquiva, el cop aeri, els flascons, les resistències, els efectes de gel i verí i les recompenses de les baixes. Els modificadors d’expedició s’apliquen a partir de dades de combat. La generació del botí, l’adquisició dels avantatges, la persistència i la resta de la campanya queden per a les seves fases. La mesura de GPU de F2 correspon exclusivament a la revisió comprovada.

## Validació de la sala F2

1. [x] **Combat.** S'han comparat els 600 passos de la llavor 31749 amb Pygame/Pygbag. Coincideixen les posicions dels cinc personatges amb tolerància de 0,5 px i la vida, la vida mostrada, els contactes i el dany amb tolerància de 0,001. Tots dos motors registren 8 contactes, 92 de dany i 68,8 de vida final. El primer atac s'inicia al mateix pas que l'entrada, el 30 amb índex d'inici 0. És latència lògica.
2. [x] **Animacions i revisió visual.** 600 de 600 mostres de selecció de fotograma i orientació per al jugador, l'ogre, l'esquelet, l'arquer i el ratpenat. L'arquer es dibuixa durant 309 passos, inclosa la derrota. Després se'n comprova l'absència. La comparació de les captures 90 i 180 a 960 × 540 confirma la ubicació dels actors, els avisos, les ones, la barra de vida i els impactes. Hi ha petites diferències de mostreig dels píxels, text, esvaïment i llum d'impacte. La interfície de campanya, inclosos el minimapa i el progrés, queda per a F8.
3. [x] **Àudio de combat.** Les 64 peticions, els 34 efectes admesos i els 38 canvis de guany coincideixen en la prova determinista. S'exclouen dos sons de recollida de monedes del botí aleatori. Chromium descodifica els 48 OGG originals i es verifica senyal a la sortida de Web Audio després de la interacció. Vegeu [la prova d'àudio](src/audio/README.md).
4. [x] **Comparativa per programari.** S'han superat les 58 proves, la compilació TypeScript/Vite i la comparació dels dos motors. La llum optimitzada manté la mateixa traça de simulació que la llum a freqüència completa.
5. [x] **GPU física i decisió final.** La sala assoleix l’objectiu de 60 FPS en el tram estable de la prova amb acceleració gràfica. La paritat del combat, les proves d’àudio, la revisió visual i la comparació dels dos motors justifiquen continuar amb F3.

### Resultat final de F2

La revisió [4106632](https://github.com/arcaro123/Shangri-la-Frontier/commit/410663286f99fea957f12fb904cce7d21b9b663f) va superar les 58 proves a [GitHub Actions](https://github.com/arcaro123/Shangri-la-Frontier/actions/runs/49864999606). La comparació en Chromium amb SwiftShader, amb la mateixa entrada i a 960 × 540, va donar els resultats següents.

| Mesura de la comparativa de CI | Pygame | Phaser |
|---|---:|---:|
| FPS durant tota la prova | 40,56 | 59,16 |
| FPS després del primer segon de simulació | 42,09 | 60,00 |
| Interval P95 en aquest tram | 38,8 ms | 18,0 ms |
| Intervals de més de 50 ms en aquest tram | 1 | 0 |
| Última mostra PSS dels processos | 740,08 MiB | 376,92 MiB |

La prova independent de Phaser amb GPU física va utilitzar la mateixa compilació, resolució i llavor. La pestanya es va mantenir visible, amb l’àudio silenciat. Van coincidir els 600 estats de combat i les 3.000 mostres de posició d’animació o absència. El rellotge va descartar 0 ms.

| Mesura amb acceleració gràfica | Prova sencera | Després del primer segon |
|---|---:|---:|
| Fotogrames | 600 | 540 |
| FPS mitjans | 59,90 | 60,00 |
| Interval P95 | 17,4 ms | 17,4 ms |
| Interval P99 | 17,8 ms | 17,8 ms |
| Interval màxim | 68,4 ms | 18,2 ms |
| Intervals de més de 50 ms | 1 | 0 |

L’única pausa superior a 50 ms es va produir durant el primer segon. Aquesta prova de deu segons valida la sala en un ordinador. La comparació entre motors i la reducció del 49,1 % de memòria PSS provenen de la prova per programari. El rendiment sostingut de tota la campanya correspon a F9. L’acceptació tècnica de F2 no autoritza la publicació.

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
