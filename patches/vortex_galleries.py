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

def rare_annex(room,seed):
    """Rare optional treasure chamber in previously solid rock.
    Only the versioned new campaign generator uses it.
    """
    info=room.vortex_gallery
    room.vortex_annex=None
    if not info or (seed*31+room.id*7)%5!=0:return room
    lo,hi,roof,floor=(info[k] for k in ("lo","hi","roof","floor"))
    for direction in ((1,-1) if seed%2 else (-1,1)):
        edge=hi if direction>0 else lo
        cols=tuple(edge+direction*i for i in range(1,11))
        outer=edge+direction*11
        if not (2<=min(cols+(outer,)) and max(cols+(outer,))<room.w-2):continue
        if not all(room.tile(x,y)=="#" for x in cols+(outer,) for y in range(roof-1,floor+1)):continue
        if not all(room.tile(edge,y)=="." for y in range(floor-4,floor)):continue
        for x in cols:
            for y in range(roof,floor):
                room._vortex_base_changes.setdefault((x,y),room.grid[y][x])
                room.grid[y][x]="."
        guardian=len(room.spawns)
        theme=info["theme"]
        species={"coves":"spider","mines":"golem","panta":"slime","gel":"skeleton",
                 "cristall":"knight","tron":"knight","fortalesa":"knight","cripta":"skeleton"}[theme]
        room.spawn("E",cols[3],floor-1,dict(cls=species,size="mitja",elite=True,lvl=room.id//2))
        room.spawn("W",cols[-3],floor-1,dict(kind="cells",n=160+40*room.id,vortex_annex=True,vault_guard=guardian))
        room.chamber_profiles.append(("vortex_annex",cols,(floor,)*len(cols),(roof,)*len(cols),theme))
        room.torches.append((cols[5],roof+2))
        room.vortex_annex=dict(cols=cols,floor=floor,roof=roof,theme=theme,guardian=guardian)
        break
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

@lru_cache(maxsize=8)
def centerpiece(theme):
    """Eight distinct background landmarks. Paint at native half resolution,
    then nearest-neighbour scale; no collision or modification to player art."""
    import math
    p=THEMES[theme]
    s=pygame.Surface((152,88),pygame.SRCALPHA)
    rng=random.Random(331+sum(map(ord,theme))*13)
    shadow=shade(p["wall"],.37);stone=shade(p["wall"],.62)
    edge=shade(p["hi"],.59);glint=shade(p["accent"],.62)
    def poly(points,c):pygame.draw.polygon(s,c,points)
    def line(points,c,w=1):pygame.draw.lines(s,c,False,points,w)
    def rect(x,y,w,h,c):pygame.draw.rect(s,c,(x,y,w,h))
    def ellipse(x,y,w,h,c,width=0):pygame.draw.ellipse(s,c,(x,y,w,h),width)
    def pillar(x,y,h):
        rect(x-6,y,12,h,shadow);rect(x-4,y,8,h,stone)
        rect(x-6,y,3,h,edge)
        for q in range(y+8,y+h,9):line([(x-5,q),(x+5,q)],shadow)
    def gem(x,y,h,w):
        poly([(x-w,y),(x-w-2,y-h//3),(x+2,y-h),(x+w,y-h//3),(x+w-1,y)],shadow)
        poly([(x-w,y),(x-w-2,y-h//3),(x+2,y-h),(x,y)],stone)
        poly([(x,y),(x+2,y-h),(x+w,y-h//3),(x+w-1,y)],glint)
        line([(x-w-2,y-h//3),(x+2,y-h),(x,y)],edge)
    def arch(x,y,w,h):
        pts=[(x-w,y),(x-w,y-h//2),(x-w//2,y-h+10),(x,y-h),(x+w//2,y-h+10),(x+w,y-h//2),(x+w,y)]
        poly(pts,shadow);line(pts,stone,6);line(pts,edge)
    if theme=="coves":
        # Root cradle around a forgotten circular stone seal.
        ellipse(49,16,54,54,shadow);ellipse(52,19,48,48,stone,4);ellipse(59,26,34,34,edge,1)
        for q in range(8):
            a=q*math.tau/8
            x=76+int(math.cos(a)*20);y=43+int(math.sin(a)*20)
            line([(x,y),(76+int(math.cos(a)*24),43+int(math.sin(a)*24))],glint,2)
        for x,sign in ((24,1),(127,-1)):
            pts=[(x,0),(x+sign*10,19),(x+sign*2,36),(x+sign*23,54),(x+sign*13,82)]
            line(pts,shadow,11);line(pts,stone,6);line(pts,edge)
            for k in range(4):
                y=15+k*15
                line([(x+sign*8,y),(x+sign*(25+k*2),y+9)],stone,2)
    elif theme=="mines":
        # Lift engine: massive cog, counterweight and riveted support.
        pillar(34,8,72);pillar(118,8,72);rect(29,8,94,8,stone)
        for a in range(0,360,30):
            ang=math.radians(a);x=76+round(math.cos(ang)*28);y=44+round(math.sin(ang)*28)
            rect(x-3,y-3,6,6,stone)
        ellipse(49,17,54,54,shadow);ellipse(52,20,48,48,edge,3);ellipse(59,27,34,34,stone,2)
        for a in range(0,360,60):
            ang=math.radians(a);line([(76,44),(76+round(math.cos(ang)*22),44+round(math.sin(ang)*22))],stone,3)
        ellipse(70,38,12,12,glint);rect(110,36,16,24,shadow);rect(112,38,12,20,stone)
        for y in range(18,36,4):ellipse(117,y,3,5,edge,1)
    elif theme=="panta":
        # An overgrown glasshouse with giant tiered mushroom caps.
        arch(76,80,40,67)
        for x,y,h,w in ((38,78,40,18),(114,82,52,22),(77,75,27,12)):
            line([(x,y),(x-3,y-h//2),(x,y-h)],stone,5)
            poly([(x-w,y-h),(x-w+5,y-h-8),(x-4,y-h-13),(x+6,y-h-13),(x+w-4,y-h-7),(x+w,y-h)],stone)
            line([(x-w,y-h),(x,y-h+2),(x+w,y-h)],glint,2)
            for k in range(6):rect(x-w+3+k*max(2,w//3),y-h-3-rng.randrange(5),2,1,edge)
        for x in range(43,117,15):
            line([(x,13),(x-3,27),(x+2,43)],stone,2)
            ellipse(x-7,29,5,9,edge)
    elif theme=="gel":
        # Frozen waterfall with layered icicles and ice fractures.
        poly([(44,0),(112,0),(107,21),(116,42),(99,80),(50,80),(58,48),(42,23)],shadow)
        for x in range(48,111,8):
            h=rng.randint(35,76)
            poly([(x-4,0),(x+5,0),(x+3,h//2),(x-2,h)],stone)
            line([(x-4,0),(x-2,h)],edge)
        line([(66,6),(71,27),(62,44),(78,59),(72,80)],glint,2)
        line([(71,27),(90,33),(96,48)],edge)
        gem(34,82,35,10);gem(118,82,45,11)
    elif theme=="cristall":
        # A prismatic geode with distinct facets and dark inner cavity.
        poly([(25,75),(20,38),(43,10),(76,1),(112,12),(134,43),(128,76),(101,86),(49,86)],shadow)
        poly([(39,72),(34,40),(56,22),(78,15),(104,26),(121,49),(112,74)],stone)
        poly([(51,70),(47,44),(70,29),(98,38),(104,61),(91,75)],shadow)
        for x,y,h,w in ((41,80,43,9),(60,81,58,12),(87,82,70,13),(108,81,42,11)):
            gem(x,y,h,w)
    elif theme=="tron":
        # Crown-shaped tracery inside a broken royal stained-glass window.
        arch(76,80,40,75)
        for i,x in enumerate((53,76,99)):
            top=12+abs(i-1)*12
            poly([(x-8,72),(x-8,top+14),(x,top),(x+8,top+14),(x+8,72)],glint if i==1 else stone)
            line([(x,top),(x,72)],edge,2);line([(x-8,top+27),(x+8,top+27)],shadow)
        poly([(59,49),(56,35),(67,42),(76,30),(85,42),(96,35),(93,49)],edge)
        line([(60,52),(92,52)],glint,2)
        for x in (24,120):
            rect(x,10,8,38,stone);poly([(x,48),(x+4,42),(x+8,48)],stone)
    elif theme=="fortalesa":
        # Ruined watchtower crest, shield and chain.
        for x in (31,108):
            rect(x,16,14,66,shadow);rect(x+3,19,9,63,stone)
            for k in range(3):rect(x+k*5,10,3,7,stone)
            for y in range(25,82,10):line([(x+2,y),(x+12,y)],edge)
        poly([(49,20),(76,12),(103,20),(99,53),(76,75),(53,53)],shadow)
        poly([(53,23),(76,16),(99,23),(95,50),(76,69),(57,50)],stone)
        line([(54,24),(76,17),(98,24),(95,49),(76,68)],edge,2)
        line([(76,25),(76,57)],glint,3);line([(65,36),(87,36)],glint,3)
        for x in (42,111):
            for y in range(10,48,5):ellipse(x,y,4,6,edge,1)
    else:
        # Drowned archive: submerged arched shelving and a stone compass.
        arch(76,82,48,68)
        for x in (41,64,87,110):
            pillar(x,27,54)
        for y in (42,59,76):
            rect(38,y,76,3,edge)
            for x in range(46,111,6):
                h=rng.randint(4,11);rect(x,y-h,4,h,stone)
        ellipse(61,14,30,30,shadow);ellipse(64,17,24,24,edge,2)
        poly([(76,19),(81,29),(76,39),(71,29)],glint)
        for x in (32,116):
            line([(x,81),(x-3,67),(x+5,56)],stone,2)
    # Pixel-grain constrained to the painted silhouettes, never to empty air.
    for _ in range(1900):
        x=rng.randrange(152);y=rng.randrange(88);c=s.get_at((x,y))
        if c.a:s.set_at((x,y),(*shade(c[:3],rng.choice((.85,.94,1.05,1.16))),c.a))
    return pygame.transform.scale(s,(304,176))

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
    if -160<center-cx<s.get_width()+160:
        s.blit(centerpiece(info["theme"]),(round(center-cx-152),round(floor-cy-176)))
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
    annex=getattr(g.room,"vortex_annex",None)
    if annex:
        ac=(min(annex["cols"])+max(annex["cols"])+1)*TILE/2
        if -160<ac-cx<s.get_width()+160:
            s.blit(centerpiece(annex["theme"]),(round(ac-cx-152),round(floor-cy-176)))
            g.world_labels.append((ac,floor-152,"Cambra excepcional",THEMES[annex["theme"]]["accent"]))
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
