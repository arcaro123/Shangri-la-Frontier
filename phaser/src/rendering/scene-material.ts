import {storyScenery,type Tableau,type Form} from './story-scenery-art';

type Material='fracture'|'timber'|'damp'|'frost'|'crystal'|'masonry'|'rust'|'soot'|'silt';
type Accent=readonly [Material,number,number,number];
type Pen={
 rec:(c:number,a:number,x:number,y:number,w:number,h:number)=>void;
 pol:(c:number,a:number,p:number[][])=>void;
 stroke:(c:number,a:number,p:number[][],width?:number)=>void;
};
/** Two authored traces per tableau. Coordinates are fractions of the scene
 * bay, not map coordinates; the room clipping still wins at the niche edge. */
const tables={
 coves:[
  [['damp',-.45,.65,1],['silt',.46,.92,-1]],[['fracture',.38,.57,-1],['silt',-.47,.89,1]],[['fracture',.41,.57,1],['damp',-.45,.81,-1]],[['masonry',.47,.65,-1],['rust',-.42,.78,1]],[['damp',.45,.64,1],['silt',-.47,.90,1]],
 ],
 mines:[
  [['timber',-.49,.46,1],['rust',.45,.79,-1]],[['timber',.32,.66,1],['silt',-.43,.91,1]],[['fracture',.39,.51,-1],['soot',-.47,.74,-1]],[['soot',-.43,.61,1],['timber',.49,.78,-1]],[['rust',-.40,.6,1],['timber',.45,.72,-1]],
 ],
 panta:[
  [['timber',-.44,.60,-1],['damp',.40,.77,1]],[['damp',.41,.66,1],['silt',-.46,.91,-1]],[['fracture',-.38,.56,1],['damp',.41,.82,-1]],[['damp',-.45,.75,-1],['silt',.47,.9,1]],[['rust',-.44,.57,1],['damp',.46,.78,-1]],
 ],
 gel:[
  [['frost',-.44,.5,1],['fracture',.45,.69,1]],[['frost',.37,.52,-1],['damp',-.46,.76,1]],[['fracture',-.39,.58,1],['frost',.46,.81,-1]],[['frost',.43,.68,1],['silt',-.47,.89,1]],[['fracture',-.42,.56,-1],['frost',.45,.74,1]],
 ],
 cristall:[
  [['crystal',-.42,.5,-1],['soot',.45,.76,1]],[['fracture',-.42,.52,1],['crystal',.39,.78,-1]],[['crystal',-.44,.62,1],['crystal',.48,.76,1]],[['crystal',.43,.54,-1],['silt',-.43,.89,-1]],[['fracture',.45,.6,-1],['crystal',-.43,.74,1]],
 ],
 tron:[
  [['masonry',-.44,.51,1],['soot',.46,.77,-1]],[['fracture',.42,.51,1],['masonry',-.43,.71,-1]],[['masonry',.45,.55,-1],['damp',-.44,.80,1]],[['damp',.44,.55,1],['silt',-.44,.90,-1]],[['fracture',-.44,.59,-1],['masonry',.45,.74,1]],
 ],
 fortalesa:[
  [['soot',-.43,.52,1],['masonry',.46,.73,-1]],[['rust',.45,.57,-1],['masonry',-.44,.77,1]],[['soot',.43,.52,-1],['timber',-.47,.73,-1]],[['rust',-.42,.53,1],['fracture',.45,.72,-1]],[['fracture',.41,.49,1],['masonry',-.45,.75,-1]],
 ],
 cripta:[
  [['masonry',-.44,.54,1],['damp',.47,.77,-1]],[['fracture',.41,.61,-1],['silt',-.47,.91,1]],[['soot',.43,.51,1],['rust',-.44,.73,-1]],[['rust',-.45,.57,-1],['damp',.46,.77,1]],[['masonry',.41,.57,1],['silt',-.43,.9,-1]],
 ],
} as const satisfies Record<string,readonly (readonly Accent[])[]>;

const accents=new WeakMap<Tableau,readonly Accent[]>();
for(const theme of Object.keys(tables) as (keyof typeof tables)[]){
 storyScenery[theme].forEach((scene,i)=>{if(tables[theme][i])accents.set(scene,tables[theme][i]);});
}
export const accentsFor=(scene:Tableau)=>accents.get(scene)??[];

