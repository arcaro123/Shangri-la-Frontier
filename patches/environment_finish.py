"""M8: native sprite scenery and water animation. Visual-only, bounded and room-local."""
import math
from functools import lru_cache
import pygame
from .settings import TILE
from . import sprites as SPR, terrain_detail as TD, spatial, biome_living as BL, ambient_detail as AD

# Use the exact native art palette and silhouettes already loaded by draw_decor.
# Never upscale an original sprite or replace it with a block drawing.
NATIVE={
 "coves":(("moss","fern","mushroom_s"),("stalactite","roots","stalactite_big")),
 "mines":(("ore","rubble","rock"),("chain","stalactite","chain")),
 "panta":(("shroom","fern","moss"),("vines","roots","vines")),
 "gel":(("icespike","moss","icespike"),("icespike_c","stalactite","icespike_c")),
 "cristall":(("crystal","crystal_big","crystal"),("crystal_c","stalactite","crystal_c")),
 "tron":(("grave","pot","rubble"),("banner","chain","banner")),
 "fortalesa":(("lamp","pot","ore"),("banner","chain","banner")),
 "cripta":(("pot","moss","grave"),("roots","vines","roots")),
}
WATER_THEMES=("coves","panta","cripta")
@lru_cache(maxsize=192)
def native_prop(theme,hanging,variant,frame):
    name=NATIVE[theme][int(hanging)][variant%3]
    src=TD.prop(theme,name)
    w,h=src.get_size()
    # Restrict art to the old anchor footprint. Downscale only if necessary.
    k=min(1.,40/w,63/h)
    if k<1:src=pygame.transform.scale(src,(max(1,int(w*k)),max(1,int(h*k))))
    w,h=src.get_size()
    s=pygame.Surface((48,64),pygame.SRCALPHA)
    if name in AD.SWAY or name in ("banner","chain"):
        amplitude=2 if name not in ("chain","banner") else 1.5
        phase=math.sin(frame*math.tau/8+variant*.6)*amplitude
        for y in range(h):
            q=y/max(1,h-1) if hanging else (h-1-y)/max(1,h-1)
            off=round(phase*q*q)
            s.blit(src,(24-w//2+off,y if hanging else 63-h+y),(0,y,w,1))
    else:s.blit(src,(24-w//2,0 if hanging else 63-h))
    return s

def blocked(g,x,y,old):
    if old(g,x,y):return True
    # Don't duplicate authored scene props, portals, benches or encounter art.
    if any(abs(x-o[1])<70 and abs(y-o[2])<84 for o in spatial.nearby(g.room,"decor",x-96,y-96,x+96,y+96)):return True
    if any(abs(x-o["x"])<160 and abs(y-o["y"])<150 for o in getattr(g,"expedition_objects",())):return True
    if any(abs(x-a)<75 and abs(y-b)<100 for a,b in getattr(g,"benches",())):return True
    if g.room.portal and abs(x-g.room.portal[0])<100 and abs(y-g.room.portal[1])<120:return True
    if any(abs(x-t.x)<85 and abs(y-t.y)<96 for t in getattr(g,"level_traps",())):return True
    return False

def fall_origin(room,x,y,theme):
    if theme not in WATER_THEMES:return None
    tx,fy=int(x//TILE),int(y//TILE)
    if not (1<=tx<room.w-1 and 4<=fy<room.h):return None
    if room.tile(tx,fy)!="#":return None
    # No water through a platform, door, secret wall or active arena.
    for a in getattr(room,"arenas",()):
        if a["tx0"]-1<=tx<=a["tx1"]+1 and abs(y-a["floor_px"])<300:return None
    if any(abs(x-l["x"])<64 and l["high"]-96<=y<=l["low"]+96 for l in getattr(room,"lifts",())):return None
    for d in range(1,8):
        if fy-d<1:return None
        tile=room.tile(tx,fy-d)
        if tile=="#":return (fy-d+1)*TILE if d>=4 else None
        if tile!="." or room.secret_hidden(tx,fy-d):return None
    return None

@lru_cache(maxsize=48)
def water_frame(theme,height,frame):
    """A narrow translucent trickle; native-size flecks, not a solid rectangle."""
    s=pygame.Surface((12,height),pygame.SRCALPHA)
    col={"coves":(129,171,179),"panta":(111,157,127),"cripta":(112,164,188)}[theme]
    for j in range(4):
        x=3+j*2
        for y in range(height):
            q=min(1.,(y+1)/7,(height-y+3)/12)
            phase=(y-frame*4+j*7)%29
            a=round((17+54*(phase<10)+13*(phase<19))*q)
            s.set_at((x,y),(*col,a))
            if phase<4 and j%2==0:s.set_at((x+1,y),(*col,round(a*.5)))
    return s

def puddles(g,cam):
    s=g.screen;cx,cy=cam;w,h=s.get_size()
    return [o for o in spatial.nearby(g.room,"decor",cx-60,cy-40,cx+w+60,cy+h+224)
            if o[0]=="puddle" and o[3]=="floor"]

def draw_water(g,cam):
    if getattr(g,"_detail_tracks",None) and g._detail_tracks.room is g.room:g._detail_tracks.draw(g,cam)
    if not g.opts.get("particles",True):return
    s=g.screen;cx,cy=cam;t=g.real_t
    if getattr(g,"_water_room",None) is not g.room:
        g._water_room=g.room;g._water_origins={}
    cache=g._water_origins;quality=getattr(g,"_perf_level",0)
    # Limit new work independent of total map size; don't stack light sources.
    falls=0;budget=(3,2,0)[min(2,max(0,quality))]
    for name,x,y,where,theme in puddles(g,cam)[:18]:
        key=(x,y)
        if key not in cache:
            cache[key]=fall_origin(g.room,x,y,theme) if AD.mix(int(x),int(y))%3!=1 else None
        origin=cache[key]
        sx,sy=round(x-cx),round(y-cy)
        if origin is not None and falls<budget:
            height=round(y-origin)
            if height>0:
                fr=water_frame(theme,height,int(t*10+x*.031)%8)
                s.blit(fr,(sx-6,round(origin-cy)));falls+=1
        if not -40<sy<s.get_height()+20:continue
        # Subtle reflections stay inside the original puddle. Grounded
        # player movement briefly widens the ripple; no simulation change.
        im=TD.prop(theme,"puddle");pw,ph=im.get_size()
        near=abs(g.player.cx-x)<pw*.55 and abs(g.player.y+g.player.h-y)<12 and g.player.on_ground
        moving=near and abs(g.player.vx)>25
        for j in range(2 if quality==0 else 1):
            q=(t*(1.1 if moving else .47)+j*.5+x*.009)%1
            rw=max(3,round((pw-5)*(.18+.82*q)));rh=max(2,min(ph-2,round(2+q*3)))
            c=tuple(round(v*(.72+.28*(1-q))) for v in (127,173,187))
            pygame.draw.ellipse(s,c,(sx-rw//2,sy-max(rh,ph//2),rw,rh),1)
        if moving and quality<2:
            for j in range(3):
                q=(t*4+j/3)%1
                px=sx+round((j-1)*7+g.player.vx*.008*q);py=sy-3-round(8*math.sin(math.pi*q))
                pygame.draw.rect(s,(117,160,169),(px,py,1,2))

def install():
    old_blocked=BL.blocked
    BL.prop=native_prop
    BL.blocked=lambda g,x,y:blocked(g,x,y,old_blocked)
    AD.ground=draw_water
