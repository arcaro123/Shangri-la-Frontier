"""N3: rare optional fantasy enemy variants with real state changes.
Original spawn IDs, size, health, damage, loot and collision remain unchanged.
"""
import random
from functools import lru_cache
import pygame
from .settings import TILE

SPECS={
 "archer":("Arquer de la boira",(139,192,202),"Després del tir, es recol·loca amb una pausa visible."),
 "knight":("Cavaller de bronze",(213,172,111),"Alterna ritmes i abaixa l'escut durant la recuperació."),
 "mage":("Teixidor del refugi",(151,207,168),"Canalitza una única cura petita a un aliat; es pot interrompre."),
}
BY_CLASS={"Archer":"archer","Knight":"knight","Mage":"mage"}
# The current biome pools use DarkElf (an Archer subclass) instead of Archer.
# Only a selected exceptional slot is converted; ordinary elf spawns stay intact.
SPAWN_KIND={"archer":"archer","darkelf":"archer","knight":"knight","mage":"mage"}
def levels(seed):
    # At most two opportunities per expedition, none in the introductory level.
    return tuple(sorted(random.Random(int(seed)*977+12303).sample(range(1,7),2)))
def candidate_indices(g):
    r=g.room
    out=[]
    for i,(tag,x,y,data) in enumerate(r.spawns):
        if tag!="E" or data.get("cls") not in SPAWN_KIND or data.get("elite"):continue
        if abs(x-r.start[0])<350 and abs(y-r.start[1])<200:continue
        if any(a["x0"]-96<=x<=a["x1"]+96 and abs(y-a["floor_px"])<320 for a in r.arenas):continue
        if any(abs(x-bx)<130 and abs(y-by)<100 for bx,by in g.benches):continue
        if any(abs(x-o["x"])<160 and abs(y-o["y"])<120 for o in g.expedition_objects):continue
        out.append(i)
    return out
def prepare(g):
    if g.in_hub or g.in_sanct:return
    layout=g.expedition_state.setdefault("n3_layout",{})
    if not isinstance(layout,dict):layout={};g.expedition_state["n3_layout"]=layout
    key=str(g.level_no)
    if key not in layout:
        eligible=candidate_indices(g) if g.level_no in levels(g.seed) and not getattr(g,"_restoring",False) else []
        rng=random.Random(int(g.seed)*65537+g.level_no*7+193)
        # Uniform selection among represented kinds first, rather than among
        # individual creatures. Abundant mages must not crowd out rarer kinds.
        groups={}
        for i in eligible:
            kind=SPAWN_KIND[g.room.spawns[i][3]["cls"]]
            groups.setdefault(kind,[]).append(i)
        layout[key]=rng.choice(groups[rng.choice(sorted(groups))]) if groups else None
    idx=layout[key]
    if type(idx) is not int or not 0<=idx<len(g.room.spawns):return
    tag,x,y,data=g.room.spawns[idx]
    if tag!="E" or data.get("cls") not in SPAWN_KIND or data.get("elite"):return
    kind=SPAWN_KIND[data["cls"]]
    for j,e in enumerate(g.enemies):
        if e.key!=(g.level_no,idx) or e.boss or e.elite or getattr(e,"_asc_kind",None) is not None:continue
        if data["cls"]=="darkelf" and type(e).__name__=="DarkElf":
            # DarkElf inherits Archer's AI and body. Preserve the instantiated
            # spawn's attributes (including scaling and geometry), but give it
            # Archer's authored draw and defeat path, without rerolling stats.
            from .entities import Archer
            state=random.getstate()
            try:new=Archer(x,y,e.key,size=data["size"],elite=False,lvl=data["lvl"])
            finally:random.setstate(state)
            corpse,corpse_strip=new.corpse,new.corpse_strip
            new.__dict__.update(vars(e));new.corpse,new.corpse_strip=corpse,corpse_strip
            if decorate(new,kind):g.enemies[j]=new
        elif BY_CLASS.get(type(e).__name__)==kind:decorate(e,kind)
        break

