"""Boss identity and pacing, layered on existing animation and physics."""
import math,random
import pygame
from . import bosses as B, minibosses as M
IDENTITY={
 "KnightBoss":("El gran goblin","Desafiament de la tribu",(221,163,91),.49,.72),
 "DragonBoss":("Drac ancestral","El cel i la pedra",(241,151,78),.58,.85),
 "KingBoss":("El Rei Podrit","La darrera corona",(148,207,213),.62,.85),
 "CapitaBoss":("Ogre ancestral","El pas del gegant",(215,158,103),.53,.85),
 "GolemBoss":("Gòlem","La força de la pedra",(176,142,245),.56,.90),
 "SpiderQueen":("Reina aranya","La xarxa viva",(169,210,111),.46,.65),
 "GhostBoss":("Espectre","Ecos de la cripta",(140,209,246),.52,.72),
 "BlackKnight":("Cavaller negre","El jurament trencat",(239,125,133),.50,.75),
 "ArchMage":("Arximag","L’últim encanteri",(185,148,250),.56,.80),
}
def spec(b):
    return IDENTITY.get(type(b).__name__,IDENTITY["KnightBoss"])

def readable(b,gen):
    # Extend the actual simulation wait together with its visual tell;
    # do not change conditional yields, projectile speeds or damage.
    for delay in gen:
        if isinstance(delay,(int,float)) and b.tele>0 and abs(b.tele-delay)<.001:
            delay=max(delay,spec(b)[3]);b.tele=delay
        yield delay

def select(b,options):
    history=getattr(b,"_identity_history",[])
    fresh=[o for o in options if o.__name__ not in history[-2:]]
    opts=fresh or [o for o in options if o!=b.last] or options
    distance=abs(b.g.player.cx-b.cx)
    weights=[]
    for o in opts:
        name=o.__name__
        far=any(k in name for k in ("shot","shoot","beam","orb","rain","spike","summon","web","cast","breath"))
        near=any(k in name for k in ("swipe","slam","combo","slash","bite","smash"))
        weights.append(2.0 if (far and distance>200) or (near and distance<155) else 1.0)
    choice=random.choices(opts,weights=weights,k=1)[0]
    b._identity_history=(history+[choice.__name__])[-3:]
    return choice

# Replace the generic special pattern with seven distinct arena rhythms.
PROFILES={
 "KnightBoss":("Emblema de la tribu","stagger",.95,29),
 "CapitaBoss":("Resplendor del gegant","cross",1.10,34),
 "GolemBoss":("Pols de pedra","pillars",1.16,30),
 "SpiderQueen":("Trama de seda","web",1.05,23),
 "GhostBoss":("Ressonància espectral","echo",1.12,26),
 "BlackKnight":("Jurament trencat","duel",1.0,33),
 "ArchMage":("Anells arcans","orbit",1.18,26),
 "DragonBoss":("Ressonància del drac","cross",1.25,32),
 "KingBoss":("Corona fragmentada","orbit",1.30,30),
}
def zones(b,p,phase,chain=0,cycle=0):
    name,kind,delay,w=PROFILES[type(b).__name__]
    left,right=b.arena
    lo,hi=left+48,right-48;span=hi-lo
    if span<200:return []
    center=max(lo,min(hi,p.cx));bx=max(lo,min(hi,b.cx))
    side=1 if p.cx>=b.cx else -1
    patterns={
        "stagger":[center,center-side*110,center+side*110] if phase==2 else [center-side*130,center,center+side*130],
        "cross":[bx-130,bx+130] if not chain else [center-85,center+85],
        "pillars":[lo+span*.18,lo+span*.5,lo+span*.82] if not chain else [lo+span*.34,lo+span*.66],
        "web":[center-115,center+115] if phase==2 else [center-125,center,center+125],
        "echo":[center-side*95,center+side*100] if not chain else [center],
        "duel":[bx+side*88,bx+side*170] if not chain else [bx-side*88],
        "orbit":[lo+span*.13,lo+span*.39,lo+span*.65,lo+span*.91] if not chain else [lo+span*.26,lo+span*.52,lo+span*.78],
    }
    out=[]
    positions=patterns[kind]
    # Alternate the existing profile with an offset formation rather than
    # repeat identical pulses. All widths, tell times and recovery stay fair.
    if cycle%2 and not chain:
        positions=[lo+hi-x for x in positions]
    for x in positions:
        if lo<=x<=hi and all(abs(x-xx)>2*w+8 for xx,_,_ in out):
            out.append((x,b.floor_px,w))
    while sum(2*w for _,_,w in out)>.62*span:out.pop()
    # Keep a contiguous safe gap in the arena; never depend on an upgrade.
    while out:
        edges=sorted((x-w,x+w) for x,_,w in out)
        gaps=[edges[0][0]-lo]+[a[0]-z[1] for z,a in zip(edges,edges[1:])]+[hi-edges[-1][1]]
        if max(gaps)>=64:break
        out.pop()
    return out

