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
