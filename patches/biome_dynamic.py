"""Seeded, local biome cycles. No mandatory route, collision, trap or boss is changed."""
import math,random,pygame
from .settings import TILE

# theme: event title, warning length, active length, open length, tint, speed factor, reward
RULES={
 "coves":("Esquerda antiga",2.0,5.0,8.0,(116,169,157),.78,24),
 "mines":("Veta sepultada",2.4,4.0,9.0,(219,128,63),.65,38),
 "panta":("Marea del pantà",3.0,7.0,8.0,(75,165,128),.63,30),
 "gel":("Desglaç",2.5,6.0,8.0,(124,198,235),.69,30),
 "cristall":("Creixement cristal·lí",2.5,6.0,9.0,(164,137,231),.75,35),
 "tron":("Pulsació corrupta",3.0,5.0,8.0,(178,98,153),.72,40),
 "fortalesa":("Forn ancestral",2.8,5.0,9.0,(235,138,68),.74,34),
 "cripta":("Marea espectral",3.0,6.0,8.0,(96,191,187),.70,34),
}
RADIUS=68
def eligible(g,tx,ty):
    r=g.room;x=tx*TILE+TILE//2;y=ty*TILE
    if r.theme_at(tx,ty) not in RULES:return False
    if not all(r.tile(tx+d,ty)=="#" and r.tile(tx+d,ty-1)=="." and r.tile(tx+d,ty-2)=="." for d in (-2,-1,0,1,2)):return False
    if any(abs(x-xx)<175 and abs(y-yy)<145 for _,xx,yy,_ in getattr(r,"spawns",())):return False
    if any(abs(x-l["x"])<170 and l["high"]-96<=y<=l["low"]+96 for l in getattr(r,"lifts",())):return False
    if any(abs(x-tr.x)<150 and abs(y-tr.y)<120 for tr in getattr(g,"level_traps",())):return False
    if any(abs(x-bx)<140 and abs(y-by)<120 for bx,by in getattr(g,"benches",())):return False
    if r.portal and abs(x-r.portal[0])<170 and abs(y-r.portal[1])<150:return False
    # All boss arenas, not just the currently active one, remain unchanged.
    for e in getattr(g,"enemies",()):
        if getattr(e,"boss",False) and getattr(e,"arena",None):
            lo,hi=e.arena
            if lo-100<=x<=hi+100 and abs(y-e.floor_px)<420:return False
    return True
def generate(g):
    r=g.room;rng=random.Random(int(g.seed)*104729+int(g.level_no)*8191)
    if getattr(g,"in_hub",False) or getattr(g,"in_sanct",False):return []
    candidates=[]
    # Stable independent RNG; no modification to combat or level generation.
    for ty in range(3,r.h-1):
        for tx in range(3,r.w-3):
            if (tx+3*ty)%3 or r.tile(tx,ty)!="#" or r.tile(tx,ty-1)!=".":continue
            if eligible(g,tx,ty):candidates.append((tx,ty,r.theme_at(tx,ty)))
    from . import vortex_fractures as DF
    rng.shuffle(candidates);out=[]
    limit=3 if DF.rank(g)>=4 else 2
    for tx,ty,theme in candidates:
        x=tx*TILE+TILE//2;y=ty*TILE
        if any(abs(x-o["x"])<330 and abs(y-o["y"])<220 for o in out):continue
        out.append(dict(x=x,y=y,theme=theme,phase="dormant",t=0.,delay=1.5+rng.random()*2,
                        key=f"{g.seed}:{g.level_no}:{tx}:{ty}",claimed=False))
        if len(out)==limit:break
    return out
def sites(g):
    if getattr(g,"_dynamic_room",None) is not g.room:
        g._dynamic_room=g.room;g._dynamic_sites=generate(g)
        claims=g.meta.get("biome_cache_claims",{})
        for o in g._dynamic_sites:o["claimed"]=o["key"] in claims
    return g._dynamic_sites
def close(p,o,radius):
    return abs(p.cx-o["x"])<radius and abs(p.cy-(o["y"]-32))<84
def claim(g,o):
    if o["claimed"]:return False
    claims=g.meta.setdefault("biome_cache_claims",{})
    if o["key"] in claims:o["claimed"]=True;return False
    from .entities import Pickup
    reward=RULES[o["theme"]][-1]
    drop=Pickup("cell",o["x"],o["y"]-24)
    drop.value=reward
    g.pickups.append(drop)
    o["claimed"]=True
    claims[o["key"]]=1
    while len(claims)>512:del claims[next(iter(claims))]
    g.save_meta()
    g.show_msg(f"Reserva del bioma descoberta! +{reward} cèl·lules",2.5)
    g.sfx.play("pickup")
    return True
