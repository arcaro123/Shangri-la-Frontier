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
    p=THEMES[theme];s=pygame.Surface((TILE,TILE),pygame.SRCALPHA)
    base=color(p["wall"],.83);hi=color(p["hi"],.87);dark=color(base,.55)
    pygame.draw.rect(s,dark,(0,2,32,10))
    pygame.draw.rect(s,base,(0,0,32,7))
    pygame.draw.line(s,hi,(0,1),(31,1),2)
    for x in (4+v,21+v):
        if theme in ("mines","fortalesa","tron","cripta"):
            pygame.draw.rect(s,color(hi,.62),(x,5,3,3))
        else:pygame.draw.line(s,color(hi,.65),(x,4),(x+4,6),1)
    return s
def chamber(g,cam):
    # Real chamber profiles already verify the roof and floor exist. Add
    # layered local motifs to them so they follow the generated geometry.
    r=g.room;s=g.screen;cx,cy=cam;vw,vh=s.get_size()
    for wx,roof,floor,theme,kind in getattr(r,"_wall_details",()):
        if theme not in THEME_KEYS or wx<cx-70 or wx>cx+vw+70 or floor<cy or roof>cy+vh:continue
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
