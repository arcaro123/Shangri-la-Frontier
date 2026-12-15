"""World-anchored visual integrations; never edit the collision grid."""
from functools import lru_cache
import math,pygame
from . import sprites as SPR
from .settings import TILE
from .themes import THEMES
THEME_KEYS=frozenset(("coves","mines","panta","gel","cristall","tron","fortalesa","cripta"))
def color(c,k):return tuple(max(0,min(255,int(v*k))) for v in c)
def background(g,cam,theme):
    h=g.screen.get_height()
    fraction=max(0.,min(1.,cam[1]/max(1,g.room.h*TILE-h)))
    for layer,speed in (("far",.065),("mid",.24),("near",.45)):
        if layer=="near" and getattr(g,"_perf_level",0)>=2:continue
        im=SPR.load(f"biome_depth/{theme}_{layer}.png",alpha=layer!="far")
        # Repeat only along the horizontal plane. Height is guaranteed to cover
        # the viewport, including native fullscreen modes.
        if im.get_height()<h:im=fit_height(theme,layer,h)
        y=-int(max(0,im.get_height()-h)*fraction)
        width=im.get_width();x=-int(cam[0]*speed)%width-width
        while x<g.screen.get_width():
            g.screen.blit(im,(x,y));x+=width

@lru_cache(maxsize=12)
def fit_height(theme,layer,height):
    im=SPR.load(f"biome_depth/{theme}_{layer}.png",alpha=layer!="far")
    return pygame.transform.scale(im,(round(im.get_width()*height/im.get_height()),height))
@lru_cache(maxsize=256)
def trim(theme,mask,variant):
    # The art is clipped to the solid tile's exact footprint.
    p=THEMES[theme];s=pygame.Surface((TILE,TILE),pygame.SRCALPHA)
    w=p["wall"];hi=p["hi"];ac=p["accent"]
    top,left,right,bottom=(bool(mask&k) for k in (1,2,4,8))
    col=color(w,.65);edge=color(hi,.74)
    if top:
        pts=[(0,2),(5,1),(10,3),(15,1),(22,2),(28,1),(31,2)]
        if theme in ("tron","fortalesa","cripta"):
            pygame.draw.rect(s,color(w,.8),(0,0,32,5))
            pygame.draw.line(s,edge,(0,1),(31,1),2)
            pygame.draw.line(s,col,(0,5),(31,5),2)
            x=4+variant*6;pygame.draw.line(s,col,(x,2),(x,6))
        else:
            pygame.draw.lines(s,col,False,[(x,y+3) for x,y in pts],3)
            pygame.draw.lines(s,edge,False,pts,2)
            for x in range(variant+2,30,7):
                if theme in ("coves","panta"):
                    pygame.draw.rect(s,color(ac,.43),(x,1,3,2))
                elif theme in ("gel","cristall","mines"):
                    pygame.draw.polygon(s,color(ac,.60),[(x,1),(x+2,0),(x+4,3),(x+1,5)])
    if left:pygame.draw.line(s,col,(1,0),(1,31),2)
    if right:pygame.draw.line(s,color(w,.53),(30,0),(30,31),2)
    if bottom:pygame.draw.line(s,color(w,.48),(0,30),(31,30),2)
    return s
def terrain(room,tx,ty,theme,v):
    if theme not in THEME_KEYS:return None
    mask=sum(bit for bit,dx,dy in ((1,0,-1),(2,-1,0),(4,1,0),(8,0,1)) if room.tile(tx+dx,ty+dy)!="#")
    return trim(theme,mask,v) if mask else None
