"""Install platform-aware pursuit and bounded social behaviour after existing patches."""
from pathlib import Path
import ast,sys,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("pack_ai.py"),root/"pack_ai.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def method(s,cls,name,fn):
    a=ast.parse(s);cl=next(n for n in a.body if isinstance(n,ast.ClassDef) and n.name==cls)
    n=next(n for n in cl.body if isinstance(n,ast.FunctionDef) and n.name==name)
    lines=s.splitlines(keepends=True)
    return "".join(lines[:n.lineno-1])+fn("".join(lines[n.lineno-1:n.end_lineno])).rstrip()+"\n"+"".join(lines[n.end_lineno:])
def entities(s):
    s=rep(s,"from . import enemy_scale, enemy_motion, combat_polish","from . import enemy_scale, enemy_motion, combat_polish, pack_ai")
    def update(m):
        m=rep(m,"            self.ai(dt, g)\n            combat_polish.transition(self,prev_state)\n            enemy_motion.steer(self, g, dt, prev_state, old_vx, old_vy)",
        """            if not pack_ai.update(self,g,dt):
                self.ai(dt,g)
                enemy_motion.steer(self,g,dt,prev_state,old_vx,old_vy)
            combat_polish.transition(self,prev_state)""")
        m=rep(m,"        if self.stun > 0:\n            self.stun -= dt","        if self.stun > 0:\n            self._pursuit_motion=None;self._pursuit_drop=False\n            if getattr(self,'_tactic',None)=='heal':pack_ai.finish(self)\n            self.stun -= dt")
        m=rep(m,"        self.move(dt, g.room)\n        enemy_motion.walk_phase","        self.move(dt,g.room,drop=getattr(self,'_pursuit_drop',False))\n        enemy_motion.walk_phase")
        return m
    s=method(s,"Enemy","update",update)
    s=method(s,"Enemy","render",lambda m:rep(m,"        combat_polish.tell(self,s,cam)","        combat_polish.tell(self,s,cam)\n        pack_ai.indicator(self,s,cam)"))
    # Archers cannot follow a player's exact location through an opaque wall.
    def archer(m):
        a=m.index("            if self.blind <= 0 and abs(dx) < 540")
        b=m.index("            if near and self.sees_player",a)
        return m[:a]+m[b:]
    s=method(s,"Archer","ai",archer)
    def ghost(m):
        m=rep(m,'        if self.state == "drift":\n            self.face = sign(dx)', '''        if self.state=="drift" and not pack_ai.visible(self,g):
            self.vx=approach(self.vx,0,220*dt)
            self.vy=approach(self.vy,0,220*dt)
        elif self.state == "drift":
            self.face = sign(dx)''')
        return m
    s=method(s,"Ghost","update",ghost)
    return s
edit("entities",entities)
def movement(s):
    a=s.index("    elif e.alert_t>0 and getattr(e,\"last_seen\",None):")
    b=s.index("    elif pause>0:",a)
    # No pursuit of remembered location when the player is out of sight.
    return s[:a]+s[b:]
edit("enemy_motion",movement)
def game(s):
    return rep(s,"        self._enemy_ai_active = tuple(active)","        self._enemy_ai_active = tuple(active)\n        self._pursuit_budget=3")
edit("game",game)
print("Platform pursuit, line-of-sight gating, once-per-spawn goblin retreats, healing and group rally installed.")
