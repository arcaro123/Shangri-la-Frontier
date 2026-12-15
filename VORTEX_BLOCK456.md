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
