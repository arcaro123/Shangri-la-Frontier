# VORTEX · Jugabilitat V2 (V1–V24)
Base: dc85cdd, publicació anterior verificada.

## Iteració 1
- V1: rutes de refugi amb graus i recompenses diferenciades. L'historial és per expedició; no es pot encadenar la Fortalesa i la Ciutat en un bucle. Els desaments anteriors es reconeixen pels guardians derrotats. L'entrada segueix la porta i el desament natius. El graf inicial ja era bifurcat; no s'han afegit biomes nous en aquesta iteració.
- V23: minimapa mandrós, sense pintar tot el terreny ocult. Prova píxel a píxel i comptatge de consultes. Planificador de frames cooperatiu amb tolerància de jitter, sense acumular frames després de bloquejos. Proves de ritmes 30/60/120/144 Hz (simulades, no FPS mesurats en navegador).
- Pendent: CI, prova web, V2–V22 i V24. La versió pública anterior roman intacta.

## Iteració 2
- V2: tres famílies de geometria en noves expedicions (compacta, vertical i laberíntica), amplada de cambres variable, balcons unidireccionals i enllaç opcional addicional. El flag de generació es desa i es conserva a l'Ascensió; desaments anteriors no canvien de geometria.
- V3: annex excepcional determinista a galeries amb roca disponible, cofre protegit per enemic del catàleg aprovat i recompensa de cambra. No bloqueja el recorregut principal. Proves de determinisme, connectivitat, cofre i recàrrega afegides.
- V23: via ràpida exacta per a biomes de tema únic. Encara pendent de validació i de mesura real en navegador.

## Iteració 3 · equipament
- V4: instàncies d'armes comunes, millorades, rares i èpiques amb 0–3 modificadors; probabilitats segons el tram i RNG independent. Les llegendàries (V6) encara no es generen.
- V5: catàleg de 30 modificadors amb restriccions per tipus, condicions de vida, aire, combo i esquiva, grups incompatibles i límits de recuperació. Efectes sobre còpies de les armes, no sobre estadístiques globals. Les instàncies es conserven en equipar, deixar caure, carregar i ascendir. Menú real amb les propietats de les tres armes.
- Proves afegides: preparació d'atac de totes les armes i modificadors compatibles, intercanvi real de dues espases amb qualitats diferents i desament/recàrrega. Pendent de CI. La primera publicació incremental ef011e6 ha estat iniciada des de la base verificada 5dfa68a.

## Iteració 4 · V6
- 19 propietats llegendàries exclusives, amb dos modificadors compatibles i probabilitat baixa als trams avançats. Les propietats s'executen sobre l'atac real, contactes, projectils originals o reflexió; comparteixen límits de recuperació, guarda i munició. Cap multiplicació d'impactes. Menú i desament d'instàncies llegendàries.
- Cache acotada de compatibilitats dels modificadors (màxim 600 entrades), no cal reavaluar tipus durant cada selecció. Proves de les 19 identitats, efectes d'exemple, menú i recàrrega afegides. Pendent CI. La versió b4bc9cf de V1–V5 s'ha enviat a publicació després de les proves globals correctes de 62ee389.

## Iteració 5 · V7–V8
- V7: nou servei de mutacions als refugis, nou opcions ofensives, defensives i de mobilitat; límit de tres actives, desbloqueig per recorregut, primera configuració gratuïta i reconfiguració de 40 cel·les. Efectes sobre els hooks natius de combat i habilitats, sense estadístiques permanents ni doble activació. Es conserven a l'Ascensió.
- V8: mercat de tres ofertes amb RNG independent i especialització per tipus disponible; compra directa a una ranura, arma anterior al terra, renovació limitada per refugi i forja de qualitat fins a èpica. Totes les transaccions es desen, es comprova el saldo i no es pot comprar dues vegades la mateixa oferta. UI nativa amb tres pestanyes i confirmació explícita. Proves de recàrrega i captures reals afegides; pendent CI.
- V6 validada en 49508602728 i 49508602580; publicació cfb7131 iniciada.

## Iteració 6 · V9/V10 i V23
- V9: manté la precisió dels subpassos durant preparació i contacte; en recuperació completada, redueix els subpassos redundants de 120 a 60 Hz. No modifica la finestra activa ni els danys.
- V10: índex de proximitat acotat al bucle real d'IA, actualitzat després de cada moviment i amb ordre original. Evita recórrer tots els enemics per a la separació i la coordinació de torns d'atac. Les investigacions de posicions inaccessibles expiren abans; no canvia el catàleg.
- V23: resposta adaptativa més ràpida a una seqüència sostinguda de fotogrames cars; conserva histèresi per recuperar qualitat. Proves de comparació exacta de consultes, recompte d'elements, precisió de subpassos i adaptació afegides. Pendent CI i FPS reals.