def special_busy(b):
    """Normal actions must not overlap a prepared arena pattern or its recovery."""
    st=getattr(b,"_special",None)
    return bool(st and st["phase"]==b.phase() and
                (st["warning"]>0 or st["rest"]>0 or st["chain"]>0))

def install_patterns():
    from . import boss_patterns as P
    def tick(g,dt):
        b=g.boss
        if b is None or b.dead or not b.awake or type(b).__name__ not in PROFILES or not b.arena:return
        from . import vortex_fractures as DF
        fracture=DF.rank(g)
        if type(b).__name__ in ("DragonBoss","KingBoss") and fracture<5:return
        phase=b.phase();name,kind,tell,w=PROFILES[type(b).__name__];p=g.player
        if getattr(b,"_phase_change",0)>0:return
        state=getattr(b,"_special",None)
        if state is None:
            b._special=state=dict(phase=phase,cool=4.5,warning=0.,zones=[],chain=0,rest=0.,pulse=0.)
        if phase!=state["phase"]:
            state.update(phase=phase,cool=2.6,warning=0.,zones=[],chain=0,rest=0.,pulse=0.)
            g.boss_title=(b.title+" · Fase "+str(phase),2.)
        if phase==1 and fracture<5:return
        # A chain belongs to the same special; do not allow a normal script
        # to start between its two pulses. The normal AI still updates physics.
        if state["rest"]>0:state["rest"]=max(0.,state["rest"]-dt);return
        if state["warning"]>0:
            state["warning"]=max(0.,state["warning"]-dt)
            if state["warning"]>0:return
            color=spec(b)[2]
            for x,y,w in state["zones"]:
                g.burst(x,y-20,color,12,110,3,150,.36)
            if any(abs(p.cx-x)<w and y-92<p.cy<y+4 and g.room.line_clear(x,y-32,p.cx,p.cy) for x,y,w in state["zones"]):
                p.hurt((10+phase*2)/12,b.cx,g,source=name)
            state["zones"]=[];state["pulse"]=0.
            # Native recovery pose follows the arena pulse.
            b.idle_t=max(b.idle_t,.65)
            if (phase==3 or fracture>=5 and phase>=2) and state["chain"]==0 and kind in ("cross","pillars","echo","duel","orbit"):
                state["chain"]=1;state["cool"]=.65
            else:
                state["chain"]=0;state["rest"]=1.5;state["cool"]=5.5
                state["cycle"]=state.get("cycle",0)+1
            return
        state["cool"]-=dt
        if state["cool"]>0 or b.script is not None or b.tele>0 or b.swing>0:return
        state["zones"]=zones(b,p,phase,state["chain"],state.get("cycle",0))
        if not state["zones"]:
            state["chain"]=0;state["cool"]=2.;return
        state["warning"]=tell;state["pulse"]=tell
        g.sfx.play("trap_warning")
    def draw(g,cam):
        b=g.boss;state=getattr(b,"_special",None)
        if not state or not state["warning"] or type(b).__name__ not in PROFILES:return
        _,kind,_,_=PROFILES[type(b).__name__]
        c=spec(b)[2];s=g.screen
        for wx,wy,w in state["zones"]:
            x,y=round(wx-cam[0]),round(wy-cam[1])
            if not -80<x<s.get_width()+80 or not -30<y<s.get_height()+120:continue
            pygame.draw.rect(s,c,(x-w,y-92,2*w,92),1)
            pygame.draw.line(s,c,(x-w,y-2),(x+w,y-2),3)
            if kind in ("cross","duel"):
                pygame.draw.lines(s,c,False,[(x-w,y-18),(x,y-6),(x+w,y-18)],2)
            elif kind in ("web","orbit"):
                pygame.draw.circle(s,c,(x,y-23),min(w,18),2)
                pygame.draw.line(s,c,(x-10,y-33),(x+10,y-13),1)
            elif kind=="echo":
                for j in (8,16,24):pygame.draw.arc(s,c,(x-j,y-2*j-4,2*j,2*j),0,math.pi,1)
            elif kind=="pillars":
                pygame.draw.polygon(s,c,[(x-9,y-4),(x,y-48),(x+9,y-4)],2)
            else:pygame.draw.rect(s,c,(x-5,y-25,10,20),2)
            pygame.draw.rect(s,c,(x-w,y-97,max(1,round(2*w*state["warning"]/state["pulse"])),2))
    P.tick=tick;P.draw=draw

