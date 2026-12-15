"""V11/V12: seeded, recognizable variants for new VORTEX expeditions.
Reuse the native, baked Ascension animation palettes and approved species.
Existing maps, geometry, enemy keys and all normal attack scripts stay intact.
"""
import random
from . import ascension as ASC, pixel_enemies as PX, approved_enemy_roster as R
from . import vortex_routes as VR
from .levels import LEVELS

KEY="vortex_variant_plan_v2"
RARE_NAME="Custodi de la cambra"
RARE_COLOR=(207,193,245)
# Each region favors two different existing personalities. Fast, persistent,
# warded and recovering enemies have visibly different authored palettes.
REGIONS=((0,1),(2,0),(3,0),(2,1),(2,3),(1,3),(0,2),(3,1))
def eligible(g,e):
    if e.dead or e.boss or e.elite or getattr(e,"_asc_kind",None) is not None or getattr(e,"_n3_kind",None) is not None:return False
    if type(e).__name__ not in R.NORMAL or PX.SPECIES.get(type(e).__name__) not in PX.INDEX:return False
    if not isinstance(e.key,tuple) or len(e.key)!=2 or e.key[0]!=g.level_no or type(e.key[1]) is not int:return False
    if not 0<=e.key[1]<len(g.room.spawns):return False
    tag,x,y,data=g.room.spawns[e.key[1]]
    if tag!="E":return False
    if abs(x-g.room.start[0])<350 and abs(y-g.room.start[1])<200:return False
    if any(a["x0"]-96<=x<=a["x1"]+96 and abs(y-a["floor_px"])<320 for a in g.room.arenas):return False
    if any(abs(x-bx)<130 and abs(y-by)<100 for bx,by in g.benches):return False
    if any(abs(x-o["x"])<160 and abs(y-o["y"])<120 for o in g.expedition_objects):return False
    return True
def plan(g):
    if not VR.variation(g) or not ASC.world(g) or ASC.second(g) or getattr(g,"_n4_snapshot",None) is not None:return
    tier=max(0,min(4,int(LEVELS[g.level_no]["tier"])))
    store=g.expedition_state.get(KEY)
    if not isinstance(store,dict):store={};g.expedition_state[KEY]=store
    key="%s:%s"%(g.seed,g.level_no)
    if key not in store:
        rng=random.Random(int(g.seed)*104729+g.level_no*593+71)
        candidates=sorted((e for e in g.enemies if eligible(g,e)),key=lambda e:e.key[1])
        groups={}
        for e in candidates:groups.setdefault(type(e).__name__,[]).append(e.key[1])
        from . import vortex_fractures as DF
        count=min(len(groups),1+tier//2+int(DF.rank(g)>=3)) if g.level_no else 0
        rows=[]
        for i in range(count):
            species=rng.choice(sorted(groups))
            idx=rng.choice(groups.pop(species))
            rows.append([idx,REGIONS[g.level_no][(i+rng.randrange(2))%2]])
        store[key]=rows
    rows=store[key]
    if not isinstance(rows,list):return
    mapping={row[0]:row[1] for row in rows if isinstance(row,list) and len(row)==2 and type(row[0]) is int and type(row[1]) is int and 0<=row[1]<4}
    for e in g.enemies:
        if eligible(g,e) and e.key[1] in mapping:
            ASC.mark_variant(e,mapping[e.key[1]])
    rare(g)
def rare(g):
    info=getattr(g.room,"vortex_annex",None)
    if not info or not VR.variation(g) or not ASC.world(g):return
    for e in g.enemies:
        if e.dead or e.boss or e.key!=(g.level_no,info["guardian"]):continue
        if PX.SPECIES.get(type(e).__name__) not in PX.INDEX:return
        if getattr(e,"_vortex_rare",False):return
        # A rare guard alternates a shorter defensive phase and a long
        # exposed phase. Use the existing shield palette and collision size.
        if getattr(e,"_asc_kind",None) is None:ASC.mark_variant(e,2)
        if e._asc_kind!=2:return
        e._vortex_rare=True;e.name=RARE_NAME;e.cells+=18+4*g.level_no
        e._vortex_rare_clock=0.
        e._asc_ward=0.
        return
def rare_tick(e,dt):
    if not getattr(e,"_vortex_rare",False) or e.dead:return
    e._vortex_rare_clock=(e._vortex_rare_clock+dt)%5.
    protected=e._vortex_rare_clock<1.4
    e._asc_ward=0. if protected else 2.
    e.vuln_mult=e._asc_vuln*(.58 if protected else 1.)
def draw_rare(e,s,cam):
    if not getattr(e,"_vortex_rare",False) or e.dead:return
    import pygame
    from .bestiary import font
    x=round(e.cx-cam[0]);y=round(e.y-cam[1]-36)
    if not -70<x<s.get_width()+70 or not -30<y<s.get_height()+30:return
    protected=e._vortex_rare_clock<1.4
    label="GUARDA" if protected else "OBERTURA"
    color=RARE_COLOR if protected else (159,219,182)
    pygame.draw.rect(s,(22,26,38),(x-43,y-4,86,20),border_radius=3)
    pygame.draw.rect(s,color,(x-43,y-4,86,20),1,border_radius=3)
    from . import sprites as SPR
    im=font(13).render(label,True,color);s.blit(im,(x-im.get_width()//2,y))
def install():
    from . import entities as E, exceptional_enemies as N3, bestiary as B
    old_prepare=N3.prepare
    def prepare(g):
        old_prepare(g)
        if not VR.variation(g) or not ASC.world(g) or getattr(g,"_n4_snapshot",None) is not None:return
        if not ASC.second(g):plan(g)
        else:rare(g)
    N3.prepare=prepare
    old_tick=ASC.variant_tick
    def tick(e,dt):
        old_tick(e,dt);rare_tick(e,dt)
    ASC.variant_tick=tick
    old_render=E.Enemy.render
    def render(e,s,cam):
        old_render(e,s,cam);draw_rare(e,s,cam)
    E.Enemy.render=render
    old_variant=B.variant_for
    def variant(e):
        if getattr(e,"_vortex_rare",False):return RARE_NAME
        k=getattr(e,"_asc_kind",None)
        if type(k) is int and 0<=k<len(ASC.NAMES):return ASC.NAMES[k]
        return old_variant(e)
    B.variant_for=variant
