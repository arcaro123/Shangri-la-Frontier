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
