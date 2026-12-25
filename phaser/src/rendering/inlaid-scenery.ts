import {wallCourses} from './wall-surface';
import {ageSceneWall} from './scene-material';
import {readableRelief} from './decor-readability';
import type {Form} from './story-scenery-art';
import type Phaser from 'phaser';
import {terrainColors} from './terrain-colors';
import {stoneMix} from './world-material';
import {contactInks,paintContact,sceneryContact,type ContactMap} from './scenery-contact';
import {type ScenePlacement,paintSceneProp,visibleStoryScenery} from './story-scenery';
import {biomeDecor,type DecorSet} from './biome-decor-art';

type G=Phaser.GameObjects.Graphics;
type Profile=readonly [number,number][];

const cuts:Record<string,Profile>={
  coves:[[-1,0],[-.96,-.38],[-.82,-.68],[-.58,-.72],[-.35,-.96],[.11,-.92],[.38,-1],[.72,-.74],[.91,-.52],[1,0]],
  mines:[[-1,0],[-1,-.77],[-.77,-1],[.75,-1],[1,-.77],[1,0]],
  panta:[[-1,0],[-.95,-.37],[-.89,-.61],[-.60,-.79],[-.19,-.90],[.21,-.89],[.49,-.80],[.81,-.55],[1,0]],
  gel:[[-1,0],[-.91,-.44],[-.82,-.62],[-.38,-1],[.03,-.89],[.31,-.98],[.68,-.76],[.91,-.53],[1,0]],
  cristall:[[-1,0],[-.96,-.54],[-.67,-.73],[-.43,-1],[-.08,-.83],[.33,-.96],[.70,-.82],[.95,-.49],[1,0]],
  tron:[[-1,0],[-1,-.54],[-.79,-.72],[-.54,-.84],[0,-1],[.54,-.84],[.79,-.72],[1,-.54],[1,0]],
  fortalesa:[[-1,0],[-1,-.68],[-.76,-.85],[-.60,-1],[.60,-1],[.76,-.85],[1,-.68],[1,0]],
  cripta:[[-1,0],[-1,-.44],[-.84,-.64],[-.65,-.85],[-.39,-.93],[.38,-.93],[.65,-.83],[.84,-.63],[1,-.44],[1,0]],
};

export function inlaidBounds(p:ScenePlacement){
  const half=Math.ceil(57*p.size)+5,rise=Math.ceil(71*p.size)+4;
  return {left:p.x-half,right:p.x+half,top:p.y-rise,bottom:p.y};
}

