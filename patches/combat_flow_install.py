"""Attach M1 to the actual compiled game after M0."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("combat_flow.py"),root/"combat_flow.py")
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
def game(s):
    s=rep(s,"from . import enemy_animation_upgrade as AU","from . import enemy_animation_upgrade as AU, combat_flow as CF")
    s=method(s,"Game","update",lambda m:rep(rep(m,"        inp = self.inp\n","        inp = self.inp\n        CF.input_scope(self)\n"),"        if self.hitstop > 0:\n            self.hitstop -= dt","        if self.hitstop > 0:\n            CF.capture(self)\n            self.hitstop = max(0., self.hitstop-dt)"))
    s=method(s,"Game","update_play",lambda m:rep(m,"        p, inp, r = self.player, self.inp, self.room","        p, inp, r = self.player, self.inp, self.room\n        CF.consume(self)"))
    return s
def projectile(m):
    # Retain collision, damage, loot, detonation, and hit ID logic verbatim.
    a="        self.x += self.vx * dt\n        self.y += self.vy * dt\n"
    b="        if g.room.solid_px(self.x, self.y)"
    assert m.count(a)==1 and m.count(b)==1
    head,collision=m.split(b,1)
    head=rep(head,a,"")
    head=rep(head,"        if self.life <= 0:\n            self.detonate(g)","        if self.life <= 0:\n            self.x += self.vx*dt;self.y += self.vy*dt\n            self.detonate(g)")
    collision=b+collision
    collision=rep(collision,"            if overlap(self.box(), g.player.hurtbox()):","            if 'player' not in attempted and overlap(self.box(), g.player.hurtbox()):\n                attempted.add('player')")
    collision=rep(collision,"if e.dead or id(e) in self.hit_ids or not overlap(self.box(), e.hurtbox()):","if e.dead or id(e) in self.hit_ids or id(e) in attempted or not overlap(self.box(), e.hurtbox()):")
    collision=rep(collision,'                if self.kind == "bomb" or self.explode:', '                attempted.add(id(e))\n                if self.kind == "bomb" or self.explode:')
    # Store only real, collision-checked positions. Same lifetime and velocity
    # updates as before, and the same terminal endpoint on an empty path.
    return head+"""        attempted=set()
        for x,y in CF.path(self.x,self.y,self.vx,self.vy,dt):
            self.x,self.y=x,y
            self._m1_contact(g,attempted)
            if self.dead:return
            CF.remember(self)

    def _m1_contact(self,g,attempted):
"""+collision
def entities(s):
    s=rep(s,"from . import enemy_animation_upgrade as AU","from . import enemy_animation_upgrade as AU, combat_flow as CF")
    s=method(s,"Proj","update",projectile)
    s=method(s,"Proj","draw",lambda m:rep(m,"    def draw(self, s, cam):","    def draw(self, s, cam):\n        CF.draw_trail(self,s,cam)"))
    return s
def sound(s):
    s=rep(s,"import pygame","import pygame\nfrom . import combat_flow as CF")
    return rep(s,"            if old_event==name or rank<=old_rank or now-old_time<.045:return","            if not CF.allow_preempt(name,rank,old_event,old_rank,now-old_time,EVENT_GROUP):return")
edit("game",game);edit("entities",entities);edit("sound",sound)
print("M1: short-pause input retention, sampled projectile contacts, bounded trails and single-channel impact priority.")
