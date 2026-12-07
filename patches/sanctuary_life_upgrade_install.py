from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("sanctuary_life_upgrade.py"),root/"sanctuary_life_upgrade.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def home(s):
    s=rep(s,"from . import sprites as SPR","from . import sprites as SPR, sanctuary_life_upgrade as LIFE")
    s=rep(s,'            near = abs(g.player.cx-x)<82','            target,duty=LIFE.schedule(g,key,actor,cycle,target)\n            if LIFE.is_meeting(g,key):target=actor["home"];duty=None\n            near = abs(g.player.cx-x)<82')
    s=rep(s,'                action = "work" if cycle<3 or cycle>15 else "idle"','                action = duty or ("work" if cycle<3 or cycle>15 else "idle")')
    s=rep(s,"def render_people(g,cam,names):","def render_people(g,cam,names):")
    s=rep(s,'        if g.mode==\'dialog\' and action==\'offer\':','        LIFE.work_prop(g,key,actor,px,py)\n        if g.mode==\'dialog\' and action==\'offer\':')
    s=rep(s,'def render_people(g,cam,names):','def render_people(g,cam,names):\n    LIFE.decorate(g,cam)')
    return s
def fracture(s):
    s=rep(s,"from . import npc_life","from . import npc_life, sanctuary_life_upgrade as LIFE")
    return rep(s,"        npc_life.place_meeting(g)\n        HOME.arrange(g)","        npc_life.place_meeting(g)\n        LIFE.place(g)\n        HOME.arrange(g)")
edit("sanctuary",home);edit("fracture",fracture)
print("M3: professions, six additional contextual meetings, five restored furniture sets and work props; original services unchanged.")
