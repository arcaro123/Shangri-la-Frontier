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

def install(Game):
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
    # Keep the existing attack families, encourage ground/air alternation.
    def dragon_pick(b):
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
        original_ai(b,dt,g)
        if running and b.script is None:
            b.idle_t=max(b.idle_t,spec(b)[4])
    B.Boss.ai=ai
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
            if b.dead or not b.awake or b.tele<=0:return
            color=spec(b)[2];x=round(b.cx-cam[0]);y=round(b.y-cam[1]-18)
            if not s.get_rect().collidepoint(x,y):return
            total=max(b.tele,getattr(b,"_identity_tell_max",0.))
            b._identity_tell_max=total
            pygame.draw.rect(s,(24,24,31),(x-22,y,44,5))
            pygame.draw.rect(s,color,(x-21,y+1,max(1,round(42*b.tele/max(.01,total))),3))
            pygame.draw.polygon(s,color,[(x,y-8),(x+4,y-4),(x,y),(x-4,y-4)],1)
        cls.draw=draw