## Iteració 7 · V11/V12
- V11: noves expedicions modernes amb fins a tres variants deterministes per nivell segons bioma, només del catàleg aprovat i amb les paletes animades d'Ascensió ja existents. Exclou la introducció, bancs, arenes i esdeveniments. Es preserven claus, dimensions i geometria. Els esquelets i minotaures aprovats recuperen els comportaments socials que abans només tenien les espècies retirades. Consultes socials acotades.
- V12: custodi excepcional de l'annex amb finestra de guarda de 1,4 s i obertura de 3,6 s, senyal visible, recompensa extra de cel·les i cofre natiu protegit. No modifica la ruta obligatòria. Proves de plans, recàrrega i efecte real afegides. Les variants modernes inicials no s'apliquen a desaments de geometria antiga.
- V9/V10: primera compilació bloquejada per l'ancoratge de pressupost de persecució; corregit a 02a8774. V7/V8 verificades (49517278932/49517278970) i publicació f271553 iniciada.

## Iteració 8 · V13–V15
- V13: alternança de formacions dels patrons especials amb un espai segur continu de 64 px; els dos guardians finals poden executar pulsacions noves en Fractura 5 i mantenen el bloqueig del següent atac. Indicadors natius i recuperacions conservats.
- V14: sis Fractures acumulatives, seleccionades al menú de la base i fixades per expedició; la 1 accelera recuperació dels enemics, la 2 limita reposició de flascons, la 3 afegeix variants, la 4 incrementa cicles ambientals, la 5 amplia patrons dels guardians. Progressió independent del trial antic i conservada a l'Ascensió.
- V15: recompenses de fragments una sola vegada per domini perfecte de guardià (cap pèrdua de vida durant el combat), cofre excepcional descobert i primer grau superat. No es concedeixen en entrenament ni fora de les condicions nadiues. Proves de menú, batalla, desament i recompenses afegides; pendent CI.
- V9–V12 verificats a afda959 (49520982221/49520982196); publicació 2efd637 iniciada.

## Iteració 9 · V16/V17
- V16: vuit trobades contextuals addicionals (20 ordinàries en total), només en noves expedicions modernes, substitució determinista d'una trobada existent, sense nova geometria ni augment de densitat. Reutilitzen escenaris pixel originals. Preferències de bioma, memòria recent i persistència de posició.
- V17: decisions amb efectes en confiança dels habitants, descomptes de mercat/forja, cel·les a la pròxima ruta, entregues, jardí i arxiu. Costos i beneficis de consum únic. No s'han alterat les destinacions disponibles ni creat noves sales del santuari en aquesta iteració. Proves de transaccions, ubicacions i recàrrega afegides; pendent CI. V13–V15 verificats a 289c6b6 (publicació 0a974f2 en curs).

## Iteració 10 · V18/V19
- V18: tres projectes permanents a les sales existents (hivernacle, arxiu, taller), desbloquejats per ajuda durant una expedició i restauració base; cost de dos fragments. Els serveis s'apliquen només en iniciar una nova expedició (capacitat, cartografia i arma millorada). Art original amb mobiliari addicional cachejat, via de reclutament per a viatgers coneguts, no es força el retorn dels qui han marxat.
- V19: dues especialitzacions per cadascuna de les set classes, seleccionades al santuari i fixades en començar. Tres graus segons recorregut, efectes d'atac/contacte/habilitat, equip inicial original conservat i continuïtat en desament/Ascensió. No es creen noves classes ni nous models. Proves de menú, serveis i 14 branques afegides. Pendent CI; V13–V15 publicats.

## Iteració 11 · V20/V21/V23
- Comparador natiu amb dany base i durada del cicle, diferències respecte de l'arma trobada, modificadors i propietat llegendària. Exclou explícitament efectes condicionals i del jugador.
- Mapa de rutes natiu accessible des de la pausa, amb recorregut visitat, possibles sortides, guardians derrotats i altars activats. No altera les destinacions ni el desament.
- Àudio web: cache LRU amb pressupost de 24 MiB de PCM descodificat (excloses pistes actives), menys crides repetides de volum. Mesures reals de pas del motor publicades localment al navegador un cop per segon; sense enviament de dades. Pendent validar en navegador i ampliar cues musicals, V22–V24 no finalitzats.

## Iteració 12 · V22–V24
- Sis cues originals i diferenciades per transaccions, mutacions, rutes, projectes i domini. Manté l'únic canal d'efectes, amb prioritats, durades verificades i música contextual original. No s'ha redissenyat tot el catàleg d'àudio anterior.
- Validació integral: la compilació candidata ara executa el smoke test de Chromium amb telemetria del motor real (sis mostres al menú) i cache d'àudio, captura responsive i errors de navegador. S'afegeix al conjunt existent de proves de combat, geometria, desament i rendiment natiu. Els FPS de joc al dispositiu de l'usuari i una partida sencera al navegador segueixen sense mesurar. Pendent CI i revisió visual.
- V18/V19 verificades a 3f7993c (49531283176/49531283234); publicació 2f1ec8e iniciada.

