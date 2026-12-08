# Candidat de desenvolupament N3–N10
Base: M8 amb revisió aprovada i correcció de l’instal·lador. No publicar.
- N3: variants amb estats i materials propis, aparició rara, animacions originals, bestiari i compatibilitat.
- N4: desafiaments aïllats de la partida principal, caps descoberts, rècords locals, sense alterar recompenses o desaments del recorregut.
- N7: transicions amb art existent, respectar pròleg i escena final única, omissió accessible.
- N8: unificar interfícies i controls amb jerarquia, llegibilitat, coherència i captures reals.
- N9: il·luminació local coherent amb M8, sense tapar enemics o senyals, pressupost de cost i qualitat adaptativa.
- N10: regressions de totes les fases, control de paquets, verificació de partides antigues i prova al navegador. No declarar finalitzat només amb compilació.

N3 revisió d'aparició: la prova va detectar que els pools reals no contenen `archer`, sinó `darkelf` (subclasse d'Archer). Es converteix només una plaça excepcional seleccionada, mantenint el cos, els atributs, el recompte i l'ID original; la resta d'elfs romanen intactes. Selecció uniforme per família disponible, no per quantitat d'enemics. Sense publicar. Validació pendent.

N3 validada a 0376c02, workflow 48018119856; 128 llavors, 78 arquers, 37 cavallers, 141 mags. N4 primera implementació: sala al menú de pausa del santuari, només guardians descoberts, arena real amb llavor fixa i equipament inicial, rècords locals de temps, victòries i intents; abandó sense registre. Instantània de l'estat i desament de campanya protegit, sense recompenses permanents. Proves de tots els guardians i captures pendents. No publicar.

N4 validada a e08e6a1, workflow 48021092111: set arenes reals, porta de descobertes, protecció desament i rècords. Les captures mostren títols dels guardians tallats. N7 substitueix els títols per presentacions ajustades a l'espai central, afegeix introduccions contextuals de les vuit regions i quatre escenes curtes al restaurar testimonis per primera vegada amb la mateixa escena real, pausa de simulació i omissió. Es conserva el pròleg, la caiguda i desenllaços existents. Pendent validar i revisar captures. No publicar.

N7: corregida importació ZOOM (constant local a game), títol ajustat i qualitat aplicada a captura. N8: panells compartits amb marc de llautó discret, jerarquia de pausa/opcions, quatre pestanyes de crònica clicables, text limitat a les àrees assignades, art original i hitboxes existents. Proves de pantalles reals i N7 pendents; no publicar.

N9: llum de torxes i fogueres amb màscares suaus d'oclusió a partir de la geometria existent; paletes de vuit biomes, transició ambiental, llum de combat intacta, memòria cau per sala de 5 MiB/40 entrades i tres pressupostos de qualitat. Proves de parets, 640 dibuixos natius i captures comparatives; no equivalen a FPS web. Pendent validar N7/N8/N9 i revisar visualment. Sense publicar.

N7/N8/N9 validades a cf420d7, workflow 48026089328. N10: separació del peu del minimapa i comptadors, títols dels guardians sense duplicar el nom durant la presentació, missatges fora del bàner, correcció de la paraula Frontier a la càrrega, validació semàntica de desaments i prova de càrrega de format anterior. Validació del candidat Pygbag i prova Chromium amb captures de diagnòstic si el bootstrap extern falla. No publicar. No afirmar FPS web ni validació manual de tots els dispositius.

Publicació autoritzada el 8 de desembre. La validació N10 48037522382 ha superat les proves natives i la compilació, però Chromium ha bloquejat recursos CDN per la capçalera COEP require-corp introduïda pel servidor de prova. S'elimina aquesta capçalera del servidor de prova per reproduir l'entorn de Pages, i es converteix la prova d'arrencada en un requisit del desplegament. Si falla, la versió web anterior es conserva. No s'ha alterat el codi del joc en aquesta correcció.
