import {biomeDecor,type DecorArt} from './biome-decor-art';

type Material='stone'|'water'|'bone'|'plant'|'iron'|'wood'|'cloth'|'clay'|'ice'|'crystal'|'masonry'|'web';
type Recipe=readonly [Material,number,number,number];
/** Indexed in catalogue order. Tuples specify material, normalized facet x/y,
 * and the direction in which the piece cracked, bent or collected sediment. */
const atlas={
  coves:[['stone',.38,.50,1],['water',.48,.53,1],['bone',.42,.51,-1],['bone',.55,.47,1],['plant',.35,.27,1],['plant',.53,.39,-1],['clay',.55,.46,-1],['stone',.63,.43,-1],['stone',.35,.43,1],['web',.50,.53,-1]],
  mines:[['iron',.59,.48,-1],['wood',.53,.49,1],['crystal',.61,.39,1],['iron',.44,.45,1],['iron',.60,.31,-1],['cloth',.48,.61,1],['wood',.49,.47,1],['stone',.60,.42,-1],['iron',.58,.46,-1],['iron',.54,.48,1]],
  panta:[['plant',.50,.54,1],['water',.58,.49,-1],['wood',.56,.46,1],['plant',.53,.58,1],['plant',.59,.62,-1],['plant',.35,.36,1],['clay',.63,.51,-1],['bone',.41,.46,1],['plant',.61,.42,1],['cloth',.50,.44,-1]],
  gel:[['ice',.52,.47,-1],['ice',.58,.48,1],['ice',.57,.48,-1],['stone',.55,.53,1],['wood',.62,.50,-1],['clay',.52,.50,1],['ice',.63,.60,1],['ice',.61,.52,-1],['ice',.47,.40,1],['ice',.54,.43,-1]],
  cristall:[['crystal',.48,.49,-1],['crystal',.60,.50,1],['crystal',.59,.42,-1],['crystal',.49,.47,1],['crystal',.53,.47,-1],['stone',.55,.47,1],['stone',.45,.50,-1],['crystal',.55,.46,1],['crystal',.44,.45,-1],['crystal',.53,.44,1]],
  tron:[['masonry',.54,.46,-1],['clay',.61,.56,1],['masonry',.51,.48,1],['clay',.49,.42,-1],['cloth',.61,.49,1],['masonry',.53,.46,-1],['plant',.58,.43,1],['masonry',.51,.58,1],['cloth',.55,.41,-1],['iron',.54,.50,1]],
  fortalesa:[['iron',.51,.44,-1],['iron',.63,.51,1],['wood',.51,.52,-1],['masonry',.58,.50,1],['cloth',.53,.43,-1],['iron',.54,.50,1],['cloth',.60,.52,-1],['wood',.52,.47,1],['iron',.49,.37,1],['iron',.57,.55,-1]],
  cripta:[['masonry',.58,.52,1],['clay',.53,.48,-1],['crystal',.62,.42,1],['masonry',.53,.45,1],['clay',.46,.48,-1],['stone',.59,.54,1],['bone',.44,.48,-1],['iron',.55,.54,1],['masonry',.50,.37,-1],['iron',.54,.55,1]],
} as const satisfies Record<string,readonly Recipe[]>;

const motifs:Record<Material,readonly (readonly [number,number,number])[]>={
  stone:[[-2,-1,4],[-1,-1,5],[0,0,1],[1,1,1],[0,2,2],[2,1,4],[-2,2,3]],
  water:[[-3,-1,4],[-2,-1,4],[-1,-1,5],[0,-1,5],[1,-1,4],[1,1,2],[2,1,1],[3,1,2]],
  bone:[[-3,0,3],[-2,-1,5],[-1,0,4],[0,-1,2],[1,0,1],[1,1,1],[2,1,4],[3,0,3]],
  plant:[[-2,1,2],[-1,0,4],[0,0,2],[1,-1,4],[2,-2,5],[1,1,1],[2,0,3]],
  iron:[[-2,0,5],[-1,-1,4],[0,-1,2],[0,0,2],[1,1,1],[2,1,2],[0,2,1],[2,-2,4]],
  wood:[[-3,-1,2],[-2,-1,2],[-1,0,1],[0,0,1],[1,0,2],[2,1,1],[0,1,5],[1,1,4],[2,2,3]],
  cloth:[[-2,-2,2],[-1,-1,2],[0,0,1],[0,1,2],[1,-1,5],[1,0,4],[2,1,4],[1,2,3]],
  clay:[[-3,-1,5],[-2,-1,4],[-1,-1,3],[0,0,1],[-1,1,2],[0,2,1],[1,1,4],[2,0,3]],
  ice:[[-2,1,2],[-1,0,5],[0,-1,5],[1,-2,4],[1,0,2],[2,1,1],[0,2,4],[2,-1,5]],
  crystal:[[-2,1,2],[-1,0,1],[0,-1,5],[1,-2,5],[1,0,4],[2,1,1],[1,2,2],[0,1,4]],
  masonry:[[-2,-1,3],[-1,-1,4],[0,-1,5],[0,0,2],[1,0,1],[2,0,2],[2,1,4],[0,2,3]],
  web:[[-2,-2,4],[-1,-1,5],[0,0,4],[1,0,2],[2,-1,5],[1,1,1],[0,2,4]],
};
const types=new WeakMap<DecorArt,Recipe>();
for(const theme of Object.keys(atlas) as (keyof typeof atlas)[]){
  const set=biomeDecor[theme],materials=atlas[theme];
  set.art.forEach((art,i)=>{if(materials[i])types.set(art,materials[i]);});
}
export const materialFor=(art:DecorArt)=>types.get(art)?.[0];

/** The material follows the sprite, not room position. Nothing expands its
 * bounds; hollow-cut shapes also keep the transparent pixels in their holes. */
export function wearMiniature(art:DecorArt,pixels:readonly number[][]):number[][]{
  const result=pixels.map(r=>r.slice()),recipe=types.get(art);
  if(!recipe)return result;
  const [kind,u,v,dir]=recipe,h=result.length,w=result[0].length;
  const get=(x:number,y:number)=>pixels[y]?.[x]??0;
  let best=Infinity,ax=0,ay=0;
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    if(get(x,y)<2)continue;
    const cost=Math.abs(x-w*u)+Math.abs(y-h*v);
    if(cost<best){best=cost;ax=x;ay=y;}
  }
  if(best===Infinity)return result;
  // Carve a tiny real chip into the upper edge of broken hard objects; don't
  // cut through stems, bone, chains or other thin connected silhouettes.
  if(['stone','masonry','clay','ice','crystal','wood'].includes(kind)){
    for(let d=0;d<6;d++){
      const x=ax+dir*d;
      const y=result.findIndex((_,j)=>get(x,j)>1);
      if(y<1||y>h-3||get(x-1,y)<2||get(x+1,y)<2||get(x,y+1)<2)continue;
      result[y][x]=0;
      result[y+1][x]=2;
      if(get(x-dir,y+1)>1)result[y+1][x-dir]=5;
      break;
    }
  }
  for(const [dx,dy,shade] of motifs[kind]){
    const x=ax+dx*dir,y=ay+dy;
    if((result[y]?.[x]??0)>1)result[y][x]=shade;
  }
  return result;
}
