"""Same fixed arena and script for export and native browser benchmark.
The production game is not edited. A fresh memory-only test campaign is used.
"""
import random
from deepcells.game import Game, VW,VH
from deepcells.classes import CLASS_BY_ID
from deepcells.entities import Skeleton,Archer,Flyer
from deepcells import guardian_challenges as GC, vortex_routes as VR
from deepcells.settings import TILE
SEED=31749
REV="6af885aeef09fc68950e85125dc11a7aba9579fd"
def actions(i):
    # Repeated close-range contact, jumps, dodges, ranged release. Same input
    # script in both engines; do not infer parity from divergent AI outcomes.
    j=i%180
    a=[]
    if j<42:a.append("right")
    elif 90<=j<126:a.append("left")
    if 18<=j<32:a.append("jump")
    if j in (45,128):a.append("dash")
    if 30<=j<92:a.append("attack")
    if 130<=j<175:a.append("attack2")
    return a
SCRIPT=[actions(i) for i in range(600)]
def configure():
    random.seed(SEED)
    g=Game()
    g.save=lambda *a,**kw:None;g.save_meta=lambda *a,**kw:None
    g.meta=GC.kit(g.meta);g.reset_progress(SEED);g.class_id="espadatxi"
    g.player.apply_class(CLASS_BY_ID[g.class_id]);g.player.weapons=["espasa","arc"];g.meta["unlocked"]=["espasa","arc","llanca"]
    g.expedition_state[VR.LAYOUT_KEY]=True
    g.opts["perma"]=False;g.opts["particles"]=True;g.opts["shake"]=False;g.opts["flashes"]=False
    g.sfx.set_volume(0);g.sfx.set_music_volume(0)
    g.load_level(0)
    boss=next(e for e in g.enemies if type(e).__name__=="CapitaBoss")
    room=g.room;floor=boss.floor_px
    # Tile aligned viewport around the actual authored arena. Select safe
    # native starting positions, not approximate invented collision shapes.
    left,right=boss.arena
    cx=max(left+VW/2,min(right-VW/2,boss.cx))
    ox=int((cx-VW/2)//TILE)*TILE;oy=int((floor-288)//TILE)*TILE
    p=g.player
    candidates=[x for x in range(ox+2*TILE,ox+VW-2*TILE,TILE) if left+TILE<x<right-TILE and abs(x-boss.cx)>95]
    candidates=[x for x in candidates if not room.rect_has_tile((x-p.w/2,floor-p.h,p.w,p.h),"#") and room.ground_px(x,floor+1)]
    if not candidates:raise RuntimeError("No clear native arena position")
    x=min(candidates,key=lambda x:abs(x-(boss.cx-150)))
    p.x=x-p.w/2;p.y=floor-p.h;p.vx=p.vy=0.;p.on_ground=True;p.facing=1 if boss.cx>x else -1;p.last_safe=(p.x,p.y)
    # Ordinary enemies are actual engine classes. Keep them inside the
    # original floor/viewport. Their native constructors define stats.
    others=[]
    for i,cls in enumerate((Skeleton,Archer,Flyer)):
        points=sorted(candidates,key=lambda v:abs(v-(x+(-1 if i==1 else 1)*(32+i*22))))
        for pos in points:
            e=cls(pos,floor,(0,9000+i),size="mitja",elite=False,lvl=0)
            if i==2:e.y-=64;e.home=(e.cx,e.cy)
            if not room.rect_has_tile(e.rect,"#") and abs(e.cx-p.cx)>20:
                others.append(e);break
        else:raise RuntimeError("No clear enemy placement "+cls.__name__)
    g.enemies=[boss]+others
    for field in ("chests","pickups","drops","traps","turrets","level_traps","benches","npcs","hub_objs","expedition_objects","projs","hazards","fx","texts","corpses","impacts"):
        setattr(g,field,[])
    g.amb=[];g.amb_active=None;room.portal=None;room.lifts=[];room.active_doors=set()
    g.mode="play";g.fade=0.;g.room_title_t=0.;g.iris=None
    boss.awake=True;g.start_boss(boss);g.boss_title=("",0);g.shake=0
    # Benchmark only: keep native weighted selection, history and gates,
    # but isolate the random draw from particles and other unrelated RNG.
    # This stream matches OgreController.pick; it is not a replay of
    # attack outcomes and does not force patterns or contacts.
    original_pick=boss.pick
    choice_seed=SEED & 0xffffffff
    def synchronized_pick():
        nonlocal choice_seed
        original_choices=random.choices
        def shared_choices(population,weights=None,*,cum_weights=None,k=1):
            nonlocal choice_seed
            if weights is None or cum_weights is not None or k!=1:
                return original_choices(population,weights,cum_weights=cum_weights,k=k)
            choice_seed=(1664525*choice_seed+1013904223)&0xffffffff
            r=choice_seed/4294967296*sum(weights)
            i=0
            while i<len(population)-1 and r>=weights[i]:
                r-=weights[i];i+=1
            return [population[i]]
        random.choices=shared_choices
        try:return original_pick()
        finally:random.choices=original_choices
    boss.pick=synchronized_pick
    # Identical logical viewport boundaries for both benchmark engines.
    # This is a local training fixture only, not a change to generated
    # levels. The original tile method remains authoritative inside it.
    native_tile=room.tile
    def bounded_tile(tx,ty):
        if not (ox//TILE<=tx<ox//TILE+20 and oy//TILE<=ty<oy//TILE+12):return "#"
        return native_tile(tx,ty)
    room.tile=bounded_tile
    g.cam=[ox,oy];g.update_camera=lambda *a,**kw:None
    g._perf_level=2;g._web_low_detail=True
    # Preserve the exact input class, changing only the source of held/edge
    # actions for the deterministic benchmark, never native simulation.
    g.inp.held=lambda name:name in g._bench_held
    g._bench_held=set()
    return g,(ox,oy)
def tick(g,i):
    held=set(SCRIPT[i]);g.inp.pressed_set=held-g._bench_held;g._bench_held=held
    g.real_t+=1/60;g.update(1/60)
