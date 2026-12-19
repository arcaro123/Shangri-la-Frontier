# Desaments de campanya

La campanya de Phaser té un espai independent al navegador. No busca fitxers ni claus de Pygame. El menú **Desaments** permet exportar una còpia i triar manualment un fitxer JSON de Phaser o un parell de fitxers del joc anterior.

| Clau | Contingut |
|---|---|
| `vortex.phaser.campaign.v1` | Últim estat vàlid del santuari o expedició |
| `vortex.phaser.campaign.v1.previous` | Estat anterior a l’últim canvi automàtic |
| `vortex.phaser.campaign.v1.before-import` | Còpia protegida fins a la pròxima importació confirmada |
| `vortex.phaser.preferences.v1` | Controls, volums i qualitat |

La validació de tipus, límits i catàlegs precedeix l’escriptura de la clau activa. Si no hi ha espai, l’última partida continua disponible. Si una altra pestanya l’ha modificada, la sessió avisa i permet exportar una còpia. En cas de dany a la clau activa, es pot descarregar el contingut i triar una còpia anterior.

La partida es reprèn a la foguera o a l’entrada del bioma. En sortir d’un refugi es desen les compres i la ruta nova. Un canvi de domini, de navegador o de perfil pot deixar el desament fora de l’abast. Exporta una còpia abans de canviar d’entorn.

## Migració des de Pygame

Selecciona `meta.json` i `savegame_arquitectura.json` alhora. El primer recupera el progrés permanent. El segon aporta la ruta, la classe, l’equipament, les estadístiques bàsiques, la vida i les reserves. Revisa la previsualització abans de confirmar.

Amb el traçat de versió 4 es recuperen també la foguera si coincideix, les caselles explorades, els secrets descoberts, els guardians, les baixes i els cofres identificables. Amb altres versions es regenera l’entrada. La conversió no conserva les animacions, els atacs en curs, els objectes a terra, tots els detalls de les trobades ni totes les estadístiques històriques. El joc original i els fitxers triats queden intactes.

`save_samples.py` substitueix la lectura i l’escriptura de Pygame en memòria i genera vuit partides de prova mitjançant Game.save. Les proves de navegador utilitzen un perfil temporal.