@lru_cache(maxsize=128)
def platform(theme,v):
    """Eight distinct materials, readable continuous one-way ledge.
    The top pixel is the real collision height; no pixels below y=11.
    """
    import random
    p=THEMES[theme];s=pygame.Surface((TILE,TILE),pygame.SRCALPHA)
    base=color(p["wall"],.83);hi=color(p["hi"],.87);dark=color(base,.55)
    accent=color(p["accent"],.67)
    rng=random.Random(sum(map(ord,theme))*73+v*173)
    def line(c,a,b,width=1):pygame.draw.line(s,c,a,b,width)
    def rect(c,x,y,w,h):pygame.draw.rect(s,c,(x,y,w,h))
    rect(dark,0,2,32,10)
    rect(base,0,0,32,7)
    if theme=="coves":
        # Chipped slate with irregular moss pockets.
        pygame.draw.polygon(s,color(base,.77),[(0,5),(7,6),(10,9),(16,7),(23,11),(31,8),(31,5)])
        for x in (4+v%3,15,25):line(color(hi,.60),(x,3),(x+3,6))
        for x in (1,9,10,19,29):rect(accent,x,1,2,2)
    elif theme=="mines":
        # Riveted iron rails, alternating diagonal timber joints.
        rect(color(base,.65),0,3,32,3)
        for x in (5,23):
            rect(dark,x-1,4,4,4);rect(hi,x,4,2,2)
        for x in (0,16):
            line(color(base,1.14),(x,8),(x+3,11),2)
        line(color(accent,.72),(0,7),(31,7))
    elif theme=="panta":
        # Woven root bridge, no dangling collision silhouette.
        for x in range(-4,32,8):
            line(dark,(x,3),(x+8,11),3)
            line(color(base,1.10),(x,3),(x+8,11))
        for x in (3,12,24):
            rect(accent,x,1,3,2);rect(color(hi,.78),x+1,3,2,1)
    elif theme=="gel":
        # A continuous frosted upper rim and small transparent ice facets.
        pygame.draw.polygon(s,color(base,.76),[(0,5),(7,11),(12,5),(20,10),(25,5),(31,9),(31,3),(0,3)])
        for x in (6,16,27):
            line(color(hi,.66),(x,2),(x-2,8));line(accent,(x,5),(x+3,8))
    elif theme=="cristall":
        # Irregular violet crystal mosaic bonded to a dark sill.
        for x in range(0,32,8):
            pygame.draw.polygon(s,color(base,1.14),[(x,5),(x+4,2),(x+7,5),(x+5,9),(x+2,9)])
            line(accent,(x+4,2),(x+2,8))
            line(dark,(x+7,4),(x+5,9))
    elif theme=="tron":
        # Carved cornice with oxidised gold inlay and royal lozenges.
        line(accent,(0,3),(31,3));line(dark,(0,7),(31,7))
        for x in (8,24):
            pygame.draw.polygon(s,hi,[(x,5),(x+3,7),(x,10),(x-3,7)])
            rect(dark,x,7,1,1)
    elif theme=="fortalesa":
        # Heavy castellated masonry with inset metal straps.
        for x in (3,17):
            rect(color(base,.65),x,2,5,9);rect(color(hi,.64),x,2,1,8)
            rect(hi,x+2,4,2,2)
        line(dark,(0,8),(31,8))
    else:
        # Weathered underwater brick, turquoise mineral seams.
        for x in (7,20):
            line(dark,(x,3),(x,10));rect(accent,x+1,4,2,3)
        for x in (2,14,26):line(color(base,1.17),(x,8),(x+3,10))
    for _ in range(24):
        x=rng.randrange(32);y=rng.randrange(2,11);c=s.get_at((x,y))
        if c.a:s.set_at((x,y),(*color(c[:3],rng.choice((.91,1.08))),c.a))
    # Uniform lit edge: the same visual collision line for every material.
    line(hi,(0,0),(31,0),2)
    return s

def visible_wall_details(room,cx,cy,vw,vh):
    # Index immutable generated wall anchors once per room, in 256px buckets.
    # Preserve the original paint order, including overlapping silhouettes.
    source=getattr(room,"_wall_details",())
    cache=getattr(room,"_vortex_wall_index",None)
    if cache is None or cache[0] is not source or cache[1]!=len(source):
        bins={}
        for i,detail in enumerate(source):bins.setdefault(int(detail[0]//256),[]).append((i,detail))
        cache=room._vortex_wall_index=(source,len(source),bins)
    found=[]
    for b in range(int((cx-70)//256),int((cx+vw+70)//256)+1):
        found.extend(cache[2].get(b,()))
    for _,detail in sorted(found,key=lambda item:item[0]):
        wx,roof,floor,theme,kind=detail
        if theme in THEME_KEYS and cx-70<=wx<=cx+vw+70 and floor>=cy and roof<=cy+vh:
            yield detail

def chamber(g,cam):
    # Real chamber profiles already verify the roof and floor exist. Add
    # layered local motifs to them so they follow the generated geometry.
    r=g.room;s=g.screen;cx,cy=cam;vw,vh=s.get_size()
    for wx,roof,floor,theme,kind in visible_wall_details(r,cx,cy,vw,vh):
        x=round(wx-cx);y0=round(roof-cy);y1=round(floor-cy);h=y1-y0
        if h<100:continue
        p=THEMES[theme];base=color(p["wall"],.43);edge=color(p["hi"],.42)
        if theme in ("tron","fortalesa","cripta"):
            for dx in (-29,29):
                pygame.draw.rect(s,base,(x+dx-4,y0+9,8,h-12))
                pygame.draw.line(s,edge,(x+dx-4,y0+10),(x+dx-4,y1-4))
                pygame.draw.rect(s,edge,(x+dx-7,y1-5,14,4))
        elif theme=="mines":
            # Timber brace anchored to actual rock; no collision added.
            pygame.draw.line(s,base,(x-27,y1),(x+20,y0),5)
            pygame.draw.line(s,edge,(x-26,y1),(x+21,y0),1)
        elif theme=="panta":
            pts=[(x-18,y0),(x-10,y0+h*.19),(x-22,y0+h*.36),(x-14,y0+h*.52)]
            pygame.draw.lines(s,base,False,pts,4)
        else:
            pts=[(x-12,y0),(x-4,y0+h*.30),(x+7,y0+h*.44),(x-1,y0+h*.67),(x+12,y1)]
            pygame.draw.lines(s,base,False,pts,3)
def foreground(g,cam,theme):
    # Subtle depth only at screen edges. No dark overlay across the combat area.
    if theme not in THEME_KEYS:return False
    return True