/** One elevation command stream shared with the wall, not a foreground sprite. */
export class InlaidScenery{
  private readonly paints=new WeakMap<ScenePlacement,{pocket:number;props:Map<Form,DecorSet>}>();
  constructor(private readonly r:ContactMap,readonly spots:ScenePlacement[]){
    const art=biomeDecor[r.theme];
    if(art)for(const p of spots){
      const c=sceneryContact(r,p.x,p.y,'floor'),t=contactInks(art.ink,c);
      const pocket=stoneMix(c.palette.shade,c.palette.wall,.43);
      this.paints.set(p,{pocket,props:new Map(p.scene.props.map(([kind])=>[
        kind,{art:art.art,ink:readableRelief(t,pocket,r.theme,kind)}
      ]))});
    }
  }
  draw(g:G,left:number,top:number){
    for(const s of visibleStoryScenery(this.spots,left,top)){
      const style=this.paints.get(s);
      if(style)this.elevation(g,s,style);
    }
  }
  private elevation(g:G,p:ScenePlacement,style:{pocket:number;props:Map<Form,DecorSet>}){
    const t=this.r.theme,skin=terrainColors(t),profile=cuts[t]??cuts.coves;
    const {left,right,top,bottom}=inlaidBounds(p),half=(right-left)/2,h=bottom-top;
    const gfx=(color:number,a:number,x:number,y:number,w:number,h:number)=>{
      const l=Math.max(left,Math.round(x)),r=Math.min(right,Math.round(x+w));
      const b=Math.min(bottom,Math.round(y+h)),u=Math.max(top,Math.round(y));
      if(r>l&&b>u)g.fillStyle(color,a).fillRect(l,u,r-l,b-u);
    };
    const contour=(ridge:Profile,scale:number,rise:number,floor:number)=>ridge.map(([x,y])=>({x:Math.round(p.x+x*half*scale),y:Math.max(top,Math.round(floor+y*h*rise))}));
    const poly=(c:number,a:number,pts:{x:number;y:number}[])=>g.fillStyle(c,a).fillPoints(pts,true);
    const trace=(c:number,a:number,pts:{x:number;y:number}[])=>g.lineStyle(1,c,a).strokePoints(pts,false);
    // Outer material continues the wall colour; inner surface and lip share
    // one shape, so the bottom and sides read as the cut of the same rock.
    const outer=contour(profile,1,.97,bottom),inside=contour(profile,.88,.90,bottom-3);
    const timber=skin.detail==='timber',masonry=t==='fortalesa'||t==='tron'||t==='cripta';
    if(masonry){
      // A broken statue or a skeleton belongs on this wall's floor, not in
      // its own black arch. Only deliberately architectural props draw a
      // vertical silhouette. Carry the masonry through the footing.
      const foot=sceneryContact(this.r,p.x,bottom,'floor'),mount={...p,size:p.size*.96};
      const l=p.x-half*.81, w=half*1.62;
      for(let i=0;i<5;i++){
        const n=(p.rank>>>(i*4))&15;
        gfx(skin.shade,.24,l+i*w/5,bottom-5-n*.42,w/5+1,8+n*.42);
      }
      wallCourses(g,skin,Math.round(l),bottom-12,Math.floor(w),7,.46);
      for(const prop of p.scene.props){
        const [kind,offset,k,raise=0]=prop,palette=style.props.get(kind);
        if(!palette)continue;
        if(!raise&&!['water','chain','beam','flag','grate'].includes(kind)){
          const x=p.x+(p.flip?-offset:offset)*mount.size;
          paintContact(g,foot,x,Math.min(22,16*k*mount.size),.90);
        }
        paintSceneProp(g,prop,mount,palette,0,t);
      }
      return;
    }
    poly(skin.edge,timber?.61:.24,outer);
    poly(skin.shade,timber?.82:.61,inside);
    poly(style.pocket,timber?.84:.68,contour(profile,.80,.83,bottom-5));
    // Catch just one lip of the stone, not a luminous outline around the whole scene.
    trace(stoneMix(skin.edge,skin.gleam,.33),timber?.45:.31,outer.slice(1,Math.ceil(outer.length*.55)));
    const at=(x:number,y:number)=>{
      if(x<left+6||x>right-6||y>bottom-6)return false;
      const u=(x-p.x)/(half*.78);
      if(Math.abs(u)>1)return false;
      let edge=0;
      for(let j=1;j<profile.length;j++){
        const [x0,y0]=profile[j-1],[x1,y1]=profile[j];
        if(u>=x0&&u<=x1&&x1!==x0){edge=y0+(y1-y0)*(u-x0)/(x1-x0);break;}
      }
      return y>=bottom-5+h*.79*edge+3;
    };
    if(timber){
      for(let x=left+6;x<right-6;x+=8)for(let y=top+4;y<bottom-5;y+=5){
        if(!at(x,y)||!at(x,y+5))continue;
        gfx(skin.shade,.42,x,y,1,5);
        if((x+y)%33<7)gfx(skin.edge,.37,x+1,y+1,2,2);
      }
    }else{
      const mineral=skin.detail==='ice'||skin.detail==='crystal';
      for(let i=0;i<16;i++){
        const v=(Math.imul(i+37,83492791)^Math.imul(p.rank+17,19349663))>>>0;
        const x=left+6+(v%Math.max(1,right-left-12)),y=top+7+((v>>>9)%Math.max(1,h-12));
        if(at(x,y)&&at(x+4,y))gfx(i%4?skin.edge:skin.gleam,mineral?.29:.20,x,y,3+i%3,1+i%2);
      }
    }
    ageSceneWall(p.scene,half,h,p.flip,(c,a,u,v,w,h)=>{
      const x=p.x+u,y=bottom+v;
      if(at(x,y)&&at(x+w-1,y+h-1))gfx(skin[c],a,x,y,w,h);
    });
    const mount={...p,size:p.size*.89,y:bottom-4};
    for(const prop of p.scene.props){
      const palette=style.props.get(prop[0]);
      if(palette)paintSceneProp(g,prop,mount,palette,0,t);
    }
    // The lip passes in front of the relief, not under it like a separate prop.
    for(const edge of [outer.slice(0,3),outer.slice(-3)])trace(skin.shade,timber?.65:.35,edge);
    for(let i=0;i<6;i++){
      const n=(p.rank>>>((i*3)%24))%5,x=left+6+(right-left-12)*(i+.17)/6;
      gfx(skin.shade,.69,x,bottom-4,9+n,2);
      gfx(skin.edge,.40,x+2,bottom-5,4+n,1);
    }
    if(timber){
      for(const x of [left+3,right-8]){
        gfx(skin.shade,.78,x,top+9,5,h-10);
        gfx(skin.edge,.42,x+1,top+13,2,h-15);
      }
    }else if(t==='panta'){
      trace(skin.edge,.42,[{x:left+7,y:bottom-12},{x:left+12,y:bottom-8},{x:left+20,y:bottom-9}]);
      trace(skin.edge,.39,[{x:right-6,y:bottom-25},{x:right-11,y:bottom-19},{x:right-14,y:bottom-13}]);
    }
  }
}
