"""V2 gameplay: acyclic expedition choices and a jitter-tolerant web frame pacer.

The original levels, spawn identifiers, door animation and save layout remain.
Route state lives in expedition_state, so ascension and new runs reset it.
"""
import math
from .levels import LEVELS,NEXT

KEY="vortex_route_v2"
LAYOUT_KEY="vortex_layout_v2"
BONUSES={1:("cells",32),2:("health",6),3:("health",8),4:("cells",40),
         6:("cells",48),7:("health",10),5:("cells",0)}

class FramePacer:
    """One simulation per browser opportunity, no burst catch-up or drift.
    Early tolerance avoids dropping a whole refresh when scheduling jitters.
    """
    def __init__(self,now):
        self.last=now;self.due=now+1/60
    def tick(self,now):
        elapsed=now-self.last
        if elapsed<.010 or now<self.due-.003:return None
        self.last=now
        step=1/60
        self.due+=step
        if self.due<now:
            self.due+=math.ceil((now-self.due)/step)*step
        return elapsed

def variation(g):
    return int(g.expedition_state.get(LAYOUT_KEY) is True)

def history(g):
    raw=g.expedition_state.get(KEY,[])
    if not isinstance(raw,list):return []
    return list(dict.fromkeys(n for n in raw if type(n) is int and 0<=n<len(LEVELS)))

def visit(g,n):
    if getattr(g,"_n4_snapshot",None) is not None:return
    path=history(g)
    if n not in path:
        g.expedition_state[KEY]=path+[n]

def completed(g,n):
    # Historic saves did not record route history. Existing boss IDs still
    # tell us whether the late branch has already been completed.
    cfg=LEVELS[n]
    keys=[kind if kind in ("boss1","boss2") else "b%d_%d"%(n,i)
          for i,kind in enumerate(cfg["bosses"])]
    return bool(keys) and all(k in g.bosses for k in keys)

def options(g,from_id):
    visited=set(history(g))
    result=[n for n in NEXT.get(from_id,()) if n not in visited and not completed(g,n)]
    # For unusual legacy checkpoints, always preserve the original exit.
    if not result and from_id in (6,7):return [5]
    return result or list(NEXT.get(from_id,()))

def description(n):
    kind,amount=BONUSES.get(n,("cells",0))
    reward=("+"+str(amount)+" cel·les" if kind=="cells" else "+"+str(amount)+" vida màxima") if amount else "Tram final"
    return "Grau %d/5 · %s"%(LEVELS[n]["tier"]+1,reward)

def enter(g,n):
    if not g.in_sanct or n not in options(g,g.level_no):return False
    if not any(o.get("kind")=="route" and o.get("target")==n for o in g.hub_objs):return False
    old=g.level_no
    # Record before the native auto-save on level entry. Rewards cannot be
    # granted again on reload or by calling a stale door callback.
    visited=n in history(g) or completed(g,n)
    kind,amount=BONUSES.get(n,("cells",0))
    if not visited:
        if kind=="cells":g.player.cells+=amount
        elif kind=="health":
            g.player.max_hp+=amount
            g.player.hp=min(g.player.max_hp,g.player.hp+amount)
    if not visited:
        from . import vortex_encounters as VE
        extra=VE.consume(g,"route")
        g.player.cells+=extra
    g.load_level(n)
    if not visited:g.sfx.play("vortex_route")
    if amount and not visited:g.show_msg("Ruta escollida · "+description(n),4)
    return True
