"""Vortex: tune the native controller, never inject a second jump."""
from functools import wraps
JUMP_BUFFER=.15
COYOTE=.11
DASH_BUFFER=.10
GROUND_ACCEL=3800.
GROUND_BRAKE=4400.
AIR_ACCEL=2600.

def biome_room(room):
    rid=getattr(room,"id",None)
    return isinstance(rid,int) and 0<=rid<8

def acceleration(on_ground, direction):
    return (GROUND_ACCEL if direction else GROUND_BRAKE) if on_ground else AIR_ACCEL

def clear(p):
    p._vortex_dash=0.
    p.jbuf=0.
    p.abuf=0.

def cancel_if_inactive(g):
    p=g.player
    if g.mode!="play" or g.door_anim or p.dead or g.inp.pressed("pause") or g.inp.pressed("map"):
        clear(p)
        p._vortex_room=None

def dash_tick(p, inp, room, dt):
    if getattr(p,"_vortex_room",None) is not room:
        p._vortex_dash=0.
        p._vortex_room=room
    p._vortex_dash=max(0.,getattr(p,"_vortex_dash",0.)-dt)
    if p.dead or p.stun>0:
        p._vortex_dash=0.
        return False
    if inp.pressed("dash"):
        p._vortex_dash=DASH_BUFFER
    return p._vortex_dash>0

def take_dash(p):
    p._vortex_dash=0.
    # Cancel only actions queued before the new dodge. Inputs made during
    # the dodge can still be buffered by the native controller.
    p.abuf=0.
    p.lunge_t=0.

def attack_slot(p,inp):
    # The most recent intentional weapon input beats a held previous weapon.
    if p.abuf>0:return p.abuf_slot
    if inp.held('attack'):return 0
    if inp.held('attack2'):return 1
    return None

def attack_substeps(fn):
    @wraps(fn)
    def update(p,dt,g):
        attack=p.atk
        # A browser stall must not skip the entire active window.
        # Keep the same total elapsed time and original hit-ID protection.
        while dt>1e-8 and p.atk is attack and attack is not None:
            step=min(dt,1/120/max(1.,getattr(p,'atk_speed',1.)))
            fn(p,step,g)
            dt-=step
    return update
