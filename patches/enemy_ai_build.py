"""Apply the AI improvement to the exact sources extracted from the base web archives."""
from pathlib import Path
import sys,shutil

root=Path(sys.argv[1])
src=root/"deepcells"
shutil.copyfile(Path(__file__).with_name("enemy_motion.py"),src/"enemy_motion.py")
path=src/"entities.py"
text=path.read_text(encoding="utf-8")
def replace(old,new):
    global text
    assert text.count(old)==1,("Unexpected base source",old[:150],text.count(old))
    text=text.replace(old,new,1)

replace("from . import enemy_scale","from . import enemy_scale, enemy_motion")
# Only normal Enemy.update uses this exact sequence. Do not touch Player.update.
replace("            prev_state = self.state\n            self.ai(dt, g)",
        "            prev_state = self.state\n            old_vx, old_vy = self.vx, self.vy\n            self._ai_dt = dt\n            self.ai(dt, g)\n            enemy_motion.steer(self, g, dt, prev_state, old_vx, old_vy)")
replace("        self.move(dt, g.room)\n        animation_tick(self)",
        "        self.move(dt, g.room)\n        enemy_motion.walk_phase(self, dt)\n        animation_tick(self)")
start=text.index("    def nav(self,g,dx,dy,rx,ry,chase,patrol,tokens=2,dodgy=False):")
end=text.index("    def can_see(",start)
text=text[:start]+"""    def nav(self,g,dx,dy,rx,ry,chase,patrol,tokens=2,dodgy=False):
        return enemy_motion.navigate(self,g,getattr(self,"_ai_dt",1/30),dx,dy,rx,ry,chase,patrol,tokens,dodgy)

"""+text[end:]

# Knights stop at their reach rather than walking into the player's body.
replace("            if sees and self.on_ground and room_ok(g.room, ahead, self):",
        "            if sees and self.on_ground and abs(dx)>max(64,self.w*.85) and room_ok(g.room, ahead, self):")
# The spider holds its distance when its jump is recovering.
replace("            self.vx=self.face*125 if visible and (not self.on_ground or self.safe_step(g.room,self.face)) else 0",
        "            self.vx=self.face*125 if visible and abs(dx)>max(52,self.w*.8) and (not self.on_ground or self.safe_step(g.room,self.face)) else 0")
# Ranged enemies first back out of immediate melee range when possible.
replace("                if self.cool <= 0 and g.attackers(self)<2 and room.line_clear(self.cx, self.cy, p.cx, p.cy):\n                    self.state, self.st = \"windup\", 0.55",
        "                if self.cool <= 0 and g.attackers(self)<2 and room.line_clear(self.cx, self.cy, p.cx, p.cy) and (abs(dx)>=118 or not self.safe_step(room,-self.face)):\n                    self.state, self.st = \"windup\", 0.55")
# Fungi use the same awareness and coordinated attack windows as walkers.
start=text.index("class Myconid(Enemy):")
end=text.index("    def draw(",start)
part=text[start:end]
a=part.index("            ahead = self.cx")
b=part.index('                self.state, self.st, self.vx = "windup", 0.6, 0',a)
part=part[:a]+"""            sees, wait, acted = self.nav(g, dx, dy, 260, 110, 46, 30, 2, False)
            if sees and not wait and not acted and abs(dx) < 90 and abs(dy) < 70 and self.cool <= 0:
"""+part[b:]
text=text[:start]+part+text[end:]
# Flying enemies settle at the end of a return instead of overshooting.
replace("                self.vx, self.vy = (hx - self.cx) / n * 170, (hy - self.cy) / n * 170",
        "                speed = min(170., n*3.5)\n                self.vx, self.vy = (hx - self.cx) / n * speed, (hy - self.cy) / n * speed")
# The ghost has its own update, so smooth drift directly.
replace("            self.vx = dx / dist * 58\n            self.vy = dy / dist * 58 + math.sin(self.t * 2.5) * 30",
        "            self.vx = approach(self.vx, dx / dist * 58, 220*dt)\n            self.vy = approach(self.vy, dy / dist * 58 + math.sin(self.t * 2.5) * 30, 220*dt)")
path.write_text(text,encoding="utf-8")
path=src/"game.py"
text=path.read_text(encoding="utf-8")
replace("        for e in active:\n            if not self.in_hub and not self.in_sanct: longquest.scale_enemy(e,self.trial)",
        "        self._enemy_ai_active = tuple(active)\n        for e in active:\n            if not self.in_hub and not self.in_sanct: longquest.scale_enemy(e,self.trial)")
path.write_text(text,encoding="utf-8")
path=src/"pixel_enemies.py"
text=path.read_text(encoding="utf-8")
replace("    idx=frame_for(role,state,elapsed,clips[role],name,e.st)",
        "    idx=frame_for(role,state,elapsed,clips[role],name,e.st)\n    if role=='walk' and not e.boss and hasattr(e,'_walk_phase'):\n        idx=int(e._walk_phase*clips[role])%clips[role]")
path.write_text(text,encoding="utf-8")
print("Enemy AI applied: locomotion, memory, spacing, ranged positioning and movement-linked animation.")