## Iteració 13 · rendiment durant el joc
- V23: elimina una còpia del món a 960×540 en el camí habitual de presentació SDL; escalat directe a la pantalla si el format coincideix. Camí anterior reutilitzable si no coincideix. Prova píxel a píxel per ambdues variants. No altera càmera, sprites, resolució ni l'efecte d'impacte.
- V24: la prova Chromium ara intenta una expedició nova amb els controls públics (títol, pròleg, moviment fins al portal del santuari, tria de classe, moviment/salt/atac al bioma 0). Telemetria local de lectura de mode/posició per confirmar que el motor rep els controls; vuit mostres de joc i captura real. No utilitza teletransport ni desament manipulat. Pendent de CI, no és una partida sencera ni una prova al PC de l'usuari.
- El comparador corregit 8107954 ha superat les proves ràpides 49532451274. La compilació global encara en curs abans d'aquesta iteració.

- Correcció de la regressió detectada a 49532451193: el mapa d'expedició s'integra a Diari i guia, conserva els cinc botons originals de pausa i les sis opcions preexistents del submenú, més el mapa i Tornar. Prova explícita del nou ordre i de l'espai disponible. La versió V18/V19 ja està publicada (49532115510).
## Optimització addicional · rendiment de navegació
- Baseline Chromium anterior (49533539236): mediana 42,73 FPS i 22,79 ms CPU en moviment al primer bioma, nivell adaptatiu 2. Menú 60 FPS.
- Revelació: intervals enters equivalents a l'el·lipse original, cerca de zeros nativa de bytearray; 100 casos de comparació exacta i secrets dinàmics. Mini-mapa: capa estàtica cachejada per revisió/posició, marcadors actius originals. Decoració: candidats cachejats per viewport, efectes ordinaris fora de pantalla omesos.
- Qualitat 2: camp de llum suau a 1/4 de resolució, no es modifica el món, HUD ni senyals; vinyeta al món abans d'escalar (només sense zoom d'impacte). Diagnòstic separat del cost de simulació i dibuix durant el benchmark Chromium. Pendent validació i comparació; no s'afirma una millora de FPS fins al resultat.

## Alta freqüència · auto fins a 144 FPS
- Mesura local de la cadència real de requestAnimationFrame; selecció progressiva segons el marge de CPU, preferència per divisors de la pantalla (144 → 72/144, 120 → 120, 90 → 90). Retorn a 60 si hi ha sobrecàrrega. Opció persistent F2 de bloquejar 60 o usar Auto. Separació del pas natiu d'entrada/simulació i de presentació, preservant Game.step; temps real amb passos més curts en freqüències altes, no una simulació de freqüència fixa interpolada. Normalització del filtre ambiental i de dues partícules cosmètiques. Proves de cadència sintètica i controlador real de moviment/cooldown a 60/90/120/144. La prova Chromium normal registra freqüència detectada i objectiu; no demostra 144 FPS reals si el runner només proporciona 60 Hz. Pendent CI.

## Fluïdesa del combat · correcció de microaturades
- Causa confirmada al codi: pauses globals d'impacte de 0,03–0,50 s i 1,6 s de càmera lenta en derrotar guardians. Es desactiven les sol·licituds d'aquestes pauses (el flux antic d'entrada continua disponible per a transicions especials). Es preserva el dany, el retrocés local, l'animació, la tremolor i els efectes d'impacte. El temps de combat ja no s'atura intencionadament en cada contacte.
- Redueix el màxim de plans de navegació costosos per pas de tres a un; els altres enemics conserven la lògica nativa i poden reintentar el següent pas. La memòria de zoom d'impacte té 12 MiB de pressupost; qualitat adaptativa mitjana/baixa evita el zoom addicional però conserva la tremolor. Qualitat alta quantitza cinc intensitats visuals.
- Precàrrega cooperativa dels atles de combat habituals al navegador, amb 32 MiB de pressupost de píxels descodificats. Les cel·les pixel/exceptional són vistes dels atles originals, no còpies duplicades. No es precarreguen totes les variants ni tots els guardians. Pot augmentar lleugerament la càrrega inicial.
- Telemetria F3 i prova Chromium: pitjor interval recent, cost màxim CPU, recompte de fotogrames >50 ms i >250 ms; suspensió de pestanya encara exclosa de l'adaptació, però visible al diagnòstic. Proves de mort real de l'arquer, avanç del temps, cache i pic simulat d'1 segon. Pendent CI i prova de combat real al dispositiu de l'usuari.

## Visibilitat del personatge
- El parpelleig de la invulnerabilitat ocultava el cos sencer en una de cada dues fases, incloent els atacs. Ara el cos i l'arma es mantenen visibles; el senyal visual opcional és una petita el·lipse al terra. No es canvien els temps d'invulnerabilitat. Una cel·la d'atac transparent cau al renderitzador natiu; el renderitzador natiu busca la cel·la vàlida més propera dins del clip. Prova del Player.draw real en 19 armes, tres combos, 41 instants i dues direccions (4.674 poses) amb invulnerabilitat, i simulació d'una cel·la buida. Pendent CI. La versió anti-aturades anterior 5b04417 ha superat totes les proves (49750135254/49750135419) amb 59,97 FPS de mediana i zero intervals >50 ms en la mostra de joc; publicació a48d32c iniciada.
