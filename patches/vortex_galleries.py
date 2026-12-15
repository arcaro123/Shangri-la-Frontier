"""VORTEX block 4–6: optional upper galleries with two independent entrances.
Never move old spawns, change the route RNG, remove old collision tiles on the
main floor, or renumber save identifiers. Geometry is checked before carving.
"""
from functools import lru_cache
import random
import pygame
from .settings import TILE
from .themes import THEMES

NAMES=("Galeria de les arrels","Pont de la ferreria","Jardí suspès","Galeria de gebrada",
       "Passatge dels prismes","Arxiu del tron","Camí dels vigilants","Galeria de les marees")
WEAPONS=(("daga","llanca"),("maca","destral"),("bacul_veri","fuet"),("bacul_gel","estoc"),
         ("tom_llamps","ballesta"),("katana","gran"),("escut","espasa"),("arc_llarg","guadanya"))

def candidate(room,cols,floors,ceilings,i):
    # A 24-tile gallery with a six-tile-high interior and two 5-wide shafts.
    xs=cols[i:i+24];fs=floors[i:i+24];cs=ceilings[i:i+24]
    if len(xs)!=24 or xs!=tuple(range(xs[0],xs[0]+24)):return None
    if max(fs)-min(fs)>2:return None
    lo,hi=xs[0],xs[-1];floor=min(cs)-2;roof=floor-6
    if roof<2 or lo<2 or hi>=room.w-2:return None
    if not all(room.tile(x,y)=="#" for x in range(lo-1,hi+2) for y in range(roof-1,floor+1)):return None
    shafts=(tuple(range(lo+1,lo+6)),tuple(range(hi-5,hi)))
    for shaft in shafts:
        # All new openings must be solid above the existing ceiling and
        # fully open below it. A shaft cannot cut an existing lift or route.
        for x in shaft:
            j=x-lo
            if fs[j]-floor>17:return None
            # Profile floors predate later spike-pit carving; require real solid ground.
            if room.tile(x,fs[j])!='#':return None
            if any(room.tile(x,y)!="#" for y in range(floor,cs[j])):return None
            if any(room.tile(x,y)!="." for y in range(cs[j],fs[j])):return None
        if any(abs(l["x"]/TILE-(shaft[0]+2))<5 and l["high"]/TILE<=max(fs) and l["low"]/TILE>=roof for l in room.lifts):return None
        if any(abs(px/TILE-(shaft[0]+2.5))<4 and roof-1<=py/TILE<=max(fs)+1
               for ch,px,py,_ in room.spawns if ch in "BWTMKQ"):return None
    return lo,hi,roof,floor,shafts

def extend(room,seed):
    if hasattr(room,"vortex_gallery"):return room
    room.vortex_gallery=None
    n=room.id
    if not isinstance(n,int) or not 0<=n<8:return room
    candidates=[]
    for kind,cols,fs,cs,theme in room.chamber_profiles:
        if kind!="tunnel" or theme=="exterior":continue
        for i in range(4,len(cols)-27,3):
            result=candidate(room,cols,fs,cs,i)
            if result:candidates.append((result,theme,cols[i:i+24],fs[i:i+24],cs[i:i+24]))
    if not candidates:return room
    rng=random.Random(seed*7237+n*191+826)
    (lo,hi,roof,floor,shafts),theme,cols,fs,cs=rng.choice(candidates)
    # Retain exact old tiles for legacy encounter-placement calculations.
    changes={};old_spawns=len(room.spawns)
    def put(x,y,ch):
        changes.setdefault((x,y),room.grid[y][x]);room.grid[y][x]=ch
    for x in range(lo,hi+1):
        for y in range(roof,floor):put(x,y,".")
    landings=[]
    for shaft in shafts:
        for x in shaft:
            j=x-lo
            for y in range(floor,cs[j]):put(x,y,".")
        # Continuous one-way ledges at most three tiles apart. A player can
        # climb on the centre line with ordinary jumps and descend by holding
        # the existing down control, without any unlock or double jump.
        bottom=fs[shaft[2]-lo]
        levels=tuple(sorted(set((floor,bottom)+tuple(range(bottom-3,floor,-3)))))
        for y in levels[:-1]:
            for x in shaft:
                if room.tile(x,y) in (".","="):put(x,y,"=")
                elif y==floor:put(x,y,"=")
        landings.append((shaft[2],levels))
    room.chamber_profiles.append(("vortex_gallery",tuple(range(lo,hi+1)),(floor,)*24,(roof,)*24,theme))
    center=(lo+hi)//2
    # Appending preserves every historic spawn slot. Existing chest handler
    # also handles unlock blueprints and saves the collected ID.
    wid=rng.choice(WEAPONS[n])
    room.spawn("W",center-2,floor-1,dict(kind="weapon",id=wid,vortex_gallery=True))
    room.spawn("W",center+2,floor-1,dict(kind="cells",n=80+20*n,vortex_gallery=True))
    room.torches.extend(((lo+7,roof+2),(hi-7,roof+2)))
    room.vortex_gallery=dict(lo=lo,hi=hi,roof=roof,floor=floor,theme=theme,shafts=shafts,weapon=wid,center=center,landings=tuple(landings))
    room._vortex_base_changes=changes
    room._vortex_base_spawn_count=old_spawns
    # Remove only old decoration that lost its backing when a shaft was cut.
    # Other existing assets, including those outside the new area, are untouched.
    from .map_geometry import supported
    left,right=lo*TILE,(hi+1)*TILE
    top,bottom=roof*TILE,max(fs)*TILE
    room.decor=[prop for prop in room.decor
        if not (left-192<=prop[1]<=right+192 and top-192<=prop[2]<=bottom+192)
        or supported(room,*prop[:4])]
    return room

