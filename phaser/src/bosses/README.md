# Guardians

`ogre.ts` executa els patrons de CapitaBoss. `director.ts` coordina els altres guardians, les fases i els avisos. `ground.ts`, `arcane.ts` i `final.ts` defineixen els atacs. La interfície d’entrenament permet escollir guardià, fase i pols. A la campanya, l’entrada a l’arena activa els límits fins que el guardià cau.

Les proves dels patrons i els atacs es comparen amb les traces de la versió de referència. Les travessies de `tests/traversal.test.ts` comproven que els portals s’obren després dels combats.
