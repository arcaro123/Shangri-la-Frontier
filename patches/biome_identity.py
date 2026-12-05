"""Biome-specific silhouettes and destination seals. Decorative, collision-neutral."""
import pygame
from .themes import THEMES
THEME_KEYS=("coves","mines","panta","gel","cristall","tron","fortalesa","cripta")
def seal(s,x,y,theme,scale=1):
    if theme not in THEME_KEYS:return
    c=THEMES[theme]["accent"];d=THEMES[theme]["wall"]
    def points(seq):return [(round(x+a*scale),round(y+b*scale)) for a,b in seq]
    def lines(seq,w=1):pygame.draw.lines(s,c,False,points(seq),max(1,round(w*scale)))
    def poly(seq):pygame.draw.polygon(s,d,points(seq));pygame.draw.lines(s,c,True,points(seq),max(1,round(scale)))
    if theme=="coves":
        poly([(-13,10),(-9,-5),(0,-13),(8,-4),(13,10)]);lines([(-7,6),(0,-4),(7,6)])
    elif theme=="mines":
        poly([(-14,-4),(-4,-10),(10,-10),(14,-4),(4,1),(-1,13),(-6,13),(-2,1)])
    elif theme=="panta":
        for z in (-8,0,8):lines([(0,13),(z,4),(z,-7),(z+4,-12)],2)
    elif theme=="gel":
        for a,b in [((-12,0),(12,0)),((-6,-10),(6,10)),((-6,10),(6,-10))]:lines([a,b],2)
    elif theme=="cristall":
        poly([(0,-15),(10,-4),(5,14),(-6,14),(-11,-4)]);lines([(0,-15),(0,14)])
    elif theme=="tron":
        poly([(-14,8),(-12,-7),(-5,0),(0,-10),(5,0),(12,-7),(14,8)])
    elif theme=="fortalesa":
        poly([(-12,-12),(12,-12),(10,4),(0,14),(-10,4)]);lines([(0,-8),(0,8)])
    elif theme=="cripta":
        for z in (-7,1,9):lines([(-13,z),(-7,z-4),(0,z),(7,z+4),(13,z)],2)

def install(Game):
    old=Game.draw_door
    def door(g,x,y,biome,state,sun=False):
        result=old(g,x,y,biome,state,sun)
        if biome in THEME_KEYS:
            # Door's original frame and state remain visible.
            for dx in (-43,43):
                seal(g.screen,int(x+dx),int(y-72),biome,.62)
        return result
    Game.draw_door=door
    from . import biome_depth as BD
    original=BD.chamber
    def chamber(g,cam):
        original(g,cam)
        if getattr(g,"_perf_level",0)>=2:return
        s=g.screen;cx,cy=cam;w,h=s.get_size()
        for wx,roof,floor,theme,kind in getattr(g.room,"_wall_details",()):
            if theme not in THEME_KEYS or floor-roof<145:continue
            x,y=int(wx-cx),int(roof-cy+45)
            if 24<x<w-24 and 24<y<h-24:seal(s,x,y,theme,.8)
    BD.chamber=chamber
