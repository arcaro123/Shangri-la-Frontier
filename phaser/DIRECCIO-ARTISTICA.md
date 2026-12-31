# VORTEX · Direcció artística i criteris de revisió

Aquest treball pertany a VORTEX. No fa servir art, so, codi ni animacions de Dead Cells.
Referències d'ofici: [Gwenaël Massé, fons i llegibilitat](https://www.gamedeveloper.com/production/art-design-deep-dive-giving-back-colors-to-cryptic-worlds-in-i-dead-cells-i-)
i [Thomas Vasseur, posats clau i animació de combat](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-).

## Criteris del joc
- **Fons, terra, amenaça.** El fons explica el lloc però mai competeix amb un atac, un projectil o una superfície transitable. Les formes més lluminoses solen indicar una interacció o un perill.
- **Materials i context.** Fusta amb vetes en la direcció de la càrrega, metall a les vores, gel en estrats de pressió i vidre amb zones planes i facetes. No hi ha marcs sencers flotants: una estructura toca el terra, el sostre o una paret real.
- **Combat amb tres moments.** La preparació anuncia la direcció, el cop mostra l'acció i la recuperació deixa veure el pes de l'arma o del cos. Els efectes es coordinen amb l'estat que ja tenia el joc; no són una font de dany.
- **Diversitat amb jerarquia.** Enemics i guardians poden tenir ritme i llenguatge material diferenciats. La informació repetida (cofres, perills, portes) ha de seguir sent identificable en qualsevol bioma.
- **Pressupost visual.** Textures i fons fixos precompostos quan es pugui; efectes breus i acotats; efectes secundaris menys intensos amb moviment reduït.

## 8 identitats d'entorn
| Bioma | Volum i material |
|---|---|
| Les Profunditats | Roca humida estratificada i reflexos foscos |
| Les Mines Oblidades | Arquitectura de fusta, encaixos, rails i llum de coure |
| Pantà Fosc | Verns enfonsats, arrels, joncs i aigua quieta |
| Coves de Gel | Plànols de pressió del gel i vores fredes |
| Coves de Cristall | Corones minerals, fissures i facetes amatista |
| Camí cap a la Llum | Arcs amb pedra desgastada i obertures amb llum ambiental |
| Fortalesa Carmesina | Maçoneria robusta, amb juntes dins del seu espai |
| Ciutat Enfonsada | Arquitectura d'aigua i pedra baixa, amb canals i comportes |

Les vuit capes llunyanes són recursos originals generats per a VORTEX: originals de píxel art de baixa lluminositat, amb plans de profunditat i els materials de la taula. L’encàrrec exclou personatges, UI, sòl transitable i imatges reutilitzades. Cada arxiu WebP es carrega només al seu bioma i es repeteix simètricament sense un tall vertical. Els plans propers els formen el sostre i els elements de la sala, no una còpia del mateix motiu.

## Verificació i següents passes
- Repetir comparacions en renders del joc al mateix mapa, coordenades, classe i llavor. Revisar almenys les dues variants, passadissos alts i baixos, punts de pas amb trampes, refugis i sales de caps.
- Verificar que la decoració no talla el camí, no amaga el jugador, no es posa sobre portes i no confon un reflex amb un perill. No emmascarar-ho amb més boira o llum.
- Revisar la lectura de les animacions a velocitat normal i en moviment reduït. Mesurar temps de fotograma en el mateix navegador abans/després; el navegador programari no substitueix un ordinador de joc.
- Les noves capes compleixen una primera passada global. L'art i les animacions base existents es conserven: una renovació total demana reemplaçar-los amb noves sèries de fotogrames i revisar cada trobada, no només cada família.

### Revisió de continuïtat en el segon traçat
- Al Santuari, els panys de pedra queden encaixats entre sales sobre el terra real i s’interrompen si hi ha un salt, un buit o un sostre massa baix. La pedra estàtica es repinta només quan es mou l’enquadrament prou lluny o canvia la restauració.
- A les Mines, la reserva de decoració segueix la cota de cadascuna de les dues boques, els senyals i els trams inclinats dels rails, no una sola línia horitzontal. Les trampes i els senyals de perill no es mouen.
- Al Camí cap a la Llum, l’obertura de ponent ara deixa veure un paisatge llunyà de capes pròpies. El marc i els píxels transparents es conserven; la llum no fa que l’obertura sembli una porta jugable.

### Passada de moviment
- El segon salt té cinc posats de recollida i extensió de les cames, amb seguiment propi de la roba. Es conserva el cap, la mà que subjecta l’arma i l’origen del personatge. El full es munta una vegada a partir de l’art de VORTEX, sense actius nous ni cost d’edició per fotograma.
- La preparació i el cop de l’arma, l’esquiva, l’atordiment i la caiguda tenen prioritat. Les col·lisions, impulsos, dany, temps d’atac i desaments no depenen d’aquests posats.
- El missatge introductori de ruta no tapa el guardià quan el combat ja és actiu. Els avisos de perill i les notificacions no introductòries continuen visibles.