def shade(c,f):return tuple(max(0,min(255,round(v*f))) for v in c)

@lru_cache(maxsize=24)
def architecture(theme,height,kind):
    # Pixel-painted modular rear wall pieces. Depth only, never a collision
    # or foreground surface; three silhouettes for natural, mine and palace.
    p=THEMES[theme];s=pygame.Surface((128,height),pygame.SRCALPHA)
    base=shade(p["wall"],.52);dark=shade(p["wall"],.30);edge=shade(p["hi"],.57)
    accent=shade(p["accent"],.65)
    natural=theme in ("coves","panta","gel","cristall")
    if natural:
        pts=[(10,height),(23,39),(40,12),(64,3),(88,12),(105,39),(118,height)]
        pygame.draw.lines(s,dark,False,pts,14)
        pygame.draw.lines(s,base,False,pts,9)
        pygame.draw.lines(s,edge,False,pts,2)
        for i in range(6):
            x=22+i*16;y=height-12-(i*17)%42
            if theme in ("gel","cristall"):
                pygame.draw.polygon(s,dark,[(x,y),(x-5,y-15),(x+2,y-29),(x+8,y-10)])
                pygame.draw.line(s,accent,(x+2,y-28),(x+3,y-9),2)
            else:
                pygame.draw.line(s,base,(x,8),(x+5,y),2)
                for k in range(3):pygame.draw.ellipse(s,edge,(x+2,y-9*k-8,5,8))
    else:
        pygame.draw.rect(s,dark,(8,20,20,height-20))
        pygame.draw.rect(s,dark,(100,20,20,height-20))
        pygame.draw.rect(s,base,(12,20,12,height-20))
        pygame.draw.rect(s,base,(104,20,12,height-20))
        for y in range(26,height,19):
            pygame.draw.line(s,edge,(12,y),(24,y))
            pygame.draw.line(s,edge,(104,y),(116,y))
        pts=[(9,34),(27,11),(64,1),(101,11),(119,34)]
        pygame.draw.lines(s,dark,False,pts,14)
        pygame.draw.lines(s,base,False,pts,9)
        pygame.draw.lines(s,edge,False,pts,2)
        for x in (24,104):
            pygame.draw.rect(s,accent,(x-3,42,6,9))
        if kind==1:
            pygame.draw.polygon(s,dark,[(45,28),(83,28),(83,84),(64,96),(45,84)])
            pygame.draw.line(s,accent,(64,39),(64,77),2)
    return s

