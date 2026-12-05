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

from functools import lru_cache

LANDMARKS={
 "coves":"Paret dels primers caminants","mines":"Estructura de l’antiga veta",
 "panta":"Santuari de les arrels","gel":"Arc del desglaç",
 "cristall":"Pilar de ressonància","tron":"Pòrtic de les corones",
 "fortalesa":"Baluard del jurament","cripta":"Arxiu sota l’aigua",
}
@lru_cache(maxsize=24)
def landmark(theme,variant=0):
    s=pygame.Surface((80,78),pygame.SRCALPHA)
    p=THEMES[theme];w=p["wall"];hi=p["hi"];ac=p["accent"]
    def tone(c,k):return tuple(round(v*k) for v in c)
    d=tone(w,.47);m=tone(w,.83);e=tone(hi,.73);a=tone(ac,.62)
    def rect(c,x,y,ww,hh):pygame.draw.rect(s,c,(x,y,ww,hh))
    def poly(c,pts):pygame.draw.polygon(s,c,pts)
    def line(c,pts,ww=1):pygame.draw.lines(s,c,False,pts,ww)
    def slab(x,y,ww,hh):
        rect(d,x,y,ww,hh);rect(m,x+1,y+1,ww-2,hh-2);rect(e,x+1,y+1,ww-2,1)
        for k in range(y+8,y+hh,9):rect(d,x+1,k,ww-2,1)
    if theme=="coves":
        poly(d,[(5,76),(6,25),(22,7),(47,5),(72,22),(75,76)])
        poly(m,[(12,73),(13,29),(25,12),(45,10),(65,25),(68,73)])
        for i in range(3):seal(s,23+i*17,38+(i%2)*10,theme,.58)
        line(e,[(15,20),(29,10),(46,8),(63,19)])
        slab(6,72,68,5)
    elif theme=="mines":
        for xx in (8,64):slab(xx,8,7,67)
        slab(4,9,72,8);line(e,[(14,68),(63,17)],5);line(d,[(15,67),(64,17)],2)
        pygame.draw.circle(s,d,(39,37),14,4);pygame.draw.circle(s,e,(39,37),12,1)
        for i in (-8,0,8):line(m,[(39+i,25),(39+i,48)],2)
        line(a,[(39,50),(39,67)]);slab(31,67,16,8)
    elif theme=="panta":
        for k in range(5):
            x=9+k*15
            line(d,[(x,0),(x+(-1)**k*8,22),(x-4,45),(x+5,73)],8)
            line(m,[(x,1),(x+(-1)**k*8,22),(x-4,45),(x+5,73)],3)
        slab(22,56,35,18)
        for xx in (16,63):
            for i in range(4):line(a,[(xx,68),(xx+(i-2)*5,57-i*2)],2)
    elif theme=="gel":
        for xx in (8,60):slab(xx,23,11,52)
        poly(m,[(8,26),(18,8),(40,1),(62,8),(71,26),(61,28),(51,14),(40,10),(29,14),(18,28)])
        line(e,[(10,24),(20,9),(40,3),(60,9),(70,24)],2)
        for xx,h in ((17,12),(32,19),(48,12),(61,16)):poly(a,[(xx-2,13),(xx+4,13),(xx,13+h)])
        seal(s,40,44,theme,.83)
    elif theme=="cristall":
        for xx,top,wide in ((15,36,9),(32,15,12),(49,3,14),(65,29,9)):
            poly(d,[(xx-wide,74),(xx-wide,top+14),(xx,top),(xx+wide,top+10),(xx+wide,74)])
            poly(m,[(xx,top),(xx+wide,top+10),(xx+wide,74),(xx,66)])
            line(e,[(xx,top),(xx,66),(xx-wide,74)],2)
        seal(s,48,29,theme,.70)
    elif theme=="tron":
        for xx in (7,63):slab(xx,18,10,57)
        poly(d,[(6,20),(16,7),(64,7),(74,20),(66,26),(58,15),(22,15),(14,26)])
        line(e,[(7,19),(16,8),(64,8),(73,19)])
        rect(d,30,17,20,45);rect(a,33,19,14,39);seal(s,40,35,theme,.78)
        slab(22,66,36,9)
    elif theme=="fortalesa":
        slab(6,11,17,64);slab(58,11,17,64);slab(20,9,40,9)
        for xx in range(7,74,13):slab(xx,3,8,8)
        rect(d,24,24,33,37);poly(m,[(26,26),(55,26),(53,45),(40,60),(27,45)])
        seal(s,40,39,theme,.83)
    else:
        for xx in (7,61):slab(xx,12,12,62)
        slab(19,11,42,7)
        for yy in (27,42,57):
            slab(24,yy,32,5)
            for i in range(5):rect((a,e,m,d)[(i+yy)%4],25+i*6,yy-9,4,8)
        for i in range(3):line(a,[(4,70-i*5),(16,67-i*5),(29,70-i*5),(42,67-i*5),(55,70-i*5),(75,67-i*5)])
    for i in range(variant+1):rect(e,37+i*3,74,2,2)
    return pygame.transform.scale(s,(160,156))

def install(Game):
    # Register with the existing exclusive effects channel before Sfx is created.
    from . import sound
    names=tuple("biome_"+theme for theme in THEME_KEYS)
    sound.EVENTS.extend(n for n in names if n not in sound.EVENTS)
    sound.GROUPS["world"]=sound.GROUPS["world"]+names
    for name in names:
        sound.EVENT_GROUP[name]="world";sound.COOLDOWNS[name]=4.;sound.PRIORITY[name]=1
    old_step=Game.step
    def step(g,dt):
        result=old_step(g,dt)
        if g.mode!="play" or g.in_hub or g.in_sanct or g.room is None or g.boss or g.amb_active is not None:
            g._biome_cue_candidate=None;g._biome_cue_elapsed=0.
            return result
        from .settings import TILE
        theme=g.room.theme_at(int(g.player.cx//TILE),int(g.player.cy//TILE))
        if theme not in THEME_KEYS:return result
        key=(g.seed,g.level_no,theme)
        if getattr(g,"_biome_cue_run",None)!=g.run_id:
            g._biome_cue_run=g.run_id;g._biome_cues=set()
        if key in g._biome_cues:return result
        if key!=getattr(g,"_biome_cue_candidate",None):
            g._biome_cue_candidate=key;g._biome_cue_elapsed=0.
        g._biome_cue_elapsed+=max(0.,min(.075,dt))
        if g._biome_cue_elapsed>=.8:
            g._biome_cues.add(key);g.sfx.play("biome_"+theme)
        return result
    Game.step=step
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
            if -100<x<w+100 and floor-roof>=160:
                im=landmark(theme,(int(wx)//160)%3)
                fy=int(floor-cy)
                if -40<fy<h+160:s.blit(im,(x-im.get_width()//2,fy-im.get_height()))
            if 24<x<w-24 and 24<y<h-24:seal(s,x,y,theme,.8)
    BD.chamber=chamber