/** Short brush stamps connect relief and wall. Clipped by the alcove profile. */
export function ageSceneWall(scene:Tableau,half:number,height:number,flip:boolean,
 mark:(color:'shade'|'edge'|'gleam',alpha:number,x:number,y:number,w:number,h:number)=>void){
 for(const [type,u,v,direction] of accentsFor(scene)){
  const side=flip?-1:1,dx=direction*side,x=Math.round(u*half*side),y=Math.round((v-1)*height);
  const a=(c:'shade'|'edge'|'gleam',alpha:number,ox:number,oy:number,w:number,h=1)=>mark(c,alpha,x+ox*dx-(dx===-1?w-1:0),y+oy,w,h);
  switch(type){
   case 'fracture':
    a('shade',.77,0,-6,2,4);a('shade',.84,1,-2,2,4);a('shade',.75,3,2,1,5);
    a('edge',.65,-1,-4,1,4);a('gleam',.38,1,2,1,4);a('shade',.65,4,0,3);break;
   case 'timber':
    a('shade',.76,0,-9,2,8);a('edge',.60,2,-7,1,7);a('shade',.72,1,-1,2,7);
    a('edge',.60,4,-3,1,4);a('shade',.73,2,5,3,2);break;
   case 'damp':
    a('edge',.64,-2,-4,7);a('edge',.55,0,-3,7,2);a('shade',.58,2,-1,3,6);
    a('edge',.46,7,0,2,3);a('gleam',.36,0,-3,3);break;
   case 'frost':
    a('gleam',.57,0,-5,9);a('edge',.68,2,-4,7,2);a('gleam',.55,3,-2,1,5);
    a('edge',.63,6,-3,2,6);a('gleam',.35,8,-2,2,3);break;
   case 'crystal':
    a('edge',.67,0,-4,3,6);a('gleam',.54,1,-6,2,5);a('gleam',.51,4,-2,2,3);
    a('edge',.61,6,0,2,4);a('shade',.83,0,2,8,2);break;
   case 'masonry':
    a('shade',.82,-2,0,13);a('shade',.75,4,-5,1,6);a('edge',.59,1,1,6);
    a('gleam',.38,3,-4,1,3);a('shade',.59,7,1,3,2);break;
   case 'rust':
    a('edge',.74,0,-6,5,2);a('shade',.66,1,-4,3,5);a('edge',.54,2,1,2,5);
    a('shade',.68,4,-2,1,6);a('gleam',.45,0,-6,2);break;
   case 'soot':
    a('shade',.65,-1,-6,5,3);a('shade',.83,-2,-3,8,4);a('shade',.69,1,1,10,2);
    a('edge',.31,6,3,4);break;
   case 'silt':
    a('shade',.82,-2,-2,13,2);a('edge',.58,1,-3,8);a('edge',.58,-5,0,6);
    a('gleam',.44,4,-3,3);a('edge',.49,8,-1,5);break;
  }
 }
}

/** Material faces on the supporting objects not handled by engraveRelief. */
export function ageSupportingProp(kind:Form,p:Pen,theme:string,wear:number){
 const {rec,stroke,pol}=p;
 const line=(c:number,a:number,points:number[][])=>stroke(c,a,points,1);
 switch(kind){
  case 'pier':
   line(0,.69,[[-2,-31],[1,-28],[-1,-23],[2,-19]]);
   line(3,.52,[[-3,-30],[-2,-27],[-3,-24]]);
   rec(2,.53,-4,-12,7,1);rec(0,.68,2,-11,2,2);break;
  case 'wall':
   rec(0,.73,-29,-17,9,1);rec(2,.63,-29,-16,5,1);
   line(0,.71,[[6,-24],[8,-21],[6,-17],[9,-14]]);
   line(2,.54,[[8,-24],[9,-21],[8,-18]]);break;
  case 'arch':
   rec(0,.74,-34,-10,3,3);rec(2,.52,-34,-9,2,1);
   rec(1,.79,30,-5,7,2);rec(2,.52,31,-6,4,1);break;
  case 'bridge': {
   const y=theme==='panta'?-33:theme==='gel'?-42:theme==='tron'?-49:-45;
   line(0,.73,[[-34,y+2],[-29,y+2],[-27,y+4],[-20,y+4]]);
   line(2,.59,[[23,y+2],[28,y+2],[30,y+3],[37,y+3]]);
   rec(3,.47,29,y+2,2,1);break;
  }
  case 'steps':
   for(let j=0;j<4;j++){
    const x=-29+j*10,y=-39+j*8;
    line(0,.68,[[x+2,y],[x+2,y+2],[x+4,y+3]]);
    rec(2,.54,x+3,y+3,4,1);
   }break;
  case 'beam':
   line(0,.82,[[-25,1],[-14,1],[-11,2],[-5,1],[9,1]]);
   line(3,.47,[[9,-3],[11,-2],[17,-2],[23,-2]]);rec(0,.79,24,1,4,2);break;
  case 'pack':
   line(0,.76,[[-9,-10],[-5,-10],[-3,-8],[-1,-8]]);
   rec(3,.53,-7,-9,1,1);rec(3,.53,-5,-9,1,1);rec(2,.78,1,-9,2,1);
   line(0,.65,[[7,-13],[7,-9],[8,-7]]);break;
  case 'rubble':
   for(let i=0;i<4;i++){const u=(i-2)*9,v=3+((wear+i*3)%7);
    pol(0,.55,[[u+1,-v+2],[u+4,-v*.72],[u+5,-1],[u+1,-1]]);
   }break;
  case 'roots':
   line(0,.55,[[-6,-27],[-4,-17],[-7,-11],[-3,-5]]);
   line(2,.63,[[2,-13],[4,-9],[7,-7]]);rec(3,.52,4,-9,1,2);break;
  case 'water':
   line(3,.60,[[-25,-3],[-16,-3],[-11,-2]]);
   line(0,.42,[[-7,-4],[0,-4],[3,-3],[12,-3]]);
   rec(3,.55,20,-2,7,1);break;
  case 'reeds':
   line(1,.74,[[-6,-3],[-9,-7],[-12,-11]]);
   line(3,.52,[[1,-9],[-1,-14],[-1,-17]]);break;
  case 'plaque':
   line(0,.69,[[1,-25],[0,-22],[2,-19],[0,-14]]);
   line(3,.54,[[-10,-8],[-6,-6],[-2,-6]]);rec(0,.64,8,-10,3,2);break;
  case 'oar':
   line(3,.48,[[13,-18],[18,-22],[24,-25]]);
   line(0,.72,[[20,-23],[19,-22],[18,-21]]);
   rec(2,.53,-20,-4,4,1);break;
 }
}
