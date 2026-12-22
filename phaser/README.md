# VORTEX · Migració a Phaser

La branca `migration-phaser` conté l’exploració, la sala de combat i les comparacions amb Pygame. La font de referència és la revisió `6af885aeef09fc68950e85125dc11a7aba9579fd`. La versió publicada continua a `main`.

## Juga sense connexió

A GitHub Actions, obre l’última execució superada de **VORTEX · Migració Phaser** i descarrega l’artefacte **VORTEX-Phaser**. Extreu el ZIP complet i obre **VORTEX.html** amb Chrome o Edge en un ordinador. Deixa la carpeta `dades` al costat de l’HTML. El joc inclou els recursos necessaris. Amb un navegador que restringeix els desaments de fitxers locals, fes servir l’exportació des de la pausa.

Per reconstruir aquest paquet des de l’arrel, després d’exportar els recursos i compilar la versió web, executa `python phaser/scripts/pack_game.py` i `python phaser/scripts/check_portable.py`. La prova extreu l’arxiu en una carpeta temporal i desactiva la connexió de Chromium. La versió web per a un servidor estàtic continua disponible a **phaser-preview-static**.

## Menú i controls

A la portada, tria **Campanya**, **Sala de combat** o **Exploració lliure**. Les fletxes mouen la selecció i Retorn la confirma. Prem **F2** per configurar controls, música, efectes, pantalla completa, minimapa i comptador de FPS. A la partida prem **Esc** per accedir a les opcions o consultar l’equipament. Les preferències es guarden amb la clau independent `vortex.phaser.preferences.v1`.

La qualitat automàtica fa servir **Detall** a 960 × 540 en GPU i **Fluïdesa** a 640 × 360 en renderitzadors per programari reconeguts. La tria manual a So i pantalla s’aplica en entrar en un bioma. Per repetir el perfil dels vuit biomes, executa `python phaser/scripts/profile_campaign.py` des de l’arrel després de compilar. El resultat es desa a `phaser-results/campaign.json`.

## Campanya

Obre `?campanya=1` per veure el pròleg. Prem **Esc** per ometre’l. Al santuari, parla amb els habitants amb **G**, visita els serveis amb **Q** i prepara una expedició amb **P**. Tria la classe, el camí i la llavor. Els fragments prop de les fogueres serveixen per restaurar el santuari i aprendre tècniques. Busca els segells i parla amb els habitants després de cada expedició. Les decisions canvien el final.

## Desaments

A **Campanya**, pots reprendre l’expedició des de l’última foguera o l’entrada del bioma. Les compres del refugi es consoliden quan tries la ruta. Fes servir **Desaments** a la portada o a la pausa per recuperar un desament anterior o importar els fitxers del joc anterior. Consulta [el detall de la conversió i els límits](src/saves/README.md).

## Exploració F6

Obre la versió de prova en un ordinador amb teclat, ratolí i WebGL. Prem **V** a la sala de combat o obre `?mon=0&llavor=31749` per començar a les Profunditats. Per visitar les Coves de Cristall amb un altre traçat, prova `?mon=4&llavor=31751`.

| Acció | Controls |
|---|---|
| Avançar, saltar i esquivar | A/D, espai i C |
| Atacar i activar habilitats | J/K i E/R |
| Descansar, obrir un cofre, llegir pistes o travessar el portal | G o Retorn |
| Cridar l’ascensor, pujar o baixar | G, X o Z. Si la cabina és lluny, espera que arribi abans de triar la direcció |
| Tornar a l’última foguera després de morir | Retorn |
| Obrir el mapa i posar el joc en pausa | Q. Mou el mapa arrossegant, amplia amb 1, redueix amb 2 i centra amb 3 |
| Obrir l’equipament o el bestiari | B o N |

