from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("exceptional_enemies.py"),root/"exceptional_enemies.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def game(s):
    s=rep(s,"        EF.prepare(self)","        EF.prepare(self)\n        from . import exceptional_enemies as N3\n        N3.prepare(self)")
    return s+"\nfrom . import exceptional_enemies as _exceptional_enemies\n_exceptional_enemies.install()\n"
def px(s):
    s=rep(s,"def draw_enemy(e,s,cam,name):","def draw_enemy(e,s,cam,name):\n    from . import exceptional_enemies as N3")
    s=rep(s,"    role,idx=AU.sample(e,name,clips)","    role,idx=AU.sample(e,name,clips)\n    role,idx=N3.pose(e,clips,role,idx)")
    return s
edit("game",game);edit("pixel_enemies",px)
print("N3: deterministic optional variants, original gameplay stats, distinctive state and material art.")
