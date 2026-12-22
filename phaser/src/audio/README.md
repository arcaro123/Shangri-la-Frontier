# Àudio de la sala de combat

El prototip reutilitza els OGG originals de 54 esdeveniments i tretze pistes, amb 145 fitxers en total. El combat del Rei podrit incorpora el tema del guardià final. `export_fixture.py` llegeix els guanys, volums predeterminats, prioritats, intervals i durades de la versió Pygame preparada. La durada codificada evita que les diferències de descodificació Vorbis alterin el moment en què s’admet l’efecte següent.

La música i els efectes tenen un canal cadascun. El primer clic o la primera tecla activa el so. El mode de mesura de rendiment manté l’àudio desactivat. En acabar el combat es mantenen dos segons de música de combat i es comprova l’estabilitat del canvi de tema durant 350 ms.

## Comprovacions

- `npm test -- audio` des de `phaser/` compara 600 passos amb la traça nativa d’`audio_traces.py`. Tots dos mescladors fan servir un rellotge a 60 Hz i la primera variant admissible. En una partida les variants es trien a l’atzar sense repetició immediata. La traça registra per separat les monedes del botí aleatori perquè la sala encara no en simula la recollida.
- `python phaser/scripts/check_audio.py` des de l’arrel, després de compilar, comprova la identitat dels fitxers, la descodificació i la sortida de Web Audio amb Chromium. L’informe `phaser-results/audio.json` inclou l’inici de la pista de combat i l’efecte de l’esquiva. El pic del senyal es mesura abans del dispositiu de reproducció.

La sala de prova descodifica el catàleg complet. A la campanya, el tema depèn del bioma, la zona exterior i el combat. El menú i el pròleg utilitzen la seva pista pròpia.
