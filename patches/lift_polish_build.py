"""Apply compact lift controls, clear biome props, and faster knight recovery."""
from pathlib import Path
import ast,sys,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("lift_polish.py"),root/"lift_polish.py")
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
def rooms(s):
    s=method(s,"Room","lift_near",lambda m:'''    def lift_near(self,player,direction=0):
        from .lift_polish import near
        return near(self,player,direction)''')
    s=method(s,"Room","use_lift",lambda m:'''    def use_lift(self,player,direction=0):
        from .lift_polish import use
        return use(self,player,direction)''')
    s=method(s,"Room","update_lifts",lambda m:rep(m,"        for secret in self.secrets:","        from .lift_polish import secure_cabins\n        secure_cabins(self,player)\n        for secret in self.secrets:"))
    return s
edit("rooms",rooms)
def maze(s):
    # All floors are constructed before merging; old topology stays reachable.
    s=rep(s,"    gen.place_treasures()","    from . import lift_polish\n    lift_polish.merge(lv)\n    gen.place_treasures()")
    s=rep(s,"    mark_optional_chest(lv,gen.seed)","    mark_optional_chest(lv,gen.seed)\n    lift_polish.relocate_treasures(lv)")
    return s
edit("maze",maze)
def game(s):
    s=method(s,"Game","update_play",lambda m:rep(m,"        p.update(dt, inp, self)","        from . import lift_polish\n        lift_polish.controls(self)\n        p.update(dt, inp, self)"))
    s=method(s,"Game","draw_hud",lambda m:rep(m,'                self.draw_hint(H - 170, ["G"], "Ascensor: G  |  ↑/↓ + G: triar sentit")','                self.draw_hint(H - 170, ["X", "Z"], "X: pujar · Z: baixar")'))
    s=method(s,"Game","start_boss",lambda m:rep(m,"        self.boss = b","        self.boss = b\n        from .lift_polish import lock_for_boss\n        lock_for_boss(self.room,self.player,b)"))
    s=method(s,"Game","on_boss_dead",lambda m:rep(m,"        self.room.active_doors = set()","        self.room.active_doors = set()\n        self.room._lift_boss=None"))
    return s
edit("game",game)
# Lock the shaft as soon as the arena is reserved, before the intro ends.
def bosses(s):
    return rep(s,"                    if not g.lock_arena(self):  # una altra arena té les portes reservades\n                        return","                    if not g.lock_arena(self):  # una altra arena té les portes reservades\n                        return\n                    from .lift_polish import lock_for_boss\n                    lock_for_boss(room,p,self)")
edit("bosses",bosses)
def biome(s):
    return rep(s,"        if close(g,o,125):g.draw_text(o['name'],g.f_small,(245,220,173),int(x),int(y-110 if effect=='event' else y-65),center=True)","        # Biome props have no floating name; interactable prompts remain in the HUD.")
edit("expedition_features",biome)
def knight(s):
    def ai(m):
        m=rep(m,'self.state, self.st, self.vx = "windup", 0.75, 0','self.state, self.st, self.vx = "windup", 0.62, 0')
        m=rep(m,'self.state, self.st, self.vx = "recover", 0.6, 0','self.state, self.st, self.vx = "recover", 0.36, 0')
        m=rep(m,'self.state, self.cool = "idle", 1.4','self.state, self.cool = "idle", 0.65')
        return m
    return method(s,"Knight","ai",ai)
edit("entities",knight)
print("Single shared lift cabins, X/Z directions, shaft-free treasure, no biome labels and faster knight attacks.")