def tick(g,dt):
    p=g.player
    p._biome_move_factor=1.
    if getattr(g,"in_hub",False) or getattr(g,"in_sanct",False) or getattr(g,"boss",None) or getattr(g,"amb_active",None) is not None:return
    if getattr(p,"dead",False):return
    for o in sites(g):
        rule=RULES[o["theme"]];name,warn,active,open_time,col,slow,reward=rule
        phase=o["phase"]
        # Timers advance only while playing; distant sites do not activate.
        if phase=="dormant":
            if close(p,o,270):
                o["delay"]-=dt
                if o["delay"]<=0:
                    o["phase"]="warning";o["t"]=warn
                    g.show_msg(name+" · està a punt de canviar",2.)
            continue
        o["t"]-=dt
        if o["t"]<=0:
            nxt={"warning":("active",active),"active":("open",open_time),"open":("rest",9.),"rest":("warning",warn)}[phase]
            o["phase"],o["t"]=nxt
            from . import vortex_fractures as DF
            if phase=="warning" and DF.rank(g)>=4:o["t"]*=1.25
            if close(p,o,250):
                if nxt[0]=="open" and not o["claimed"]:g.show_msg(name+" · reserva accessible!",2.)
                elif nxt[0]=="warning":g.show_msg(name+" · canvi imminent",1.8)
        phase=o["phase"]
        if phase=="active" and close(p,o,RADIUS) and not getattr(p,"roll_t",0)>0:
            p._biome_move_factor=min(p._biome_move_factor,slow)
        elif phase=="open" and close(p,o,40):claim(g,o)
def line(s,c,points,w=1):
    pygame.draw.lines(s,c,False,[(round(x),round(y)) for x,y in points],w)
def color(c,k):return tuple(max(0,min(255,round(v*k))) for v in c)
def draw(g,cam):
    if getattr(g,"in_hub",False) or getattr(g,"in_sanct",False):return
    s=g.screen;w,h=s.get_size()
    for o in sites(g):
        x=round(o["x"]-cam[0]);y=round(o["y"]-cam[1])
        if not (-100<x<w+100 and -80<y<h+120):continue
        name,warning,active,open_time,c,slow,reward=RULES[o["theme"]]
        theme=o["theme"];phase=o["phase"];t=o["t"]
        q=1. if phase=="active" else .1 if phase in ("open","rest","dormant") else max(.15,1-t/warning)
        # Three ground markers communicate the affected area without giant floating labels.
        for dx in (-RADIUS,0,RADIUS):
            pygame.draw.line(s,color(c,.48),(x+dx-5,y-2),(x+dx+5,y-2),2)
        if phase=="warning":
            k=.45+.45*math.sin(t*9)**2
            line(s,color(c,k),[(x-RADIUS,y-4),(x-RADIUS,y-11),(x+RADIUS,y-11),(x+RADIUS,y-4)],2)
        if theme in ("panta","cripta"):
            # Anchored rising water/mist, never drawn below or through the floor.
            depth=round(8+q*37);overlay=pygame.Surface((RADIUS*2,depth+4),pygame.SRCALPHA)
            overlay.fill((*color(c,.66),62))
            points=[(i,round(2+2*math.sin(i*.08+g.real_t*2.7))) for i in range(0,RADIUS*2,4)]
            line(overlay,(*color(c,.84),155),points)
            s.blit(overlay,(x-RADIUS,y-depth))
        elif theme in ("cristall","gel"):
            # Growth and thaw are tied to the phase, not purely decorative animation.
            for j in range(5):
                xx=x-46+j*23;hh=round(5+q*(18+(j*13)%26))
                pygame.draw.polygon(s,color(c,.44),[(xx-7,y),(xx-5,y-hh*.35),(xx+4,y-hh),(xx+8,y)])
                line(s,color(c,.9),[(xx-5,y-hh*.35),(xx+4,y-hh),(xx+2,y-2)],1)
        elif theme in ("mines","coves"):
            for j in range(5):
                xx=x-45+j*23;hh=round(5+q*(8+(j*11)%16))
                pygame.draw.polygon(s,color(c,.31),[(xx-10,y),(xx-6,y-hh*.7),(xx+3,y-hh),(xx+11,y)])
                line(s,color(c,.61),[(xx-6,y-hh*.7),(xx+3,y-hh),(xx+11,y)])
            if phase=="active":
                for j in range(8):
                    xx=x-54+(j*37)%109;yy=y-8-int((g.real_t*(17+j*2)+j*19)%48)
                    pygame.draw.rect(s,color(c,.57),(xx,yy,2,2))
        else:
            for j in range(5):
                xx=x-44+j*22;hh=round(6+q*(14+j%3*8))
                line(s,color(c,.57),[(xx-7,y-1),(xx,y-hh),(xx+7,y-1)],2)
        if phase=="open" and not o["claimed"]:
            pygame.draw.polygon(s,color(c,.9),[(x,y-28),(x+11,y-15),(x,y-3),(x-11,y-15)],2)
            pygame.draw.polygon(s,color(c,.6),[(x,y-23),(x+6,y-15),(x,y-8),(x-6,y-15)])
        else:
            pygame.draw.rect(s,color(c,.34),(x-8,y-8,16,6))
            pygame.draw.line(s,color(c,.61),(x-8,y-8),(x+7,y-8))
        if phase in ("warning","active","open"):
            total={"warning":warning,"active":active,"open":open_time}[phase]
            pygame.draw.rect(s,(24,26,32),(x-21,y-48,42,4))
            pygame.draw.rect(s,color(c,.8),(x-20,y-47,max(1,round(40*min(1,max(0,t/total)))),2))
