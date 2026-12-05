"""Install the optional exploration layer without changing layout or save versions."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("exploration.py"),root/"exploration.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def game(s):
    s=rep(s,"from . import fracture as FR","from . import fracture as FR\nfrom . import exploration as EX")
    s=rep(s,'        cand = []\n        if FR.resident_visits.can_join(self):','        cand = EX.candidates(self)\n        if FR.resident_visits.can_join(self):')
    s=rep(s,'        elif kind == "expedition":\n            EF.activate(self,obj)','        elif kind == "mystery":\n            EX.activate(self,obj)\n        elif kind == "expedition":\n            EF.activate(self,obj)')
    s=rep(s,'        EF.draw(self,cam)','        EF.draw(self,cam)\n        EX.draw(self,cam)')
    s=rep(s,'        self.room = build_level(n, self.seed)','        self.room = build_level(n, self.seed)\n        EX.restore_discovery(self)')
    s=rep(s,'        r.update_lifts(p, dt)\n        EF.tick(self,dt)','        r.update_lifts(p, dt)\n        EX.remember_discovery(self)\n        EX.guardian_tick(self)\n        EF.tick(self,dt)')
    s=rep(s,'    def on_enemy_dead(self, e):\n','    def on_enemy_dead(self, e):\n        EX.guardian_defeated(self,e)\n')
    s=rep(s,'            elif kind == "expedition":\n                self.draw_hint(H-170,["G"],obj["name"])','            elif kind == "mystery":\n                self.draw_hint(H-170,["G"],EX.label(self,obj))\n            elif kind == "expedition":\n                self.draw_hint(H-170,["G"],obj["name"])')
    return s
def memories(s):
    s=rep(s,'    return lines\n\nANECDOTES=', '    from . import exploration\n    return exploration.npc_hint(g,key,lines)\n\nANECDOTES=')
    return s
def journal(s):
    s=rep(s,'        g.journal_tab=1-g.journal_tab; g.journal_sel=0','        g.journal_tab=(g.journal_tab+(-1 if inp.pressed("m_left") else 1))%3; g.journal_sel=0')
    s=rep(s,'def draw(g):\n    s=g.screen;', 'def draw(g):\n    if g.journal_tab==2:\n        from . import exploration\n        exploration.journal(g);return\n    s=g.screen;')
    return s
def levels(s):
    return rep(s,"    return build(Gen(n, seed))","    from . import exploration\n    room=build(Gen(n, seed))\n    exploration.extend(room)\n    return room")
edit("game",game);edit("memories",memories);edit("chronicle_ui",journal);edit("levels",levels)
print("Exploration: eight optional mysteries, local clues, archive, safe return; original maps unchanged.")
