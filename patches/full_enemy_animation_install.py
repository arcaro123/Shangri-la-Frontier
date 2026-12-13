"""Run last, after all existing animation, Ascension and exceptional patches."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("full_enemy_animation.py"),root/"full_enemy_animation.py")
p=root/"minibosses.py";s=p.read_text(encoding="utf-8")
tree=ast.parse(s);lines=s.splitlines(keepends=True)
names={"CapitaBoss","GolemBoss","SpiderQueen","BlackKnight","ArchMage","GhostBoss"}
methods=[]
for cl in tree.body:
    if isinstance(cl,ast.ClassDef) and cl.name in names:
        methods.extend(n for n in cl.body if isinstance(n,ast.FunctionDef) and n.name=="draw")
assert len(methods)==len(names)
for n in sorted(methods,key=lambda n:n.lineno,reverse=True):
    lines[n.lineno-1:n.end_lineno]=["    def draw(self,s,cam):\n","        from .full_enemy_animation import draw_boss\n","        draw_boss(self,s,cam)\n"]
s="".join(lines);ast.parse(s);p.write_text(s,encoding="utf-8")
# The earlier M0 patch leaves some short-strip poses completely still.
# Animate those exact original sprites with bounded, phase-driven transforms.
p=root/"enemy_animation_upgrade.py";s=p.read_text(encoding="utf-8")
a='    elif abs(e.vx)>6 or e.flying:role="walk";idx=walk[int(e.t*9)%len(walk)]'
assert s.count(a)==1
s=s.replace(a,'    elif abs(e.vx)>6 or e.flying:role="walk";idx=walk[int(getattr(e,"_full_walk",(e.t*1.2)%1.)*len(walk))%len(walk)]')
a='        elif role=="hurt":lean=-face*9;sy*=.93\n        elif e.flying:'
assert s.count(a)==1
s=s.replace(a,'''        elif role=="hurt":
            q=clamp(1-max(0.,getattr(e,"_pixel_hurt_until",e.t)-e.t)/.28)
            lean=-face*(9*(1-q));sy*=1-.09*(1-q)
        elif role=="idle":
            sy*=1+.018*math.sin(e.t*4.5);sx*=1-.014*math.sin(e.t*4.5)
            if e.flying:oy+=math.sin(e.t*6)*1.5
        elif role=="walk":
            phase=getattr(e,"_full_walk",(e.t*1.2)%1.)*math.tau
            oy-=abs(math.sin(phase))*1.4
            lean=face*2*math.sin(phase)
        elif e.flying:''')
ast.parse(s);p.write_text(s,encoding="utf-8")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import full_enemy_animation as _full_enemy_animation\n_full_enemy_animation.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("Full animation routing: five guardian sheet adapters, actual movement clocks, bounded legacy transitions and matching defeat clips.")
