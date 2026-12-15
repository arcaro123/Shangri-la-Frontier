"""Distinct living ambience, terrain-anchored props, and cosmetic trap materials.
The engine's existing collisions, damage, trap timers, and biome mechanics are untouched.
"""
from functools import lru_cache
import math,pygame
from .settings import TILE
from . import sprites as SPR
# ground prop, hanging prop, particles, local light, haze tint
STYLE={
 "coves":("moss","drip","dust",(118,173,164),(43,72,80)),
 "mines":("ore","chain","ember",(230,125,62),(93,49,33)),
 "panta":("fungus","vine","spore",(106,214,155),(41,91,67)),
 "gel":("ice","icicle","snow",(137,202,240),(60,101,145)),
 "cristall":("crystal","shard","spark",(161,142,255),(76,56,125)),
 "tron":("relic","banner","ash",(210,144,122),(97,53,92)),
 "fortalesa":(" brazier","flag","ember",(236,124,70),(93,53,59)),
 "cripta":("urn","root","mote",(108,192,185),(46,87,104)),
}
def tint(c,q):
    return tuple(max(0,min(255,round(x*q))) for x in c)
def hash2(x,y):
    return ((x*73856093)^(y*19349663)^(x*y*83492791))&0xffffffff
def lines(s,c,points,w=1):
    pygame.draw.lines(s,c,False,[(round(x),round(y)) for x,y in points],w)
def crystal(s,x,y,h,w,c,lean=0):
    p=[(x-w,y),(x-w*.8,y-h*.28),(x+lean,y-h),(x+w,y-h*.3),(x+w*.7,y)]
    pygame.draw.polygon(s,tint(c,.49),p)
    pygame.draw.polygon(s,tint(c,.78),[p[0],p[1],p[2],(x,y-h*.18)])
    lines(s,c,[p[1],p[2],(x,y-h*.18)])
def fungus(s,x,y,h,w,c):
    lines(s,tint(c,.48),[(x,y),(x-1,y-h*.55),(x+1,y-h)],3)
    p=[(x-w,y-h+2),(x-w+2,y-h-3),(x-3,y-h-6),(x+4,y-h-6),(x+w-2,y-h-3),(x+w,y-h+2)]
    pygame.draw.polygon(s,tint(c,.67),p)
    lines(s,c,p[:5])
    pygame.draw.line(s,tint(c,.42),(x-w+2,y-h+3),(x+w-2,y-h+3))
@lru_cache(maxsize=256)
def prop(theme,hanging,variant,frame):
    s=pygame.Surface((48,64),pygame.SRCALPHA)
    name=STYLE[theme][int(hanging)].strip();c=STYLE[theme][3]
    b=32 if hanging else 63
    wave=math.sin(frame*math.tau/8+variant*.8)
    if name=="moss":
        for i in range(5):lines(s,tint(c,.45+i*.07),[(7+i*7,b),(8+i*7+wave*2,b-5-i%3*3),(6+i*7+wave*4,b-11-i%3*2)],2)
        for i in range(3):pygame.draw.circle(s,tint(c,.75),(12+i*11,b-3),2)
    elif name in ("ore","ice","crystal"):
        for i in range(3):
            h=(13,25,18)[i]+variant*2;crystal(s,12+i*11,b,h,4+i%2,c,(-4,2,5)[i])
        if name=="ore":pygame.draw.line(s,tint(c,.38),(6,b-1),(41,b-1),3)
    elif name=="fungus":
        fungus(s,12,b,10+variant,7,c)
        fungus(s,27,b,19+variant*2,11,c)
        fungus(s,39,b,8,5,tint(c,.78))
    elif name in ("relic","urn"):
        pygame.draw.polygon(s,tint(c,.33),[(8,b),(12,b-5),(16,b-5),(16,b-25),(31,b-25),(31,b-5),(36,b-5),(40,b)])
        if name=="relic":
            pygame.draw.polygon(s,tint(c,.61),[(23,b-31),(32,b-20),(23,b-11),(15,b-20)],2)
            pygame.draw.line(s,tint(c,.7),(23,b-26),(23,b-15),2)
        else:
            pygame.draw.ellipse(s,tint(c,.64),(13,b-28,22,25))
            pygame.draw.ellipse(s,tint(c,.33),(17,b-28,14,5))
            pygame.draw.line(s,tint(c,.8),(15,b-16),(32,b-16))
    elif name=="brazier":
        pygame.draw.rect(s,tint(c,.34),(18,b-13,12,13))
        pygame.draw.polygon(s,tint(c,.52),[(11,b-16),(37,b-16),(32,b-10),(16,b-10)])
        pygame.draw.polygon(s,tint(c,.85),[(15,b-17),(19,b-28),(23+wave*3,b-38),(27,b-26),(31,b-31),(34,b-17)])
        pygame.draw.polygon(s,(247,192,107),[(20,b-17),(25,b-29),(29,b-17)])
    elif name=="chain":
        for i in range(6):
            x=22+round(wave*i*.45)
            pygame.draw.ellipse(s,tint(c,.44),(x-3,i*7,6,9),2)
    elif name in ("vine","root"):
        pts=[(22,0)]+[(22+math.sin(i*.8+wave*.4)*6,i*8) for i in range(1,7)]
        lines(s,tint(c,.36),pts,4);lines(s,tint(c,.62),pts)
        for i,(x,y) in enumerate(pts[1:]):
            if i%2==0:pygame.draw.ellipse(s,tint(c,.67),(round(x)-6,round(y),8,4))
    elif name in ("icicle","shard"):
        for i in range(3):
            x=12+i*11;h=19+((i+variant)%3)*10
            pygame.draw.polygon(s,tint(c,.53),[(x-5,0),(x+5,0),(x+1,h)])
            lines(s,tint(c,.83),[(x-5,0),(x+1,h)])
    elif name in ("banner","flag"):
        pts=[(11,0),(36,0),(36+wave*2,29),(30+wave*3,45),(23+wave*4,37),(13+wave*3,46)]
        pygame.draw.polygon(s,tint(c,.39),pts)
        lines(s,tint(c,.66),[pts[0],pts[-1]],2)
        pygame.draw.line(s,tint(c,.67),(23,5),(round(23+wave*2),28),2)
    elif name=="drip":
        lines(s,tint(c,.44),[(17,0),(23,11),(21,19)])
        y=22+frame*4;pygame.draw.line(s,tint(c,.72),(21,y),(21,y+3),2)
    return s
