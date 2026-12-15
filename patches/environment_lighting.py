"""N9: biome-adapted, terrain-occluded environmental light.
Static lamps receive softly filtered, room-local masks. Gameplay lights and
signals retain their original rendering. No changes to geometry or simulation.
"""
import math
import pygame
from . import sprites as SPR
from .performance import ByteCache
from .themes import LIGHT_AMBIENT
from .settings import TILE

# Ambient channel minimum and lamp material tint, selected to match approved M8.
PROFILES={
 "coves":((176,180,185),(239,173,110)),
 "mines":((183,177,170),(255,169,91)),
 "panta":((171,182,174),(217,188,119)),
 "gel":((174,182,195),(208,224,255)),
 "cristall":((179,181,198),(204,200,255)),
 "tron":((183,173,184),(245,159,124)),
 "fortalesa":((183,176,174),(255,168,104)),
 "cripta":((172,183,193),(213,203,159)),
}
BUDGET=(6,4,0)
CACHE_BYTES=5*1024*1024
def quality(g):return max(0,min(2,int(getattr(g,"_perf_level",0))))
def ambient(g,theme):
    base=(156,140,120) if g.in_hub else LIGHT_AMBIENT.get(theme,(130,130,150))
    baseline=tuple(min(255,v+45) for v in base)
    if getattr(g,"_n9_reference",False):return baseline
    floor,_=PROFILES.get(theme,((177,177,177),(255,160,91)))
    # Never reduce the old ambient lighting; in active guardian/ambush arenas
    # keep hazards and the player clearly visible.
    minimum=188 if g.boss or g.amb_active is not None else 0
    return tuple(max(a,b,minimum) for a,b in zip(baseline,floor))

def start(g):
    g._n9_sources=[]
    if getattr(g,"_n9_room",None) is not g.room:
        g._n9_room=g.room
        g._n9_cache=ByteCache(CACHE_BYTES,40)
        g._n9_doors=None

def emit(g,s,cam,x,y,color,radius,strength):
    if not g.opts["light"] or getattr(g,"_n9_reference",False):
        SPR.glow(s,x,y,color,radius,strength);return
    # A tiny local flame glow, under SPR's registered-light radius threshold.
    SPR.glow(s,x,y,color,10,strength*.5)
    if not hasattr(g,"_n9_sources"):g._n9_sources=[]
    wx,wy=round(x+cam[0]),round(y+cam[1])
    theme=g.room.theme_at(int(wx//TILE),int(wy//TILE))
    tint=PROFILES.get(theme,(None,color))[1]
    # Preserve the actual warm source color, tempered by the biome palette.
    tint=tuple(round(.60*a+.40*b) for a,b in zip(color,tint))
    g._n9_sources.append((wx,wy,tint,round(radius/16)*16,strength))

def ray_mask(room,wx,wy,radius,color,steps=24):
    """Sample visibility in world coordinates, then softly filter the static
    RGB field. A blocked ray retains only a faint reflected component."""
    steps=max(8,min(32,int(steps)))
    field=pygame.Surface((steps,steps))
    for j in range(steps):
        for i in range(steps):
            dx=((i+.5)/steps*2-1)*radius
            dy=((j+.5)/steps*2-1)*radius
            d=math.hypot(dx,dy)/radius
            if d>=1:continue
            q=(1-d)**1.6
            if not room.line_clear(wx,wy,wx+dx,wy+dy):q*=.14
            field.set_at((i,j),tuple(round(v*.68*q) for v in color))
    return pygame.transform.smoothscale(field,(radius*2,radius*2))

def mask(g,source,detail):
    wx,wy,c,radius,_=source
    key=(wx,wy,c,radius,detail)
    im=g._n9_cache.get(key)
    if im is None:
        im=ray_mask(g.room,wx,wy,radius,c,24 if detail==0 else 16)
        g._n9_cache[key]=im
    return im

def apply(g,cam,theme,lights):
    if not g.opts["light"]:return
    s=g.screen;lm=g.lightmap;w,h=lm.get_size()
    q=quality(g)
    target=ambient(g,theme)
    # Smooth transitions even between different neighboring biome families.
    blend=1-(1-.075)**(60*max(0.,min(.075,getattr(g,"_vortex_render_dt",1/60))))
    for i in range(3):g.amb_cur[i]+=(target[i]-g.amb_cur[i])*blend
    base=tuple(max(0,min(255,round(v))) for v in g.amb_cur)
    low=q==2 or getattr(g,"_web_low_detail",False)
    if low:
        # Keep the whole dynamic light list, but at the lowest tier use
        # quarter-resolution for the soft lighting field only.
        scale=.25 if q==2 and not getattr(g,"_n9_reference",False) else .5
        size=(max(1,round(w*scale)),max(1,round(h*scale)))
        small=getattr(g,"_small_lightmap",None)
        if small is None or small.get_size()!=size:
            small=g._small_lightmap=pygame.Surface(size,0,lm)
        dest=small
    else:dest=lm;scale=1.
    dest.fill(base)
    # Preserve every existing dynamic combat light, without casting new
    # shadows over hostile projectiles, guardians or combat telegraphs.
    for x,y,col,rad,st in lights:
        # Very small lights below the quantization threshold retain at
        # least a four-pixel soft glow on the reduced map.
        scaled_radius=rad*1.15*scale
        if scale==.25:scaled_radius=max(4,scaled_radius)
        SPR.glow(dest,x*scale,y*scale,col,scaled_radius,min(1.,st*1.8))
    # Stable nearest visible sources, budget independent of level size.
    sources=getattr(g,"_n9_sources",())
    cx,cy=cam
    visible=[a for a in sources if -a[3]<a[0]-cx<w+a[3] and -a[3]<a[1]-cy<h+a[3]]
    visible.sort(key=lambda a:((a[0]-cx-w/2)**2+(a[1]-cy-h/2)**2,a[0],a[1]))
    doors=frozenset(g.room.active_doors)
    if getattr(g,"_n9_doors",None)!=doors:
        g._n9_cache.clear();g._n9_doors=doors
    budget=0 if low else BUDGET[q]
    for i,source in enumerate(visible[:8]):
        wx,wy,c,radius,st=source;x,y=(wx-cx)*scale,(wy-cy)*scale
        if i<budget:
            im=mask(g,source,q)
            dest.blit(im,(round(x-radius),round(y-radius)),special_flags=pygame.BLEND_RGB_ADD)
        else:
            SPR.glow(dest,x,y,c,radius*scale*.9,min(.55,st))
    g._n9_drawn=min(budget,len(visible))
    if low:pygame.transform.scale(dest,(w,h),lm)
    s.blit(lm,(0,0),special_flags=pygame.BLEND_RGB_MULT)