def decorate(e,kind):
    if kind not in SPECS or e.boss or e.elite or getattr(e,"_asc_kind",None) is not None or BY_CLASS.get(type(e).__name__)!=kind:return False
    if getattr(e,"_n3_kind",None)==kind:return True
    e._n3_kind=kind;e.name=SPECS[kind][0];e._n3_used=False;e._n3_cycle=0
    e._n3_shot=None;e._n3_target=None
    return True

def target(g,e):
    allies=[o for o in getattr(g,"_enemy_ai_active",g.enemies) if o is not e and not o.dead and not o.boss
            and 0<o.hp<o.max_hp*.72 and abs(o.cx-e.cx)<170 and abs(o.cy-e.cy)<100
            and g.room.line_clear(e.cx,e.cy,o.cx,o.cy)]
    return min(allies,key=lambda o:(o.hp/o.max_hp,abs(o.cx-e.cx))) if allies else None
def end_channel(e):
    e.state="idle";e.st=0.;e.vx=0.;e.cool=max(e.cool,.85);e._n3_target=None
def mage(e,dt,g,old):
    if e.state=="n3_channel":
        o=e._n3_target
        if e.stun>0 or e.blind>0 or o is None or o.dead or o not in g.enemies or abs(o.cx-e.cx)>180 or abs(o.cy-e.cy)>110 or not g.room.line_clear(e.cx,e.cy,o.cx,o.cy):
            end_channel(e);return
        e.vx=0;e.st=max(0.,e.st-dt)
        if e.st<=0:
            heal=min(o.max_hp-o.hp,o.max_hp*.15)
            if heal>0:
                o.hp+=heal;g.text(o.cx,o.y-10,"+"+str(round(heal)),(153,219,179))
                g.sfx.play("pickup")
            end_channel(e)
        return
    if e.state=="idle" and e.cool<=0 and e.on_ground and not e._n3_used and e.blind<=0 and e.can_see(g,340) and not g.boss and g.amb_active is None and g.attackers(e)<2:
        o=target(g,e)
        if o is not None:
            e._n3_used=True;e._n3_target=o;e.state="n3_channel";e.st=.95;e.vx=0.
            e.face=1 if o.cx>=e.cx else -1
            g.sfx.play("spell");return
    old(e,dt,g)
def archer(e,dt,g,old):
    if e.state=="n3_reposition":
        direction=-e.face
        if e.stun>0 or e.blind>0 or not e.on_ground or not e.safe_step(g.room,direction):
            e.state="idle";e.vx=0.;return
        e.st=max(0.,e.st-dt)
        e.vx=direction*95
        if e.st<=0:e.state="idle";e.vx=0.
        return
    if e._n3_shot is not None and e.state=="idle":
        # Complete the actual M0 release before beginning locomotion.
        if e.t-e._n3_shot<.42:e.vx=0.;return
        e._n3_shot=None
        if e.on_ground and e.can_see(g,420) and e.safe_step(g.room,-e.face):
            e.state="n3_reposition";e.st=.65;e.vx=-e.face*95;return
    before=getattr(e,"_m0_fired",None)
    old(e,dt,g)
    after=getattr(e,"_m0_fired",None)
    if after is not None and after!=before:e._n3_shot=after
def knight(e,dt,g,old):
    before=e.state
    old(e,dt,g)
    if before!="windup" and e.state=="windup":
        e._n3_cycle+=1
        e.st=max(e.st,.88 if e._n3_cycle%2 else .72)
    elif before=="attack" and e.state=="recover":
        e.st=max(e.st,.9)
