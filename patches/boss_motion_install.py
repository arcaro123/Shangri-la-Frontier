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
# Preserve original attack scripts and their readable tells, but vary selection,
# recovery and idle acceleration. No extra damage or attack ranges.
def tune_pick(s,cls):
    tree=ast.parse(s)
    c=next(n for n in tree.body if isinstance(n,ast.ClassDef) and n.name==cls)
    n=next(n for n in c.body if isinstance(n,ast.FunctionDef) and n.name=="pick")
    lines=s.splitlines(keepends=True)
    old="".join(lines[n.lineno-1:n.end_lineno])
    new=old.replace('        options=[o for o in options if o!=self.last] or options\n        self.last=random.choice(options)\n        self.start(self.last())','''        options=list(dict.fromkeys(options))
        history=getattr(self,"_flow_history",[])
        fresh=[o for o in options if o not in history[-2:]]
        options=fresh or [o for o in options if o!=self.last] or options
        distance=abs(self.g.player.cx-self.cx)
        weights=[]
        for o in options:
            name=o.__name__
            weight=1.
            if name in ("a_combo","a_dive") and distance<210:weight=1.6
            elif name in ("a_breath","a_aimed","a_leap") and distance>210:weight=1.6
            weights.append(weight)
        self.last=random.choices(options,weights=weights,k=1)[0]
        self._flow_history=(history+[self.last])[-3:]
        self._flow_variant=1 if (getattr(self,"_flow_variant",0)==0) else 0
        self.start(self.last())''')
    assert new!=old,cls
    return "".join(lines[:n.lineno-1])+new+"\n"+"".join(lines[n.end_lineno:])
for cls in ("DragonBoss","KingBoss"):s=tune_pick(s,cls)
s=rep(s,'        self.vx = sign(dx) * sp if abs(dx) > 170 else 0','        target = sign(dx) * sp if abs(dx) > 170 else 0\n        self.vx=approach(self.vx,target,440*dt)')
s=rep(s,'        self.vx = clamp((tx - self.cx) * 1.8, -220, 220)\n        self.vy = clamp((ty - self.cy) * 3, -220, 220)','        self.vx=approach(self.vx,clamp((tx-self.cx)*1.8,-220,220),520*dt)\n        self.vy=approach(self.vy,clamp((ty-self.cy)*3,-220,220),420*dt)')
s=rep(s,'            self.idle_t = self.rest_time()','            self.idle_t = self.rest_time()\n            if type(self).__name__ in ("DragonBoss","KingBoss"):\n                self.idle_t*=random.uniform(.88,1.22)\n                self._flow_recover_until=self.t+.32')
s=rep(s,'                self._visual_cast_until=self._visual_land_until=0.','                self._visual_cast_until=self._visual_land_until=0.\n                self._flow_recover_until=0.;self._flow_history=[]')
ast.parse(s);p.write_text(s,encoding="utf-8")
print("Installed new animated boss sprites, preserving AI and combat bounds.")
