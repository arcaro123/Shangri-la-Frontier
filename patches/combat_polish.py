"""Game-only combat presentation, pacing and ordinary enemy coordination."""
import math
FAMILIES={
    "espasa":"sword","daga":"dagger","gran":"heavy","llanca":"thrust",
    "destral":"heavy","maca":"heavy","fuet":"whip","escut":"shield",
    "arc":"bow","ballesta":"crossbow","bacul_foc":"staff","bacul_gel":"staff",
    "tom_llamps":"staff","estoc":"thrust","katana":"sword","guadanya":"heavy",
    "daga_llancadissa":"throw","arc_llarg":"bow","bacul_veri":"staff"}
# Recovery floors are fractions of authored base recovery. Upgrades remain meaningful.
FLOORS={"heavy":.70,"shield":.78,"thrust":.65,"sword":.64,"dagger":.64,
        "whip":.66,"bow":.72,"crossbow":.75,"staff":.70,"throw":.68}
def family(a):return FAMILIES.get(a.get("id",a["w"].get("wid","")),"sword")
def balance(w,base):
    f=FAMILIES[w["wid"]]
    w["recovery"]=max(base["recovery"]*FLOORS[f],w["recovery"])
    w["startup"]=max(base["startup"]*.72,w["startup"])
    # Avoid extreme lunge stacking; shield is a defensive tool, not a dash.
    if f=="shield":w["lunge"]=min(70,w.get("lunge",70))
    if f=="heavy":w["lunge"]=min(110,w.get("lunge",90))
    if f=="whip":w["lunge"]=min(85,w.get("lunge",65))
    if f=="dagger":w["lunge"]=min(200,w.get("lunge",170))
    return w
def timing(a):
    w=a["w"];t=a["t"]
    start=max(.001,w["startup"]);active=max(.001,w["active"])
    recovery=max(.001,w["recovery"]*(1.4 if a.get("last") else 1))
    if t<start:return 0,max(0.,min(1.,t/start))
    if t<start+active:return 1,max(0.,min(1.,(t-start)/active))
    return 2,max(0.,min(1.,(t-start-active)/recovery))
def lerp(a,b,t):return a+(b-a)*t
def weapon_angle(a,original):
    stage,u=timing(a);f=family(a)
    if f in ("sword","dagger","heavy"):return original
    # In-game weapon overlay follows its attack family, not a generic sword swing.
    angles={"thrust":(-55,-12,0,-55),"whip":(45,-38,12,45),
            "shield":(0,0,0,0),"bow":(0,0,0,0),"crossbow":(-18,0,0,-18),
            "staff":(-80,-35,12,-80),"throw":(-70,-50,0,-70)}
    points=angles[f]
    return lerp(points[stage],points[stage+1],u)
def pose_index(a,clips):
    stage,u=timing(a);f=family(a)
    if f in ("sword","dagger","heavy"):return None
    # Reuse actual authored body frames, with held/aimed poses during release.
    paths={"thrust":((0,2),(6,7),(7,12)),
           "whip":((0,5),(6,9),(9,12)),
           "shield":((0,3),(6,6),(6,12)),
           "bow":((0,2),(6,6),(6,12)),
           "crossbow":((0,2),(6,6),(6,12)),
           "staff":((0,3),(6,7),(7,12)),
           "throw":((0,4),(6,8),(8,12))}
    lo,hi=paths[f][stage]
    return "light",min(clips["light"]-1,int(lerp(lo,hi,u)+.5))
ATTACK_STATES=frozenset(("windup","attack","pounce","slam","charge","leap","land_attack","swoop","air","drop"))
RANGED=frozenset(("Archer","Mage","Imp"))
HEAVY=frozenset(("Ogre","Golem","Charger","Knight"))
def nearby_attackers(g,e):
    from . import vortex_neighbors as VN
    source=getattr(g,"_enemy_ai_active",g.enemies)
    return sum(1 for o in VN.candidates(g,e,520,200,source)
               if o is not e and not o.dead and not o.boss and o.state in ATTACK_STATES
               and abs(o.cx-e.cx)<520 and abs(o.cy-e.cy)<200)
def can_start(g,e,limit=2):
    if e.boss:return True
    return g.attackers(e)<limit
def transition(e,previous):
    if e.boss:return
    if e.state=="windup" and previous!="windup":
        e._windup_length=max(.01,e.st)
    if e.state in ("recover","idle") and previous in ATTACK_STATES:
        e._recovery_until=e.t+.30
    if e.state=="idle" and previous=="recover":
        e.cool=max(.18,e.cool)
def tell(e,s,cam):
    # Small readable icon, no extra large glows or expensive per-frame surfaces.
    if e.boss or e.state!="windup" or e.stun>0:return
    import pygame
    total=max(.01,getattr(e,"_windup_length",.6))
    frac=max(0.,min(1.,1-e.st/total))
    x=round(e.cx-cam[0]);y=round(e.y-cam[1]-11)
    if not(-12<x<s.get_width()+12 and -12<y<s.get_height()+12):return
    col=(230,175,84) if type(e).__name__ in HEAVY else (223,219,168)
    pygame.draw.polygon(s,(24,23,31),[(x,y-6),(x+6,y),(x,y+6),(x-6,y)])
    pygame.draw.lines(s,col,True,[(x,y-6),(x+6,y),(x,y+6),(x-6,y)],1)
    pygame.draw.rect(s,col,(x-7,y+8,max(1,int(14*frac)),2))
