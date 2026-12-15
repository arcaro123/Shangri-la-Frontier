from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("vortex_galleries.py"),root/"vortex_galleries.py")
shutil.copyfile(Path(__file__).with_name("vortex_attunements.py"),root/"vortex_attunements.py")
def edit(name,a,b):
    p=root/(name+".py");s=p.read_text(encoding="utf-8")
    assert s.count(a)==1,(name,a,s.count(a))
    s=s.replace(a,b);ast.parse(s);p.write_text(s,encoding="utf-8")
edit("levels","    exploration.extend(room)\\n    return room".replace("\\n","\n"),"    exploration.extend(room)\n    from . import vortex_galleries\n    return vortex_galleries.extend(room,seed)")
edit("game","        biome_depth.chamber(self,cam)","        biome_depth.chamber(self,cam)\n        from . import vortex_galleries\n        vortex_galleries.draw(self,cam)")

edit("entities","        WM.prepare(self.atk,self,g)","        WM.prepare(self.atk,self,g)\n        from . import vortex_attunements\n        vortex_attunements.apply_attack(self.atk,self,g)")
edit("entities","            WM.after_melee(g,a,hits)",
     "            WM.after_melee(g,a,hits)\n            from . import vortex_attunements\n            vortex_attunements.after_melee(g,a,hits)")
p=root/"game.py"
s=p.read_text(encoding="utf-8")+"\nfrom . import vortex_attunements as _vortex_attunements\n_vortex_attunements.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")

# Reuse the existing map service icon; the new marker obeys fog of war.
edit("cartography","    out.append(('player',g.player.cx/TILE,g.player.cy/TILE))",
     "    from . import vortex_attunements as VA\n    altar=VA.gallery_object(g)\n    if altar and not VA.claimed(g,altar):add('service',altar['x'],altar['y']-24)\n    out.append(('player',g.player.cx/TILE,g.player.cy/TILE))")

# V2 routes and browser pacing. Keep the existing native sanctuary geometry.
shutil.copyfile(Path(__file__).with_name("vortex_routes.py"),root/"vortex_routes.py")
edit("game","    def load_level(self, n, at=None):\\n        self.level_no = n".replace("\\n","\n"),
     "    def load_level(self, n, at=None):\n        from . import vortex_routes as VR\n        VR.visit(self,n)\n        self.level_no = n")
edit("game","self.room = build_sanctuary(NEXT[from_id], from_id)",
     "self.room = build_sanctuary(VR.options(self,from_id), from_id)")
edit("game","    def load_sanctuary(self, from_id):",
     "    def load_sanctuary(self, from_id):")
edit("game",'        self.room = build_sanctuary(VR.options(self,from_id), from_id)',
     '        from . import vortex_routes as VR\n        VR.visit(self,from_id)\n        self.room = build_sanctuary(VR.options(self,from_id), from_id)')
edit("game",'lambda t=obj["target"]: self.load_level(t)',
     'lambda t=obj["target"]: __import__("deepcells.vortex_routes",fromlist=["enter"]).enter(self,t)')
edit("game",'self.draw_text(info[1], self.f, info[2], W // 2, H - 218, center=True)',
     'from . import vortex_routes as VR\n                    self.draw_text(info[1], self.f_small, info[2], W // 2, H - 241, center=True)\n                    self.draw_text(VR.description(obj["target"]), self.f, info[2], W // 2, H - 218, center=True)')
