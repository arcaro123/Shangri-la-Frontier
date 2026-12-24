export type Palette={shade:number;wall:number;face:number;edge:number;gleam:number;detail:'stone'|'roots'|'timber'|'ice'|'crystal'};
const palettes:Record<string,Palette>={
  coves:{shade:0x101822,wall:0x243341,face:0x344653,edge:0x4c5b61,gleam:0x81918e,detail:'stone'},
  mines:{shade:0x171820,wall:0x362b2d,face:0x4a3834,edge:0x675044,gleam:0x9b7758,detail:'timber'},
  gel:{shade:0x091b2b,wall:0x1d3b52,face:0x305774,edge:0x4d788a,gleam:0x8db6bc,detail:'ice'},
  panta:{shade:0x101d20,wall:0x263e39,face:0x384944,edge:0x4f634a,gleam:0x718365,detail:'roots'},
  cripta:{shade:0x181725,wall:0x382d43,face:0x483a50,edge:0x61556c,gleam:0x968283,detail:'stone'},
  cristall:{shade:0x14162d,wall:0x2d3051,face:0x393e61,edge:0x56527c,gleam:0x9086b3,detail:'crystal'},
  fortalesa:{shade:0x141821,wall:0x3a3b46,face:0x4c4751,edge:0x625861,gleam:0x9c8175,detail:'stone'},
  tron:{shade:0x211521,wall:0x42303c,face:0x59414a,edge:0x6a4c55,gleam:0xa77b75,detail:'stone'}
};

export const terrainColors=(theme:string):Palette=>palettes[theme]??palettes.coves;
