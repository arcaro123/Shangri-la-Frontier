"""Install the new art adapter and visual action flags after the previous boss patch."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("boss_motion.py"),root/"boss_motion.py")
p=root/"boss_art.py";s=p.read_text(encoding="utf-8")
# Retain the arena monument, helpers and custom boss HUD. Remove obsolete polygon sprites.
a=s.index("def dragon(");b=s.index("@lru_cache(maxsize=3)\ndef monument",a)
s=s[:a]+"from .boss_motion import frame,state,draw,Defeat,ROLES\n\n"+s[b:]
ast.parse(s);p.write_text(s,encoding="utf-8")
p=root/"bosses.py";s=p.read_text(encoding="utf-8")
def rep(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a))
    return s.replace(a,b,1)
s=rep(s,"    def shoot(self, ang, speed, r=9, color=(255, 90, 120), dmg=None):\n","    def shoot(self, ang, speed, r=9, color=(255, 90, 120), dmg=None):\n        if type(self).__name__ in ('DragonBoss','KingBoss'):self._visual_cast_until=self.t+.38\n")
s=rep(s,"        for i in range(3 if self.phase()==1 else 4):\n","        for i in range(3 if self.phase()==1 else 4):\n            self._visual_cast_until=self.t+.38\n")
s=rep(s,"        yield lambda: self.on_ground\n        self.vx = 0\n        g.add_shake(9)","        yield lambda: self.on_ground\n        self.vx = 0\n        if type(self).__name__=='DragonBoss':self._visual_land_until=self.t+.40\n        g.add_shake(9)")
s=rep(s,"        self.vx = self.vy = 0\n        g.add_shake(10)","        self.vx = self.vy = 0\n        self._visual_land_until=self.t+.40\n        g.add_shake(10)")
s=rep(s,"                self._phase_change=.95\n","                self._phase_change=.95\n                self._visual_cast_until=self._visual_land_until=0.\n")
ast.parse(s);p.write_text(s,encoding="utf-8")
print("Installed new animated boss sprites, preserving AI and combat bounds.")