def spawn_buckets(room):
    # The geometry is fixed per generated room. Spatial indexing avoids
    # scanning the entire spawn list for every visible decorative candidate.
    source=getattr(room,"_living_spawn_source",None)
    if source is not room.spawns or getattr(room,"_living_spawn_count",-1)!=len(room.spawns):
        buckets={}
        for _,x,y,_ in room.spawns:buckets.setdefault(int(x//128),[]).append((x,y))
        room._living_spawn_buckets=buckets
        room._living_spawn_source=room.spawns
        room._living_spawn_count=len(room.spawns)
    return room._living_spawn_buckets

def blocked(g,wx,wy):
    # Decorative props should not compete with lifts, chests, portals or trap tells.
    for l in getattr(g.room,"lifts",()):
        if abs(wx-l["x"])<70 and l["high"]-80<=wy<=l["low"]+32:return True
    buckets=spawn_buckets(g.room)
    for bucket in range(int((wx-42)//128),int((wx+42)//128)+1):
        for x,y in buckets.get(bucket,()):
            if abs(wx-x)<42 and abs(wy-y)<66:return True
    return False
def anchored(g,cam):
    r=g.room;s=g.screen;cw,ch=s.get_size();cx,cy=cam;t=g.real_t
    if getattr(g,"_living_room",None) is not r:
        g._living_room=r;g._living_cells={}
    cache=g._living_cells
    # Inspect only visible terrain cells, and cache validated anchor decisions.
    # Bounded density prevents clutter or many light calls in browser builds.
    x0=max(1,int(cx//TILE)-2);x1=min(r.w-1,int((cx+cw)//TILE)+3)
    y0=max(1,int(cy//TILE)-2);y1=min(r.h-1,int((cy+ch)//TILE)+3)
    low=getattr(g,"_perf_level",0)>=2;lit=0
    # Cache deterministic candidate coordinates per tile-aligned viewport.
    # This avoids rehashing hundreds of visible cells every render.
    key_view=(x0,x1,y0,y1,low)
    if getattr(g,"_living_view",None)!=key_view or getattr(g,"_living_view_room",None) is not r:
        g._living_view_room=r;g._living_view=key_view
        g._living_candidates=[]
        for ty in range(y0,y1):
            for tx in range(x0,x1):
                h=hash2(tx,ty)
                if h%13==0 and not (low and h%2):g._living_candidates.append((tx,ty,h))
    for tx,ty,h in g._living_candidates:
            key=(tx,ty)
            if key not in cache:
                result=None
                if r.tile(tx,ty)=="#":
                    theme=r.theme_at(tx,ty)
                    if theme in STYLE:
                        for hanging,dy in ((False,-1),(True,1)):
                            if all(r.tile(tx+dx,ty+dy)=="." and r.tile(tx+dx,ty+dy*2)=="." for dx in (-1,0,1)):
                                wx=tx*TILE+TILE//2;wy=(ty+(1 if hanging else 0))*TILE
                                if not blocked(g,wx,wy):result=(theme,hanging,wx,wy,h%3)
                                break
                cache[key]=result
            data=cache[key]
            if not data:continue
            theme,hanging,wx,wy,var=data
            frame=0 if low else int(t*(3.4 if theme=="fortalesa" else 2.1)+h%8)%8
            x=round(wx-cx);y=round(wy-cy);im=prop(theme,hanging,var,frame)
            s.blit(im,(x-24,y if hanging else y-63))
            if not hanging and theme in ("mines","panta","gel","cristall","fortalesa","cripta") and lit<(2 if low else 6):
                strength=.19+.05*math.sin(t*2.7+var)
                SPR.glow(s,x,y-14,STYLE[theme][3],43 if low else 58,strength);lit+=1
@lru_cache(maxsize=8)
def haze(theme):
    s=pygame.Surface((256,48),pygame.SRCALPHA)
    col=STYLE[theme][4]
    for y in range(48):
        alpha=round(14*math.sin(math.pi*y/47)**2)
        for x in range(0,256,8):
            a=round(alpha*(.62+.38*math.sin(x*.024+y*.07)**2))
            pygame.draw.rect(s,(*col,a),(x,y,8,1))
    return s
def air(g,cam,theme):
    if theme not in STYLE or not g.opts.get("particles",True):return
    s=g.screen;r=g.room;w,h=s.get_size();t=g.real_t
    name=STYLE[theme][2];c=STYLE[theme][3];low=getattr(g,"_perf_level",0)>=2
    # Slow horizontal wisps below characters, not opaque smoke.
    if not low and theme in ("panta","gel","cripta","mines","tron"):
        im=haze(theme)
        for j in range(2):
            x=-int(cam[0]*.16+t*(4+j*2))%256-256
            y=h-100-j*55
            while x<w:
                s.blit(im,(x,y));x+=256
    count=9 if low else 24
    for i in range(count):
        seed=hash2(i+13,len(theme)*41+i)
        # World-space periodic drift; pause uses the same scene time.
        a=seed%617;xx=(seed%1103+math.sin(t*.51+i)*12+t*(4 if name=="snow" else 2)-cam[0]*.88)%w
        speed={"dust":6,"ember":-19,"spore":-8,"snow":15,"spark":-5,"ash":9,"mote":-4}[name]
        yy=(a+t*speed+math.sin(t*.76+i)*6-cam[1]*.83)%h
        x,y=round(xx),round(yy)
        if r.tile(int((x+cam[0])//TILE),int((y+cam[1])//TILE))!=".":continue
        flicker=.54+.29*math.sin(t*2.5+i*1.7)
        col=tint(c,flicker)
        if name=="snow":pygame.draw.line(s,col,(x,y),(x+1,y+2))
        elif name=="ember":pygame.draw.line(s,col,(x,y),(x,y-2))
        elif name=="spark" and i%4==0:
            pygame.draw.line(s,col,(x-2,y),(x+2,y));pygame.draw.line(s,col,(x,y-2),(x,y+2))
        else:pygame.draw.rect(s,col,(x,y,2 if i%3==0 else 1,2 if i%3==0 else 1))
@lru_cache(maxsize=48)
def trap_plate(theme,kind):
    c=STYLE[theme][3];s=pygame.Surface((40,9),pygame.SRCALPHA)
    if theme in ("gel","cristall"):
        for x in (4,13,22,31):pygame.draw.polygon(s,tint(c,.62),[(x,7),(x+3,1),(x+7,7)])
    elif theme in ("panta","coves"):
        for x in (3,12,21,30):lines(s,tint(c,.46),[(x,8),(x+2,3),(x+6,5)],2)
    else:
        pygame.draw.rect(s,tint(c,.28),(1,4,38,5))
        pygame.draw.line(s,tint(c,.58),(2,3),(37,3),2)
        for x in (5,34):pygame.draw.circle(s,tint(c,.77),(x,5),1)
    return s
def trap(g,tr,cam):
    # Only existing floor traps with a verified floor anchor. Original hazard
    # animation and timing remain visible on top of these biome materials.
    kind=type(tr).__name__
    if kind not in ("SpikeTrap","FireVent"):return
    r=g.room;tx,ty=int(tr.x//TILE),int((tr.y+2)//TILE)
    if r.tile(tx,ty)!="#":return
    theme=r.theme_at(tx,ty)
    if theme not in STYLE:return
    g.screen.blit(trap_plate(theme,kind),(round(tr.x-cam[0]-20),round(tr.y-cam[1]-8)))