def combat_status(b):
    """Readable state derived from the native simulation, not an extra timer."""
    if b.dead or not b.awake:return None
    state=getattr(b,"_special",None)
    if state and state["phase"]==b.phase():
        if state["warning"]>0:
            label=PROFILES[type(b).__name__][0]
            return label,max(0.,min(1.,state["warning"]/max(.01,state["pulse"]))),spec(b)[2]
        if state["chain"]>0:return "Segona pulsació",None,spec(b)[2]
        if state["rest"]>0:return "Recuperació",min(1.,state["rest"]/1.5),(143,207,168)
    if b.tele>0:
        total=max(b.tele,getattr(b,"_identity_tell_max",0.))
        return "Preparació",min(1.,b.tele/total),spec(b)[2]
    if b.script is None and b.last is not None and b.idle_t>0:
        return "Recuperació",None,(143,207,168)
    return None

def draw_status(b,s,cam):
    value=combat_status(b)
    if not value:return
    from .bestiary import font
    label,progress,c=value
    x=round(b.cx-cam[0]);y=round(b.y-cam[1]-36)
    if not s.get_rect().collidepoint(x,y):return
    f=font(15)
    im=f.render(label,True,c)
    w=max(90,im.get_width()+16)
    x=max(w//2+2,min(s.get_width()-w//2-2,x))
    pygame.draw.rect(s,(19,24,32),(x-w//2,y,w,22),border_radius=3)
    pygame.draw.rect(s,c,(x-w//2,y,w,22),1,border_radius=3)
    s.blit(im,(x-im.get_width()//2,y+2))
    if progress is not None:
        pygame.draw.rect(s,c,(x-w//2+3,y+18,max(1,round((w-6)*progress)),2))

def install(Game):
    install_patterns()
    original_start=B.Boss.start
    def start(b,gen):
        return original_start(b,readable(b,gen))
    B.Boss.start=start
    original_mini=M.Mini.pick
    def pick(b):
        options=b.attacks()
        if not options:return original_mini(b)
        b.last=select(b,options)
        b.start(b.last())
    M.Mini.pick=pick
    # Keep regular movement/physics, but reserve the next attack decision
    # until the special telegraph, follow-up and visible recovery are over.
    for cls in (B.KnightBoss,M.CapitaBoss,M.GolemBoss,M.SpiderQueen,M.GhostBoss,M.BlackKnight,M.ArchMage):
        old_pick=cls.pick
        def gated_pick(b,_old=old_pick):
            if special_busy(b):
                b.idle_t=max(b.idle_t,.08)
                return
            return _old(b)
        cls.pick=gated_pick
    # Keep the existing attack families, encourage ground/air alternation.
    def dragon_pick(b):
        if special_busy(b):b.idle_t=max(b.idle_t,.08);return
        ph=b.phase()
        ground=[b.a_combo,b.a_breath]
        air=[b.a_leap]+([b.a_crystal_rain] if ph>=2 else [])
        previous=getattr(b,"_identity_air",False)
        b.last=select(b,ground if previous else air)
        b._identity_air=not previous
        b._flow_variant=1-int(getattr(b,"_flow_variant",0))
        b.start(b.last())
    B.DragonBoss.pick=dragon_pick
    original_ai=B.Boss.ai
    def ai(b,dt,g):
        running=b.script is not None
        old_tele=b.tele
        original_ai(b,dt,g)
        if b.tele>old_tele+.001 or (old_tele<=0<b.tele):b._identity_tell_max=b.tele
        elif b.tele<=0:b._identity_tell_max=0.
        if running and b.script is None:
            b.idle_t=max(b.idle_t,spec(b)[4])
    B.Boss.ai=ai
    def king_pick(b):
        if special_busy(b):b.idle_t=max(b.idle_t,.08);return
        phase=b.phase()
        options=([b.a_aimed,b.a_dive] if phase==1 else
                 [b.a_orbs,b.a_spikes,b.a_dive] if phase==2 else
                 [b.a_crown,b.a_aimed,b.a_dive,b.a_orbs])
        b.last=select(b,options)
        b._flow_variant=1-int(getattr(b,"_flow_variant",0))
        b.start(b.last())
    B.KingBoss.pick=king_pick
    original_intro=Game.start_boss
    def intro(g,b):
        result=original_intro(g,b)
        g.boss_title=(b.title+" · "+spec(b)[1],3.0)
        return result
    Game.start_boss=intro
    # Unique small heraldic marks and charge bar, using solid shapes as well as color.
    for cls in (B.KnightBoss,B.DragonBoss,B.KingBoss,M.CapitaBoss,M.GolemBoss,M.SpiderQueen,M.GhostBoss,M.BlackKnight,M.ArchMage):
        old=cls.draw
        def draw(b,s,cam,_old=old):
            _old(b,s,cam)
            if b.tele>0:b._identity_tell_max=max(b.tele,getattr(b,"_identity_tell_max",0.))
            draw_status(b,s,cam)
        cls.draw=draw