Als mapes nous, fixa’t en les esquerdes prop del personatge. Dins la sala secreta, llegeix la pista al faristol amb **G** i activa els símbols que descriu. Els encaixos mostren el progrés. El segell allibera dos pedestals, un amb una arma àgil i un altre amb una de reforçada. Si hi ha guardià, derrota’l primer. Queda’t quiet sobre un pedestal fins que s’ompli l’anell: només te’n pots endur una. L’arma cau a terra i la pots comparar amb G o deixar-la allà. El descobriment, el segell i la recompensa es desen amb la partida.

El mapa es descobreix a mesura que avances. Cerca els passadissos secrets i llegeix la pista per resoldre el segell de cada bioma. Quan la zona de color canviï i aparegui un rombe, acosta-t’hi per recollir la reserva. Derrota tots els guardians del bioma per obrir el portal. El portal conserva la ruta, la llavor, la classe, les armes i les habilitats.

Al mapa pots triar entre vuit biomes. Escriu una llavor entre **0 i 4294967295** o prem **A l’atzar**. Amb **Explora** el navegador genera el mapa i inicia una visita nova. Per repetir el traçat, conserva l’enllaç o apunta’t el bioma i la llavor. Prem **Q** o **Esc** per reprendre la visita actual. **Sala de combat** torna a la pràctica. Aplicar una configuració d’equipament nova reinicia el mapa. Començar un duel des del bestiari surt de l’exploració.

Segueix els senyals de fletxa amunt per pujar a les galeries. Prem **G** davant de l’altar de ressonància per escollir una disciplina. Als llocs excepcionals pots examinar el testimoni o gastar cel·les per restaurar-lo. **Esc** et permet marxar sense decidir. Prova `?mon=2&llavor=10` per buscar l’Hivernacle de la llum al Pantà Fosc.

## Expedicions i refugis de F7

Per provar una trobada a prop de l’entrada, obre `?mon=0&llavor=415`. Avança cap a la dreta amb **D** fins que vegis **Estudi dels passatges**. Prem **G**. Pots anotar les marques de franc o finançar els mapes amb 18 cel·les. El finançament et dona 20 cel·les quan triïs la pròxima ruta. Fes servir les fletxes i **Retorn** o el ratolí. **Esc** tanca la trobada sense prendre cap decisió.

Després de derrotar els guardians, activa el portal amb **G**. Pots continuar explorant o entrar al refugi. L’entrada al refugi tanca el bioma, recupera la vida i els flascons i liquida els lliuraments pendents.

| Servei | Què hi pots fer |
|---|---|
| Rutes | Consulta la recompensa de cada destinació i tria el bioma següent. |
| Mercat | Compra per a la mà J o K. Pots recuperar l’arma anterior abans de sortir. Renovar les tres ofertes costa 45 cel·les i només es pot fer una vegada per refugi. |
| Forja | Afegeix modificadors compatibles a cada arma fins a la qualitat èpica. |
| Mutacions | Tria’n fins a tres i confirma. La primera selecció és gratuïta a cada refugi. Canviar-la costa 40 cel·les. |
| Relíquies | Equipa fins a dues de les set relíquies. Les combinacions actives apareixen a sota. |

La ruta conserva la vida màxima, les cel·les, les armes i habilitats, les millores i les decisions mentre passes pels portals. En exploració lliure, recarregar la pàgina, començar una altra exploració amb **Q**, canviar l’equip amb **B** o sortir a la sala de pràctica reinicia la progressió de la ruta. L’enllaç reprodueix el traçat. Aquesta versió no llegeix ni escriu els desaments de la campanya original.

## Duels de la fase 5

Prem **N**, obre **Criatures** i tria un rival. Pots canviar-ne la mida, activar **Elit** amb l’aspecte original o escollir una variant. **Amb reforç** afegeix un esquelet o, si ja lluites contra un esquelet, un arquer. Prem **Lluita** per començar amb el teu equipament. **Retorn** repeteix el duel. Per tornar a l’enfrontament de grup amb l’Ogre ancestral, obre el bestiari i prem **Sala original**.

