# Candidata: moviment, lectura del combat i art

Base: `1731ecae22fb4d1c81bd32433ab81928bf21c731` de `migration-phaser`. No substitueix ni desplega la versió de Tot.

- Moviment: inversió de direcció i frenada més ràpides, marge per als salts curts i correcció de cantonada de fins a 5 px. L’esquiva respecta la direcció en què s’ha premut i la seva distància i protecció no canvien.
- Enemics: avisos diferenciats per tipus d’atac i fases de preparació, execució i recuperació. Els tiradors fixen la punteria abans de disparar, les aranyes tenen una breu recuperació i una estocada de cavaller ja no pot connectar dos cops.
- Gràfics: art original de Vortex, vores dels terrenys i plataformes diferenciades, paral·laxi, petites marques d’aterratge i d’esquiva. L’opció de reducció del moviment visual deixa visibles els avisos necessaris per al combat.
- No s’ha modificat el mode de referència `?bench` ni s’han importat recursos de Dead Cells.

Per repetir les proves amb les dades del candidat original, prepara `public/fixture` i `phaser-audit` segons el flux de migració. Des de `phaser`, executa `npm test && npm run build`. Des de l’arrel, `python phaser/scripts/pack_game.py` i `python phaser/scripts/check_portable.py`. Pots passar un Chromium de prova amb `VORTEX_CHROMIUM`.
