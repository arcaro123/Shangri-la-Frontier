# VORTEX — Fase 0 / inici de fase 1
- Branca separada de main. No desplegar fins a validació.
- Base: catàleg d'enemics aprovat (10 espècies), col·lisions escombrades, combat M1 i mestratge M2.
- Identitat: VORTEX a la càrrega web, pestanya, redirecció i literals exactes de la UI; conservar URL, identificadors i desaments. Revisar visualment si l'art original conté text antic.
- Moviment: buffer de salt de 120 ms només quan una pulsació en caiguda no produeix salt; es consumeix una vegada en aterrar i respecta el doble salt natiu, pausa, canvi de sala i esgotament del temps.
- Pendent: auditar el Player.update extret dels ZIP, coyote time, acceleració, cancel·lacions, esquiva i aterratge, proves d'integració i revisió visual.
- Validació: workflow independent amb proves de regressió, captura del títol i candidat Pygbag sense publicació.

## Primer bloc 1–3, segona iteració
- Millora el filtre del buffer de salt (dany, curació i caiguda), conserva els salts originals.
- Fase 2: rellotge de locomoció del protagonista per distància real; conserva l'atles i la selecció original dels altres estats. No són fotogrames nous.
- Fase 3: cicles dels deu enemics per distància recorreguda i exclusió de poses neutres dels extrems en atles llargs. No es canvien patrons, sprites o col·lisions.
- Proves específiques i captures dels fotogrames originals mitjançant el renderer. Auditoria separada del controlador base comprimit i inventari dels atles. Encara pendent de coyote time, acceleració, cancel·lacions i nous fotogrames dibuixats.

## Auditoria del controlador original i tercera iteració
L'auditoria 49376631175 confirma el buffer de salt natiu (120 ms), coyote (100 ms), doble salt, atac i esquiva originals. Es reemplaça el buffer extern anterior per ajustar directament el controlador: 150 ms de salt, 110 ms de coyote, acceleració 3800/2600 i frenada a terra 4400, preservant gel i pantà. Esquiva amb buffer de 100 ms i consum únic, sense canviar invulnerabilitat ni recàrrega. Atacs amb passos màxims de 1/120 s per no saltar finestres actives. Carrera sincronitzada a la velocitat base real de 250 px/s. No s'han dibuixat atles nous. Validació del motor pendent.

## Quarta iteració
La validació 49376630701 va superar la suite completa; 49377094437 va passar les regressions anteriors però fallar a la prova nova perquè Room.id era text. Es tracta explícitament aquest cas sense modificar els biomes numèrics. S'afegeixen proves reals de salt en aterrar i esquiva amb recàrrega pendent. El salt no es conserva en baixar plataformes ni iniciar una esquiva. La recuperació d'aterratge utilitza tres poses originals en comptes d'una. Els enemics actualitzen l'estat d'animació també fora de pantalla i no caminen contra el mur quan no es mouen. S'afegeix una validació curta sense publicació; encara no hi ha atles nous.

## Caiguda ofensiva (prototip de fase 1)
- A l'aire: mantenir avall i prémer l'atac primari activa la caiguda. Conserva el descens normal per plataformes quan només es manté avall.
- Efecte únic en aterrar sobre una superfície, recuperació breu i cancel·lació per esquiva, dany o canvi de sala. No concedeix invulnerabilitat ni salts nous.
- Proves de col·lisió i consum de l'acció; animació de descens amb l'última postura del nou atles. Encara pendent de validació i de revisió artística.

## Carrera i canvi de direcció
- El cicle de carrera utilitza els deu fotogrames de desplaçament; les poses de frenada i repòs es reserven a les transicions.
- Canvi de direcció i parada temporitzats independentment de la física. Es mantenen les prioritats de salt, esquiva, aterratge i atac.
- Proves dels índexs de carrera i les transicions, amb GIF generat pel motor. Reutilitza les poses originals; no són nous dibuixos.

## Revisió dels deu enemics
- Els ratpenats continuen el moviment d'ales quan queden suspesos, amb prioritats intactes per a les altres accions.
- Quan un enemic retrocedeix mantenint la mirada en el jugador, el cicle de passos es reprodueix a la inversa.
- S'exporta també la seqüència de derrota de cadascun dels deu enemics amb el renderitzador real, per revisar els fotogrames existents.

## Animació de repòs
- Dos fotogrames amb parpelles repintades a resolució nativa, mantenint el mateix personatge i paleta. El parpelleig té temporització pròpia i no es repeteix a cada cicle de respiració.
- Validació de les zones de píxels i de la selecció temporal; revisió visual pendent.

## Diferenciació visual d'armes
- Daga: atles original. Espasa i katana: geometries de fulla repintades a resolució nativa i alineades amb la mà de cada postura.
- Les poses corporals originals es conserven, i el motor tria l'atles corresponent a l'arma equipada. Es generen mostres de les tres seqüències d'atac i proves de píxels diferents. No implica una nova animació corporal per arma.

## Revisió artística del descens
- Substituït el prototip de cames planes per cinc postures articulades, amb segments independents i textures de botes i pantalons extretes de l'atles original. Manté l'armadura, la cara i el drap originals; no és un redibuix complet.
- Revisió local dels cinc fotogrames i comprovacions de varietat de píxels i de límits. Pendent de prova dins del motor.

## Tancament de transicions
- Caiguda ofensiva: tres postures en descens i tres de recuperació; l'impacte s'executa una sola vegada. Evita duplicar el tremolor que ja aporta el motor.
- Habilitats de llançament: seqüència original de seguiment, mantenint la sortida real de l'objecte i el temps de recàrrega.
- Aranya: recuperació visual després de l'aterratge. Llimac: postures aèries dependents de la velocitat vertical.
- Revisió del descens: el test ara compara la riquesa cromàtica amb la postura original mesurada (32 colors), no un llindar inventat. Afegides mostres de cura, reacció, habilitats i caiguda ofensiva, i prova d'impacte amb enemics reals.

## Revisió del comportament real
- Escenari de proves amb col·lisions originals: cadascuna de les deu espècies executa el seu propi controlador d'IA, amb preparació i acció observades al motor. Es registren els estats i els fotogrames i s'exporten GIF de l'execució. Aquesta prova és una arena aïllada, no una partida completa.

## Sincronització final de l'IA
- El ritme de les ales segueix el temps real de simulació, incloent la lentitud aplicada per les habilitats. L'ogre prepara el salt segons el seu temporitzador real i acaba amb els fotogrames d'aterratge corresponents. No s'han alterat danys, col·lisions ni durades de l'IA.