@lru_cache(maxsize=24)
def gallery_relic(theme,kind):
    # Hand-authored 48x64 pixel-art silhouette, each material uses the biome's
    # palette; masonry plinth and framed inlay rather than a floating icon.
    p=THEMES[theme];s=pygame.Surface((48,64),pygame.SRCALPHA)
    dark=shade(p["wall"],.52);base=shade(p["wall"],.94);edge=shade(p["hi"],.78)
    jewel=shade(p["accent"],.9)
    pygame.draw.polygon(s,dark,[(4,60),(10,53),(10,44),(15,40),(33,40),(38,44),(38,53),(44,60),(44,63),(4,63)])
    pygame.draw.lines(s,edge,False,[(5,59),(12,52),(36,52),(43,59)],2)
    pygame.draw.rect(s,base,(12,44,24,7));pygame.draw.line(s,edge,(13,44),(34,44))
    if kind==0:
        pts=[(24,2),(34,16),(30,33),(24,40),(17,32),(14,16)]
        pygame.draw.polygon(s,dark,pts);pygame.draw.polygon(s,jewel,[(24,5),(31,17),(28,31),(24,36),(19,29),(17,17)])
        pygame.draw.polygon(s,edge,[(24,5),(24,34),(17,17)])
        pygame.draw.line(s,base,(24,7),(30,17),2)
    else:
        pygame.draw.polygon(s,dark,[(24,3),(36,13),(36,29),(24,40),(12,29),(12,13)])
        pygame.draw.polygon(s,base,[(24,6),(33,14),(33,28),(24,36),(15,28),(15,14)])
        pygame.draw.polygon(s,jewel,[(24,12),(30,21),(24,30),(18,21)])
        pygame.draw.line(s,edge,(24,12),(18,21),2)
    return s

def draw(g,cam):
    info=getattr(g.room,"vortex_gallery",None)
    if not info:return
    s=g.screen;cx,cy=cam;roof=info["roof"]*TILE;floor=info["floor"]*TILE
    if floor<cy or roof>cy+s.get_height():return
    for i,x in enumerate(range(info["lo"]+5,info["hi"]-4,4)):
        px=x*TILE+16-cx
        if -130<px<s.get_width()+130:
            s.blit(architecture(info["theme"],floor-roof,i%2),(round(px-64),round(roof-cy)))
    # Central architectural focal point: two carved relics and a suspended
    # chain, all world anchored. Animation is limited to light motes.
    center=info["center"]*TILE+TILE/2
    for i,offset in enumerate((-112,112)):
        wx=center+offset;x=round(wx-cx);y=round(floor-cy)
        if -40<x<s.get_width()+40:
            s.blit(gallery_relic(info["theme"],i),(x-24,y-64))
            if getattr(g,"_perf_level",0)<2:
                import math
                t=g.real_t
                color=shade(THEMES[info["theme"]]["accent"],.8)
                for j in range(5):
                    px=x+round(math.sin(t*.8+j*1.7)*12)
                    py=y-48-round((t*13+j*11)%36)
                    pygame.draw.rect(s,color,(px,py,2,2))
    # The interactive pedestal uses the same native art and is separate from
    # the two reward chests. It fades after a choice has been claimed.
    from . import vortex_attunements as VA
    o=VA.gallery_object(g)
    if o:
        x=round(o["x"]-cx);y=round(o["y"]-cy)
        if -40<x<s.get_width()+40:
            im=gallery_relic(info["theme"],1)
            if VA.claimed(g,o):
                im=im.copy();im.set_alpha(115)
            s.blit(im,(x-24,y-64))
    # A physical sign at each lower landing points towards the optional
    # upper route. Keep it behind actors and out of the platform silhouette.
    for tx,levels in info["landings"]:
        wx=(tx+.5)*TILE;wy=levels[-1]*TILE
        x=round(wx-cx);y=round(wy-cy)
        if -40<x<s.get_width()+40 and -20<y<s.get_height()+70:
            c=THEMES[info["theme"]]["accent"]
            pygame.draw.rect(s,(36,32,31),(x-20,y-63,40,28),border_radius=3)
            pygame.draw.rect(s,shade(c,.65),(x-20,y-63,40,28),1,border_radius=3)
            pygame.draw.lines(s,c,False,[(x-9,y-47),(x,y-56),(x+9,y-47)],2)
            pygame.draw.line(s,c,(x,y-56),(x,y-40),2)
        if abs(wx-g.player.cx)<125 and abs(wy-g.player.cy)<120:
            g.world_labels.append((wx,wy-78,NAMES[g.room.id],THEMES[info["theme"]]["accent"]))
