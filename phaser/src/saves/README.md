# Desament automàtic de campanya

La campanya de Phaser desa automàticament en aquest navegador. No té cap
gestor de desaments dins del menú principal, la pausa ni el santuari. El
laboratori privat i l’exploració lliure no escriuen aquesta partida.

Si la partida activa no es pot llegir, el joc intenta recuperar el punt
automàtic anterior sense substituir-lo per les dades danyades. Si no
es pot obrir cap punt vàlid, conserva els fitxers i torna al menú sense
reiniciar el progrés.

Els desaments de Phaser anteriors continuen sent compatibles. No s’hi barregen
automàticament els fitxers locals de l’edició clàssica de Pygame. Les
rutines de migració es mantenen per al manteniment i les proves.
