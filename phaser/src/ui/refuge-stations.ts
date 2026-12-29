/** Low-resolution pixel scenery. Every station sits on y=140 (the chamber floor). */
export type RefugeStationArt='market'|'forge'|'mutations'|'relics'|'plans'|'exit';

const p=(fill:string,d:string)=>`<path fill="${fill}" d="${d}"/>`;
const stone=(tone:string,light:string)=>{
  // Hand-laid courses, with the rhythm broken by chips and longer crosspieces.
  return p(tone,'M20 38h112v98H20z')+p(light,'M21 39h40v2H21zm43 0h31v2H64zm34 0h33v2H98zM21 61h26v2H21zm29 0h39v2H50zm42 0h39v2H92zM21 84h48v2H21zm51 0h32v2H72zm35 0h24v2h-24zM21 106h30v2H21zm33 0h37v2H54zm40 0h37v2H94zM21 128h46v2H21zm49 0h38v2H70z'+
  'M59 40h2v21h-2zm34 0h2v21h-2zM45 62h2v21h-2zm42 0h2v21h-2zM67 85h2v21h-2zm35 0h2v21h-2zM49 107h2v21h-2zm40 0h2v21h-2z');
};
const jar=(x:number,y:number,dark:string,mid:string,light:string)=>
  `<g transform="translate(${x} ${y})">${p(dark,'M3 0h10v4h-1v3h3v3h2v11h-2v3H2v-3H0V10h2V7h3V4H3z')}${p(mid,'M5 8h7v3h3v9h-3v2H4v-3H2v-8h3z')}${p(light,'M4 1h8v2H4zm0 10h3v6H4z')}</g>`;
const rail=p('#262227','M6 138h140v2H6z');

