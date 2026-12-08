# Millores M0–M8
Base: dddd2ad (publicada). Branca M0 sense desplegament.
- M0: sprites originals ja empaquetats de les deu espècies, sincronia de tir real, anticipació, recuperació i reanimació. Vuit espècies amb tires antigues: transformacions contínues i derrota amb art existent; no hi ha fulls complets nous al ZIP. Proves de captura real pendents.
- M1: continuar amb la sincronització d’impactes, efectes, projectils i sons després de M0.
- M2: diferenciar famílies d'armes sense trencar l'arbre d'habilitats existent.
- M3: residents, feines, interaccions i transformació visible del refugi.
- M4: localitzacions excepcionals opcionals amb composició pròpia i recompensa persistent.
- M6: bestiari progressiu amb dades observades i previsualització d'animacions.
- M8: elements ambientals animats amb memòria cau i nivells de qualitat.
No publicar fins a autorització explícita. No canviar el títol. Mantenir compatibilitat de desaments i les fases 0–8 existents.

Auditoria local de l’atles original: 54 tires, 642 fotogrames amb alfa no buit; selector de l’arquer provat a 30/60/120 Hz. Preparació 0–3, tir confirmat a 4 i recuperació 4–12. La cara es manté en la direcció del tir durant la recuperació. Això no substitueix la prova Pygame ni és una captura de partida.

M1 superada a cfc007d, workflow 47914441721. M2 incorpora 19 tècniques de mestratge automàtiques a 24 XP, mostrades a la forja. No s'han alterat els gravats ni els desaments existents; activació contextual i límits de recursos. Pendent validar M2 al motor real. No publicar.

M2 validada a 8038f62, workflow 47916108723. M3 amplia el santuari existent: oficis dins dels límits segurs, sis escenes contextuals (sense repetir les ja escoltades), mobiliari distint segons restauració i cinc decisions, accessoris animats de feina; mantenir serveis i desament. Pendent validar M3 i revisar-ne les captures. Sense publicar.

M3 validada a ca9c6aa, workflow 47918545715. M4: quatre llocs excepcionals amb arquitectura original, una possibilitat per expedició (36% abans de comprovar l'espai), posició estable, separació d'escenaris normals, restauració amb recompensa única persistent i quarta pestanya de crònica sense spoilers. Pendent validar l'aparició natural, els marges visuals i la recompilació. Sense publicar.

Revisió visual M3/M4: eliminació del mobiliari superposat de baixa coherència, substituït per les imatges originals del santuari amb petits accessoris a escala nativa. M4 reutilitza textures i art originals; revisió visual al motor pendent. Corregit l’índex de cost de restauració (text vs enter), amb prova explícita de fons insuficients. Sense publicar.

M3/M4 redisseny validat a 56b58dd, workflow 47922586396; 92 ubicacions naturals en 256 llavors. M6: observacions només amb visió real, regions, variants, animacions originals desbloquejades per observació, fitxes antigues conservades sense inventar dades. Alguns guardians només tenen retrat per manca de clips classificats. Pendent validar M6 al motor i revisar captures. No publicar.

M6: corregida la lectura dels atles antics segons dimensions i alfa real, pendent revalidar. M8: reemplaçament de formes geomètriques per sprites originals amb escala nativa, animació local, separació d'objectes existents, petits degotalls ancorats i aigua reactiva, límits de qualitat i memòria cau. Proves de tots els biomes i 480 mostres natives de dibuix; no són FPS al navegador. Pendent validació integrada i revisió manual. Sense publicar.

Revisió visual M8 (8 desembre): M6 i primera M8 validades a 2c88c1e. Es retiren els grans relleus geomètrics, els símbols de porta superposats i les línies genèriques de cambra dels vuit biomes. 24 composicions amb textura de l'atles original, silueta transparent, proporcions natives i ajust de llum a la paleta de cada fons. Estil de detall específic: suavització només en reduir escala en zones humides/gelades/cristal·lines, píxel net en fusta/ferro; reflexos amb alfa baix i tonalitat local. Mantenir fons, terreny jugable, personatges, so i col·lisions. Proves integrades i revisió visual de noves captures pendents. No publicar.

M8: correcció del format de línia a world_art, pendent nova execució de CI. N3: 3 variants originals amb color/material derivat dels sprites i comportament real diferenciat, màxim dues oportunitats en regions 1–6, sense incrementar atributs ni modificar la ruta. Mantenir IDs/desaments i bestiari. Pendents N3 proves i captura. No publicar.