Amb **Guardians** pots reptar qualsevol dels vuit rivals a la sala d’entrenament sense plataformes. Tria la fase inicial per començar amb el 100 %, el 66 % o el 33 % de la vida del guardià. **Pols extra** activa els atacs d’àrea de la cinquena fractura. Fixa’t en l’avís al costat de la barra de vida i busca un espai lliure entre les marques del terra.

- `?bestiari=DragonBoss` obre la fitxa del Drac ancestral amb la partida en pausa.
- `?guardia=KingBoss&fase=3&pols=1` comença la tercera fase del Rei podrit amb pulsacions addicionals.
- `?bestiari=Minotaur` obre el selector amb la simulació en pausa.
- `?duel=Slime&mida=gran` permet combatre el llimac que es divideix dues vegades.
- `?duel=Mage&aspecte=rare&parella=1` combina el Teixidor del refugi amb un aliat al qual pot curar.
- `?duel=Knight&aspecte=2` activa la protecció cíclica del Guardià de Cristall.

### Dificultat dels duels

**Força base** utilitza els perfils de nivell 0. Pots escollir un dels vuit biomes per aplicar-ne la força dels enemics i marcar **Acte II** per provar el retorn. La sala continua sent la mateixa. En triar una variant d’ascensió s’activa l’acte II i, si no has triat cap bioma, es fa servir el grau de la variant. Les variants del ratpenat són exclusives de la galeria perquè l’ascensió es reserva als enemics terrestres.

El selector **Camí original** inclou dues proves del llegat i cinc fractures. Les proves donen més vida als rivals i acceleren la recuperació dels enemics normals. La primera fractura accelera la recuperació, la segona redueix els flascons recarregats i la cinquena afegeix pulsacions. La tercera i la quarta afecten la distribució de variants i les zones dinàmiques del mapa. A la sala tenen els mateixos efectes de combat que la segona. Les proves i les fractures són excloents. Amb el camí original, **Pols extra** permet aïllar els patrons del guardià.

- `?duel=Slime&mida=gran&bioma=4&retorn=1&prova=2` aplica el nivell de les Coves de Cristall i el Llegat de la Fractura al llimac i les cries.
- `?guardia=SpiderQueen&bioma=2&fractura=5` activa els efectes de combat acumulats de les cinc fractures contra la Reina aranya i les seves invocacions.

## Bestiari i animacions F4

Obre **Bestiari** amb **N** o amb el botó de la sala. El combat queda en pausa fins que premis **Esc** o **N**. Les fletxes amunt i avall canvien de fitxa quan la llista té el focus. Tria un moviment i fes servir la barra de reproducció per examinar-lo a poc a poc. Pots canviar l’orientació, la velocitat i, en el cas del Drac i del Rei, la fase. L’enllaç `?bestiari=DragonBoss` obre directament la fitxa del Drac.

Aquesta galeria de proves mostra totes les fitxes, independentment dels descobriments de la campanya. Les accions es reprodueixen amb els selectors de combat i una seqüència d’estats preparada. Només es carreguen els fulls necessaris per al moviment triat. Els 358 fulls disponibles inclouen 54 originals, 216 variants d’ascensió, 16 variants excepcionals i 72 del Drac i el Rei. Els altres sis guardians comparteixen fulls amb les criatures i apliquen els colors originals.

## Sala de combat F3

Obre l’artefacte **phaser-preview-static** amb un servidor estàtic a l’arrel i un navegador d’ordinador amb WebGL. Entra a **Sala de combat** o obre `?sala=1`. Prem **B** o fes clic a **Equipament** per aturar la lluita i triar una de les 7 classes, dues de les 19 armes i dues de les 6 habilitats. **Reinicia el combat** obre una partida nova amb la selecció a l’URL. **Esc** reprèn la partida anterior. La sala no llegeix ni escriu desaments.