const designs:Record<RefugeStationArt,string>={
  market:
    p('#211e1a','M11 56h130v84H11z')+stone('#2b2824','#38352b')+
    // Wooden counter posts and a worn ochre cloth canopy.
    p('#38281f','M12 41h7v98h-7zm121 0h7v98h-7zM12 43h128v9H12z')+
    p('#745331','M14 43h3v94h-3zm120 0h3v94h-3zM12 43h128v3H12z')+
    p('#39302a','M9 49h134v7l5 13v6h-5v5h-15v-4h-17v4H95v-4H77v4H61v-4H43v4H26v-4H10v-3H4v-6z')+
    p('#975641','M12 50h20l-5 18H6zm40 0h20v18H51zm41 0h20l5 18H94zm39 0h10l4 18h-14z')+
    p('#988057','M33 50h19l-1 18H28zm40 0h19l2 18H72zm40 0h18l1 18h-14z')+
    p('#c29667','M13 50h127v2H12zM9 69h134v2H9z')+
    p('#554334','M23 90h57v3H23zM26 104h51v3H26z')+
    jar(26,79,'#30332a','#677353','#a3986d')+jar(45,76,'#3b2b26','#8a5847','#bf9a69')+
    p('#3e3529','M82 89h24v15H82zm26-5h18v20h-18z')+
    p('#9b7750','M84 91h20v2H84zm26-5h14v2h-14zm-23 11h15v3H87z')+
    p('#4b3324','M17 105h118v8h-7v25H24v-25h-7z')+
    p('#6d482e','M25 113h102v21H25z')+
    p('#a97447','M17 104h118v5H17zm7 11h102v3H24zm5 13h91v2H29z')+
    p('#362923','M39 119h2v17h-2zm33 0h2v17h-2zm34 0h2v17h-2zM26 134h102v4H26z')+
    p('#a9915f','M52 121h4v4h-4zm28 0h4v4h-4z')+
    rail,
  forge:
    p('#171d21','M11 138V67h7V53h11V41h19V29h56v12h19v12h11v14h7v71z')+
    p('#584a43','M11 138V67h7V53h11V41h19V29h56v12h19v12h11v14h7v71h-9V72h-9V59h-13V49H98V38H54v11H42v10H29v13h-9v66z')+
    p('#736054','M49 29h54v4H49zm-18 12h16v4H31zm74 0h17v4h-17zM19 54h10v4H19zm106 0h8v4h-8zM13 68h5v37h-5zm121 1h5v36h-5z')+
    p('#342e2e','M49 38h50v50H49zM40 77h71v17h12v39H28V94h12z')+
    p('#232426','M43 130V96h7V85h50v11h7v34z')+
    p('#4b3730','M52 104h47v24H52z')+
    p('#a2432e','M53 119h45v10H53zM62 112h22v8H62z')+
    p('#e56d3a','M57 124h34v3H57zm8-8h17v8H65zm14 3h7v6h-7z')+
    p('#ffb764','M68 121h8v4h-8zm12 2h7v3h-7zm-6-14h3v4h-3z')+
    p('#494c4c','M8 106h51l-9 10H37v12h11v10H17v-10h10v-12H15z')+
    p('#949187','M8 105h51v4H11zm12 23h26v2H20z')+
    p('#665140','M116 85h4v26h-4zM125 93h4v22h-4z')+
    p('#9d9180','M114 81h9v5h-9zm10 9h6v4h-6z')+
    p('#714738','M110 121h22v17h-22z')+p('#9d6d48','M111 121h22v3h-22z')+rail,
  mutations:
    p('#263233','M16 33h120v105H16z')+stone('#243334','#314345')+
    p('#537066','M16 31h120v6H16zM16 36h5v102h-5zm115 0h5v102h-5z')+
    p('#3b594f','M21 58h109v5H21zM21 81h109v5H21z')+
    p('#688e73','M22 58h106v2H22zm0 23h106v2H22z')+
    jar(24,36,'#264e49','#457d64','#7bbb94')+jar(47,37,'#3e5443','#7c8e5f','#c4c18b')+
    jar(89,37,'#3f5050','#527e74','#93baa1')+jar(110,36,'#2c524e','#41967d','#8ad3ab')+
    jar(25,60,'#2f594b','#5fa677','#acd5a5')+jar(102,61,'#384b45','#638a6c','#b4c890')+
    // Copper condenser with a readable green reaction, not a floating icon.
    p('#6d6045','M71 48h14v4h-9v22h-5zM85 52h18v4h5v20h-4V58H85z')+
    p('#a18b62','M71 48h14v2H71zm31 7h3v22h-3z')+
    p('#345a53','M65 72h13v13h4v6h7v15h-7v5H60v-5h-7V91h7v-6h5z')+
    p('#50967b','M58 93h26v12h-5v3H63v-3h-5z')+
    p('#ade0a9','M67 95h3v3h-3zm9 7h5v2h-5zm-4-13h2v3h-2z')+
    jar(95,87,'#36534d','#6d905b','#a6c38c')+
    p('#39342b','M23 110h109v9H23zm5 8h9v20h-9zm89 0h9v20h-9zM38 122h78v11H38z')+
    p('#836949','M23 110h109v5H23zm8 10h3v15h-3zm89 0h3v15h-3z')+rail,
  relics:
    p('#1b1b2b','M12 138V79h9V61h10V50h12V38h16V26h34v12h16v12h12v11h10v18h9v59z')+
    p('#4e4656','M12 138V79h9V61h10V50h12V38h16V26h34v12h16v12h12v11h10v18h9v59h-10V83h-9V65h-10V54H99V42H87v-8H65v8H53v12H41v11H31v18h-9v55z')+
    p('#766269','M60 26h32v4H60zM44 38h14v3H44zm50 0h14v3H94zM32 50h10v3H32zm78 0h10v3h-10zM23 62h7v4h-7zm99 0h7v4h-7zM13 80h6v32h-6zm120 0h6v32h-6z')+
    p('#2d293b','M45 69h62v55H45z')+
    p('#423447','M59 50h35v64H59z')+
    p('#785477','M64 53h25v59H64z')+
    p('#b68c9e','M75 59h2v40h-2zm-6 7h14v2H69zm0 29h14v2H69z')+
    p('#554747','M50 115h50v23H50zM62 104h26v12H62z')+
    p('#a38366','M47 114h56v5H47zm4 19h48v3H51z')+
    p('#9e77a8','M74 81h5l11 12-6 11H67l-6-11z')+
    p('#e2bad9','M76 83l5 10-4 8-5-8z')+
    p('#7d6a53','M27 120h13v18H27zm85 0h13v18h-13z')+
    p('#c7a687','M30 109h6v12h-6zm85 0h6v12h-6z')+
    p('#ecab67','M32 103h3v6h-3zm85 0h3v6h-3z')+rail,
  plans:
    p('#201f20','M16 39h120v99H16z')+stone('#29292a','#373635')+
    p('#4a3c31','M17 40h119v7H17zm0 5h7v88h-7zm112 0h7v88h-7zM21 71h111v4H21zm0 25h111v5H21z')+
    p('#74573d','M16 39h120v3H16zm8 32h105v2H24zm0 25h105v2H24z')+
    p('#746756','M28 52h7v19h-7zm15 4h6v15h-6zm9-8h10v23H52zm47 6h7v17h-7zm10-6h11v23h-11zM29 78h8v18h-8zm13-1h5v19h-5zm7 4h9v15h-9zm56-3h9v18h-9zm13 3h6v15h-6z')+
    p('#9a7761','M36 50h6v21h-6zm54 7h8v14h-8zM58 80h10v16H58zm38-2h6v18h-6z')+
    p('#99916a','M64 53h7v18h-7zm17 1h7v17h-7zM35 81h6v15h-6zm78 0h5v15h-5z')+
    // A worktable and a sheet pinned by its curling, visibly resting on the wood.
    p('#483528','M37 106h88v10h-6v22h-7v-21H50v21h-7v-22h-6z')+
    p('#946d49','M36 106h90v5H36zm8 12h4v18h-4zm69 0h4v18h-4z')+
    p('#bda981','M57 90h45l5 4v11H53V94z')+
    p('#dfc7a0','M56 92h46v3H56zm1 4h45v8H57z')+
    p('#7e725e','M63 97h12v2H63zm15 0h14v1H78zm-13 4h22v1H65zm20-6h11v1H85z')+
    p('#625d4e','M112 98h8v8h-8z')+p('#d8b07c','M116 91h2v9h-2z')+rail,
  exit:
    p('#222d32','M5 138V81h8V55h9V40h15V25h20V12h38v13h20v15h15v15h9v26h8v57z')+
    p('#344846','M13 137V83h8V58h10V43h13V31h20V20h24v11h20v12h13v15h10v25h8v54z')+
    p('#6b6d59','M15 138V84h8V59h10V44h14V32h17V21h24v11h17v12h14v15h10v25h8v54h-13V87h-9V63h-9V51H93V40H59v11H46v12h-9v24h-9v51z')+
    p('#8d896b','M65 21h22v4H65zM48 32h16v4H48zm40 0h16v4H88zM33 44h13v4H33zm73 0h13v4h-13zM24 59h8v5h-8zm96 0h8v5h-8zM16 86h6v27h-6zm114 0h6v27h-6z')+
    p('#182b32','M30 137V88h9V65h9V53h13V42h30v11h13v12h9v23h9v49z')+
    p('#294047','M40 137V89h8V68h9V57h10v-9h18v9h10v11h9v21h8v48z')+
    p('#263432','M48 137V91h10V70h10V59h16v11h10v21h10v46z')+
    p('#536856','M52 103h48v4H52zm0 21h48v3H52zm20-51h7v64h-7z')+
    p('#4f8273','M74 81h4l10 12-10 12h-4L64 93z')+
    p('#a7d7ad','M76 85l7 8-7 8-7-8z')+
    p('#5e6551','M7 134h138v6H7z')+p('#888263','M14 134h124v2H14z')
};

export function refugeStationSvg(kind:RefugeStationArt){
  return `<svg viewBox="0 0 152 140" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false" shape-rendering="crispEdges">${designs[kind]}</svg>`;
}
