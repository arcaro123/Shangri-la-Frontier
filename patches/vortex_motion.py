"""Vortex: a short, single-use landing buffer, without granting extra jumps."""
from functools import wraps

WINDOW = .12

def clear(g):
    g._vortex_jump = None
    g._vortex_attempt = None

def inactive(g):
    p = g.player
    return (g.mode != "play" or g.door_anim or p.dead
            or getattr(p, "stun", 0) > 0 or getattr(p, "roll_t", 0) > 0
            or getattr(p, "hurt_anim_t", 0) > 0 or getattr(p, "heal_t", 0) > 0
            or g.inp.held("down") or g.inp.pressed("dash")
            or g.inp.pressed("pause") or g.inp.pressed("map"))

def scope(g):
    return id(g.room), id(g.player)

def cancel_if_inactive(g):
    if g.mode != "play" or g.door_anim or g.inp.pressed("pause") or g.inp.pressed("map"):
        clear(g)

def before(g):
    g._vortex_attempt = None
    if inactive(g):
        clear(g)
        return
    p, inp = g.player, g.inp
    pending = getattr(g, "_vortex_jump", None)
    if pending and (pending[0] != scope(g) or pending[1] < g.real_t):
        pending = g._vortex_jump = None
    if inp.pressed("jump"):
        g._vortex_jump = None
        # The original jump/double jump always gets first refusal;
        # a press just before the apex is also eligible if no jump occurs.
        if not p.on_ground:
            g._vortex_attempt = (scope(g), g.real_t + WINDOW, p.vy)
    elif pending and p.on_ground:
        # Retry once through the native input path, not by changing physics.
        inp.pressed_set.add("jump")
        g._vortex_jump = None

def after(g):
    attempt = getattr(g, "_vortex_attempt", None)
    g._vortex_attempt = None
    if attempt and not inactive(g) and attempt[0] == scope(g):
        # A successful aerial jump changes velocity upwards. Never queue another.
        if g.player.vy >= 0 and (g.player.on_ground or g.player.vy >= attempt[2] - 1e-5) and attempt[1] >= g.real_t:
            g._vortex_jump = attempt[:2]

def wrap(fn):
    @wraps(fn)
    def update_play(g, *args, **kwargs):
        g._vortex_attempt = None
        result = fn(g, *args, **kwargs)
        after(g)
        return result
    return update_play