| Acció | Tecles o ratolí |
|---|---|
| Moure’s i saltar | A/D o fletxes, espai o W |
| Esquivar | C o Maj |
| Atacar | J/K o clic esquerre/dret |
| Caure amb un cop d’àrea | S + J a l’aire |
| Activar habilitats | E i R, com a Pygame |
| Beure un flascó | Mantén F a terra durant 0,6 s |
| Canviar d’arma ràpidament | 1 espasa, 2 llança, 3 arc |
| Tornar a començar | Retorn |

A **Millores** pots provar un grup d’efectes alhora. El mestratge activa la tècnica pròpia de cada arma. Les armes llegendàries apliquen l’efecte únic de la peça. Els gravats activen les tècniques de cada arma. Els camins habiliten també el salt addicional amb X i la guarda amb Z. La configuració de partida de la campanya i l’obtenció d’aquestes millores corresponen a la progressió de F7.

### Proves de combat

L’exportació genera `combat-traces.json` i `modifier-traces.json` amb el motor Python preparat. Des de `phaser/`, executa `npm test` i `npm run build` després de l’exportació. Les proves comparen 420 seqüències d’atac, 14 casos d’habilitats i 154 configuracions d’equipament i modificadors. La primera sèrie cobreix ambdues orientacions i cada cop de cada combo. Per als ganivets llançats s’avaluen els límits de dispersió, ja que els generadors aleatoris són diferents. A les proves de modificadors tres arquers immòbils permeten comprovar els efectes de contacte i el vol dels projectils per separat de la IA.

## Prova de rendiment F2

La fase 2 s’ha tancat per a la [sala comparativa](ROADMAP.md#resultat-final-de-f2). Els apartats d'iteracions de més avall conserven resultats històrics.

Per mesurar la GPU de l'ordinador, descarrega l'artefacte **VORTEX-F2** de la migració a GitHub Actions. Extreu el ZIP i obre `VORTEX-F2.html` en un navegador de sobretaula amb acceleració gràfica. Mantén la pestanya visible durant els 600 passos i prem **Descarrega informe JSON**. L'HTML funciona sense connexió i no envia cap dada. El fitxer conté la revisió, el dispositiu que declara WebGL, els intervals de fotograma, el temps descartat i la traça de combat. Si el navegador oculta el dispositiu, l'absència d'un avís de renderització per programari no acredita que s'hagi utilitzat una GPU física.

Obre `index.html?bench=1&report=1` per executar la prova silenciada amb la càrrega fixa d’espasa i arc. Aquesta ruta ignora els canvis d’equipament.

### Reproducció tècnica

La preparació completa dels ZIP, els pegats i els recursos es troba a [phaser-migration.yml](../.github/workflows/phaser-migration.yml). Després de preparar els dos motors, executa des de l'arrel del repositori les comprovacions següents.

```sh
python phaser/scripts/pack_benchmark.py
python phaser/scripts/check_audio.py
python phaser/scripts/check_bestiary.py
python phaser/scripts/check_world.py
python phaser/scripts/check_saves.py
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
Phaser 3 + WebGL obligatori, TypeScript strict i Vite base relativa. Motor independent sense dependència de Phaser: core, physics, player, combat, weapons, enemies, bosses, world. Adaptador de textures a animations/rendering i HUD ui. Els mòduls de campanya, santuari, progressió, narrativa i desament comparteixen l’estat de l’expedició. Pas fix de 60 Hz amb interpolació a la freqüència real de render; màxim 5 passos per frame, temps descartat mesurat. El prototip usa el terreny, sprite sheets originals, geometria, dimensions, armes i classes exportats de la versió candidata.

## Referència de la sala

La prova utilitza la llavor 31749 del bioma 0 amb l’ogre ancestral, l’esquelet, l’arquer i el ratpenat. Els dos motors comparteixen la càmera, les entrades i una sortida de 960 × 540. Les mètriques cobreixen els 600 passos de l’encontre i separen la latència lògica del primer atac del temps de presentació real. La compilació de Pygame es fa en un directori de proves aïllat.