def pose(e,clips,role,idx):
    # The channel uses the original spell preparation frames, not a new
    # fictitious sheet; the cast never creates a hostile projectile.
    if getattr(e,"_n3_kind",None)=="archer" and e.state=="n3_reposition":
        n=clips["walk"];return "walk",min(n-1,int((1-max(0.,min(1.,e.st/.65)))*n))
    if getattr(e,"_n3_kind",None)=="mage" and e.state=="n3_channel":
        n=clips["attack"];return "attack",min(n//2-1,int((1-max(0.,min(1.,e.st/.95)))*(n//2)))
    return role,idx
def mark(e,s,cam):
    kind=getattr(e,"_n3_kind",None)
    if kind not in SPECS:return
    x,y=round(e.cx-cam[0]),round(e.y-cam[1]-19);c=SPECS[kind][1]
    if not -20<x<s.get_width()+20 or not -20<y<s.get_height()+20:return
    # Small distinct field emblem below existing anticipation marker.
    if kind=="mage":
        pygame.draw.circle(s,c,(x-10,y),3,1)
        if e.state=="n3_channel":
            pygame.draw.rect(s,(24,32,31),(x-19,y-17,38,4))
            pygame.draw.rect(s,c,(x-18,y-16,max(1,round(36*(1-e.st/.95))),2))
    elif kind=="knight":
        pygame.draw.lines(s,c,True,[(x-13,y-3),(x-7,y-3),(x-7,y+2),(x-10,y+5),(x-13,y+2)],1)
        if e.state=="recover":pygame.draw.line(s,c,(x-17,y+8),(x+17,y+8),2)
    else:
        pygame.draw.lines(s,c,False,[(x-15,y-4),(x-10,y),(x-15,y+4)],1)
# Preserve Ascension's existing five-argument frame API.
_DRAW_KIND=None
@lru_cache(maxsize=180)
def variant_frame(name,role,idx,face,height):
    from . import pixel_enemies as PX,sprites as SPR
    fr=SPR.strip(f"exceptional/{name}_{role}.png",128)[idx]
    geo=PX.GEOMETRY[name];fr=SPR.scaled(fr,height/geo["height"])
    actual=fr.get_width()/128;ax=geo["x"]*actual;ay=geo["y"]*actual
    if face<0:fr=SPR.variant(fr,"flip");ax=fr.get_width()-ax
    return fr,ax,ay,actual

def install():
    from . import entities as E,bestiary as B,pixel_enemies as PX,impact_polish as IP
    old_frame=PX.frame
    def frame(name,role,idx,face,height):
        if _DRAW_KIND==name and name in SPECS:return variant_frame(name,role,idx,face,height)
        return old_frame(name,role,idx,face,height)
    PX.frame=frame
    def retain_material(cls):
        old_init=cls.__init__;old_draw=cls.draw
        def init(self,e,*a,**kw):
            old_init(self,e,*a,**kw);self._n3_kind=getattr(e,"_n3_kind",None)
        def draw(self,s,cam):
            global _DRAW_KIND
            before=_DRAW_KIND;_DRAW_KIND=getattr(self,"_n3_kind",None)
            try:return old_draw(self,s,cam)
            finally:_DRAW_KIND=before
        cls.__init__=init;cls.draw=draw
    retain_material(PX.PixelDeath);retain_material(IP.ArcherDefeat)
    old_variant=B.variant_for
    B.variant_for=lambda e:SPECS[e._n3_kind][0] if getattr(e,"_n3_kind",None) in SPECS else old_variant(e)
    for cls,kind,action in ((E.Archer,"archer",archer),(E.Knight,"knight",knight),(E.Mage,"mage",mage)):
        old=cls.ai
        def wrapped(e,dt,g,old=old,kind=kind,action=action):
            if getattr(e,"_n3_kind",None)==kind:return action(e,dt,g,old)
            return old(e,dt,g)
        cls.ai=wrapped
    old_hit=E.Enemy.hit
    def hit(e,dmg,kbx,kb,g,tags=()):
        if getattr(e,"_n3_kind",None)=="mage" and e.state=="n3_channel":end_channel(e)
        return old_hit(e,dmg,kbx,kb,g,tags)
    E.Enemy.hit=hit
    old_knight=E.Knight.hit
    def guard(e,dmg,kbx,kb,g,tags=()):
        if getattr(e,"_n3_kind",None)=="knight" and e.state=="recover":
            return E.Enemy.hit(e,dmg,kbx,kb,g,tags)
        return old_knight(e,dmg,kbx,kb,g,tags)
    E.Knight.hit=guard
    old_render=E.Enemy.render
    def render(e,s,cam):
        global _DRAW_KIND
        before=_DRAW_KIND;_DRAW_KIND=getattr(e,"_n3_kind",None)
        try:old_render(e,s,cam);mark(e,s,cam)
        finally:_DRAW_KIND=before
    E.Enemy.render=render
