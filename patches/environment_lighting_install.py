"""Attach N9 to the existing lightmap pass; preserve the bloom stage."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("environment_lighting.py"),root/"environment_lighting.py")
p=root/"game.py";s=p.read_text(encoding="utf-8")
def rep(a,b):
    global s
    assert s.count(a)==1,(a[:120],s.count(a))
    s=s.replace(a,b,1)
rep("    def draw_world(self, cam):\n        s = self.screen","    def draw_world(self, cam):\n        from . import environment_lighting as N9\n        N9.start(self)\n        s = self.screen")
rep("                SPR.glow(s, px, py, (255, 150, 70), 116 + 8 * math.sin(self.real_t * 9 + tx), 0.38)","                N9.emit(self,s,cam,px,py,(255,150,70),116,0.38)")
rep("                SPR.glow(s, bx - cam[0], by - 20 - cam[1], (255, 140, 60), 148 + 10 * math.sin(self.real_t * 7), 0.45)","                N9.emit(self,s,cam,bx-cam[0],by-20-cam[1],(255,140,60),148,0.45)")
a=s.index('        if self.opts["light"]:',s.index("    def apply_lighting("))
b=s.index('        if self.opts["bloom"]',a)
s=s[:a]+"        from . import environment_lighting as N9\n        N9.apply(self,cam,theme,lights)\n"+s[b:]
ast.parse(s);p.write_text(s,encoding="utf-8")
print("N9: original environmental lights, cached terrain occlusion, biome-aware ambient and three quality tiers.")
