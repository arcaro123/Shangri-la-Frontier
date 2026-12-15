"""Exact map reveal and bounded static rendering helpers.
Never alter collision, AI, gameplay effects or simulation cadence.
"""
from functools import lru_cache
from math import isqrt
import pygame
from .performance import ByteCache
from .settings import TILE

@lru_cache(maxsize=32)
def spans(radius):
    # The native ellipse is dx**2/4+dy**2 <= radius**2.
    return tuple((dy,isqrt(4*(radius*radius-dy*dy))) for dy in range(-radius,radius+1))

def reveal(g,radius,tx,ty):
    room=g.room
    for dy,width in spans(radius):
        y=ty+dy
        if not 0<=y<room.h:continue
        row=g.reveal[y];lo=max(0,tx-width);hi=min(room.w,tx+width+1)
        if isinstance(row,bytearray):
            # Skip already discovered cells in C instead of Python. Hidden
            # secrets are tested live, so newly opened secrets can reveal.
            x=row.find(b"\x00",lo,hi)
            while x!=-1:
                if not room.secret_hidden(x,y):
                    row[x]=1;g.paint_map_cell(x,y)
                x=row.find(b"\x00",x+1,hi)
        else:
            for x in range(lo,hi):
                if not row[x] and not room.secret_hidden(x,y):
                    row[x]=1;g.paint_map_cell(x,y)

@lru_cache(maxsize=8)
def small_vignette(source,size):
    return pygame.transform.smoothscale(source,size)

def vignette(g,source,real):
    # At the lowest adaptive tier the decorative shadow is composited at
    # native world resolution before the existing world upscale. The world
    # itself, HUD, telegraphs and sprites use their original resolutions.
    if getattr(g,"_perf_level",0)>=2 and g.punch<=.002:
        g.world.blit(small_vignette(source,g.world.get_size()),(0,0))
        return True
    return False

def minimap_backdrop(g,atlas,slot,key,rect,w,h,subrect):
    """Reuse the whole static map backdrop until tile/viewport revision changes.
    The live player, boss, loot and other moving markers are still drawn
    every frame by native cartography. Grid and lift cues keep original art.
    """
    cache=getattr(g,"_fast_minimap",None)
    if cache is None:cache=g._fast_minimap={}
    # Include room/atlas identity and geometry, not only revision.
    px,py,pw,ph=rect
    full=(atlas,key,rect)
    entry=cache.get(slot)
    if entry is not None and entry[0]==full:return entry[1]
    from . import cartography as C
    s=pygame.Surface((pw,ph),pygame.SRCALPHA)
    pygame.draw.rect(s,C.INK,(0,0,pw,ph),border_radius=7)
    for x in range(12,pw,24):pygame.draw.line(s,(22,29,40),(x,2),(x,ph-2))
    for y in range(12,ph,24):pygame.draw.line(s,(22,29,40),(2,y),(pw-2,y))
    img=pygame.transform.scale(atlas.subsurface(subrect),(w,h))
    ox=(pw-w)//2;oy=(ph-h)//2
    s.blit(img,(ox,oy))
    cache[slot]=(full,s)
    return s

def visible_impact(im,cam,w,h):
    # Giant magic animation has a larger footprint, so its native renderer
    # remains unchanged. Ordinary impact particles extend less than 100 px.
    if len(im)>5 and im[5]=="giant_fire":return True
    return -100<im[0]-cam[0]<w+100 and -100<im[1]-cam[1]<h+100
