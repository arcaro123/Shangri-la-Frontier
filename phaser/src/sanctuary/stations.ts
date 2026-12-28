export const stations={
  play:{title:'Expedició',sign:'Porta d’expedició',crest:'↗',tone:'#e5af70',brief:'Prepara la ruta i obre la porta de Les Profunditats.'},
  classes:{title:'Classes',sign:'Sala de classes',crest:'♜',tone:'#cf9cdd',brief:'Tria qui entrarà al portal. Cada classe té vida i armes inicials pròpies.'},
  paths:{title:'Camins del gremi',sign:'Camins',crest:'◇',tone:'#a7c7e9',brief:'Tria el camí de la teva classe abans d’emprendre l’expedició.'},
  armory:{title:'Armeria',sign:'Armeria',crest:'✦',tone:'#e2ad9e',brief:'Consulta els plànols i desbloqueja quines armes poden sortir dels cofres.'},
  forge:{title:'Forja',sign:'Forja',crest:'✧',tone:'#e6ab72',brief:'Grava millores permanents i desenvolupa les armes que ja coneixes.'},
  archive:{title:'Missions',sign:'Arxiu',crest:'▤',tone:'#bcaee2',brief:'Segueix les pistes, recupera els registres i reclama les recompenses.'},
  hall:{title:'Restauració',sign:'Obres de Bram',crest:'◆',tone:'#abc586',brief:'Repara la pedra, aclareix les galeries i torna a obrir les sales.'},
  tutorial:{title:'Guia',sign:'Guia',crest:'≡',tone:'#a1c5bb',brief:'Un quadern de camp per preparar-te abans de travessar el portal.'},
  options:{title:'Opcions',sign:'Opcions',crest:'◈',tone:'#9cc2d7',brief:'Ajusta el so, la pantalla i els controls.'},
  quit:{title:'Menú principal',sign:'Menú principal',crest:'↶',tone:'#d6c594',brief:'Tanca la visita al santuari i torna al menú del joc.'},
} as const;
export type Station=keyof typeof stations;
export function isStation(id:string):id is Station{return Object.hasOwn(stations,id)}
export const serviceHub=['play','archive','hall','forge','tutorial'] as const;
const related:Partial<Record<Station,Station[]>>={
  classes:['play','paths'],paths:['play','classes','forge'],armory:['forge','play'],quit:['play'],
};
export function stationLinks(id:Station):readonly Station[]{return related[id]??serviceHub}
