export type Form='arch'|'pier'|'beam'|'wall'|'bridge'|'steps'|'statue'|'head'|'chain'|'flag'|'bones'|'pack'|'cart'|'gear'|'rubble'|'roots'|'frost'|'crystal'|'water'|'vessel'|'reeds'|'plaque'|'grate'|'oar'|'boat';
export type Prop=readonly [kind:Form, x:number, size:number, y?:number];
export type Tableau={name:string;props:readonly Prop[]};
const s=(name:string,...props:Prop[]):Tableau=>({name,props});
export const storyScenery:Record<string,readonly Tableau[]>={
  coves:[
    s('L’expedició perduda',['pier',-34,.85],['beam',-24,.65,-56],['chain',-27,.59,-54],['bones',1,1],['pack',22,.75],['rubble',35,.65]),
    s('El pont que va cedir',['bridge',0,1.15],['rubble',-32,.8],['rubble',31,1],['chain',-32,.55,-51]),
    s('El guardià sense cap',['statue',-10,1.13],['head',24,.98],['roots',-26,.73,-11],['rubble',-33,.5]),
    s('Una galeria tapiada',['wall',0,1.2],['arch',-15,.91],['grate',-16,.73],['rubble',21,.95]),
    s('La deu sota les voltes',['arch',0,1.08],['water',-5,1.38],['vessel',-29,.85],['reeds',30,.87]),
  ],
  mines:[
    s('El moll de càrrega buit',['pier',-28,.92],['beam',-6,1,-57],['chain',-12,.85,-55],['gear',15,.9],['cart',35,.8]),
    s('La vagoneta que va descarrilar',['beam',0,1.25,-3],['cart',-12,1.27],['gear',28,.8],['rubble',-34,.72]),
    s('L’entrada enfonsada',['wall',0,1.12],['arch',-7,1.03],['grate',-10,.81],['beam',15,.56,-32],['rubble',33,1.02]),
    s('El minaire que es va quedar enrere',['pier',-20,.85],['chain',-20,.56,-44],['bones',0,1.04],['pack',24,.88],['gear',38,.61]),
    s('L’ascensor abandonat',['pier',-36,.9],['pier',36,.9],['beam',0,1.18,-55],['chain',0,.95,-55],['grate',0,.85],['rubble',29,.7]),
  ],
  panta:[
    s('La passera sota el llot',['bridge',0,1.12],['water',0,1.49],['reeds',-36,.89],['roots',36,.75,-26]),
    s('La barca que no va arribar',['boat',-8,1.18],['oar',21,1],['water',-1,1.37],['reeds',-39,1]),
    s('L’altar engolit',['statue',-8,1.04],['roots',-24,1.18,-34],['roots',22,.84,-23],['vessel',24,1]),
    s('El recol·lector del pantà',['pier',-32,.75],['bones',-8,1.04],['pack',13,.9],['vessel',34,.85],['reeds',-31,1.1]),
    s('La comporta encallada',['wall',0,1.04],['grate',-12,1.08],['chain',16,.72,-47],['water',-6,1.32],['reeds',35,.84]),
  ],
  gel:[
    s('L’escalador sota el gebre',['pier',-33,1],['chain',-28,.72,-58],['bones',-3,1.05],['pack',19,.88],['frost',36,.76]),
    s('La volta glaçada',['arch',0,1.23],['frost',-32,1.02],['frost',28,.75],['water',4,1.3]),
    s('El monument clivellat',['statue',-5,1.15],['head',22,1],['frost',-26,.91],['rubble',37,.67]),
    s('Els esglaons sota la neu',['steps',-12,1.11],['frost',-32,.7],['frost',13,.95],['rubble',37,.92]),
    s('El pont segellat pel gel',['bridge',0,1.23],['chain',30,.55,-49],['frost',34,1.06],['water',-14,1.1]),
  ],
  cristall:[
    s('El taller de talla',['beam',0,1.18,-29],['pier',-32,.47],['pier',31,.47],['crystal',-13,.84,-32],['gear',19,.7],['rubble',-5,.9]),
    s('El carro atrapat a la veta',['cart',-8,1.14],['crystal',17,1.05],['crystal',-31,.77],['gear',34,.68]),
    s('La geoda oberta',['arch',0,1.15],['crystal',-33,1.08],['crystal',30,1.22],['rubble',3,1.03]),
    s('El prospector petrificat',['statue',-14,.94],['bones',13,.86],['crystal',31,.83],['pack',-34,.79]),
    s('El monòlit esqueixat',['pier',4,1.24],['plaque',7,.81,-21],['crystal',-22,1.08],['head',30,.89]),
  ],
  tron:[
    s('La processó interrompuda',['statue',-29,1],['statue',31,.78],['plaque',-5,.95],['flag',33,.6,-48],['head',2,.82]),
    s('La balconada que dona al buit',['bridge',0,1.17],['wall',27,.7],['oar',-27,.67],['rubble',17,.9]),
    s('L’arc amb l’escut esborrat',['arch',0,1.24],['plaque',0,.77,-36],['roots',-25,.94,-23],['rubble',37,.8]),
    s('La font que es va assecar',['pier',-15,.68],['vessel',-14,1.35,-27],['water',-8,1.27],['vessel',34,.7],['roots',26,.57,-12]),
    s('L’escalinata partida',['steps',-4,1.23],['pier',-31,.95],['flag',-29,.66,-55],['head',35,.89]),
  ],
  fortalesa:[
    s('La guàrdia del passadís',['wall',-9,1.04],['bones',-2,.94],['plaque',22,1],['flag',-26,.73,-56],['rubble',34,.71]),
    s('El rastell mig caigut',['arch',0,1.14],['grate',-5,1.12],['chain',23,.78,-51],['rubble',-38,.72]),
    s('La garita abandonada',['wall',-12,1.17],['pier',-34,.94],['flag',-34,.8,-54],['gear',25,.92],['pack',42,.66]),
    s('El pont llevadís trencat',['bridge',0,1.15],['chain',-36,.9,-52],['chain',31,.58,-49],['gear',17,.83]),
    s('El pati de les estàtues caigudes',['statue',15,1.11],['head',-25,1.09],['plaque',-5,.84],['rubble',37,.77]),
  ],
  cripta:[
    s('Els nínxols oberts',['wall',0,1.04],['arch',-24,.67],['arch',26,.63],['bones',0,.9],['rubble',31,.72]),
    s('La processó enfonsada',['statue',-21,1.11],['head',12,.99],['water',0,1.27],['vessel',33,.91]),
    s('La làmpada del sostre',['pier',-33,.89],['beam',-7,.89,-54],['chain',5,.8,-53],['vessel',5,1,-12],['plaque',25,.9]),
    s('El canal tapiat',['grate',1,.98],['arch',12,1.03],['water',3,1.38],['oar',-32,.83],['rubble',31,.7]),
    s('Les urnes de la riba',['steps',-15,.81],['vessel',-20,1,-26],['vessel',-4,.71,-17],['vessel',25,.93],['water',15,1.17]),
  ],
};
