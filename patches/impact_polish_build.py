"""Integrate material effects and authored archer death into the existing engine."""
from pathlib import Path
import ast,sys,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("impact_polish.py"),root/"impact_polish.py")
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
    s=rep(s,"from . import enemy_scale, enemy_motion, combat_polish, pack_ai","from . import enemy_scale, enemy_motion, combat_polish, pack_ai, impact_polish")
    s=method(s,"Enemy","hit",lambda m:rep(m,"        g.burst(self.cx, self.cy, (255, 246, 210), 5, 380, 2, 0, 0.16)\n        g.burst(self.cx, self.cy, BLOOD.get(type(self).__name__, (255, 90, 80)), 9, 250, 3, 700, 0.5)","        impact_polish.impact(g,self,kbx,dmg,tags)"))
    s=method(s,"Player","_draw_trail",lambda m:'''    def _draw_trail(self,s,a,w,px,py,f):
        impact_polish.trail(s,self,a,w,px,py,f)''')
    def archer(m):
        return rep(m,'                self.state, self.cool = "idle", 2.2',
            '''                self._pixel_release_until=self.t+.34
                if hasattr(g,"fx"):
                    impact_polish.emit(g,self.cx+self.face*12,self.cy-4,(241,217,164),4,115,self.face,"spark",.16)
                self.state, self.cool = "idle", 2.2''')
    s=method(s,"Archer","ai",archer)
    s=method(s,"Proj","draw",lambda m:rep(m,"        x, y = self.x - cam[0], self.y - cam[1]","        if impact_polish.draw_spell(self,s,cam):return\n        x, y = self.x - cam[0], self.y - cam[1]"))
    s=method(s,"Proj","update",lambda m:rep(m,"            g.burst(self.x, self.y, self.color, 6, 120, 3, 200, 0.3)","            impact_polish.projectile_wall(g,self)"))
    return s
edit("entities",entities)
def game(s):
    s=method(s,"Game","on_enemy_dead",lambda m:rep(rep(m,"        self.burst(e.cx, e.cy, (210, 60, 60), 14, 260, 3, 500, 0.5)","        from . import impact_polish\n        impact_polish.defeat(self,e)"),'        if pixel_name and "death" in PIXEL_INDEX.get(pixel_name, {}):','        if type(e).__name__=="Archer":\n            self.corpses.append(impact_polish.ArcherDefeat(e))\n        elif pixel_name and "death" in PIXEL_INDEX.get(pixel_name, {}):'))
    s=method(s,"Game","draw_world",lambda m:rep(m,"            if f[8] == 0 and f[7] > 20:","            if len(f)>9:\n                from . import impact_polish\n                impact_polish.draw_particle(s,f,cam)\n            elif f[8] == 0 and f[7] > 20:"))
    s=method(s,"Game","draw_world",lambda m:rep(m,'            if style=="shield":','''            if style in ("heavy","contact"):
                pygame.draw.circle(s,shade(im[3],1-k*.6),(round(x),round(y)),max(1,round(5+k*(22 if style=="heavy" else 10))),1)
            elif style=="shield":'''))
    return s
edit("game",game)
# Arrow release and enemy recovery remain synchronized with the original clips.
def timing(s):
    s=rep(s,"'knight':.75","'knight':.62")
    return s
edit("animation_timing",timing)
print("Material-specific pixel impacts, efficient weapon trails, projectile sparks and explicit archer defeat.")
