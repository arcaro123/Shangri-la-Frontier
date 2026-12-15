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
     "            WM.after_melee(g,a,hits)\\n            from . import vortex_attunements\\n            vortex_attunements.after_melee(g,a,hits)")
p=root/"game.py"
s=p.read_text(encoding="utf-8")+"\nfrom . import vortex_attunements as _vortex_attunements\n_vortex_attunements.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")

# Reuse the existing map service icon; the new marker obeys fog of war.
edit("cartography","    out.append(('player',g.player.cx/TILE,g.player.cy/TILE))",
     "    from . import vortex_attunements as VA\n    altar=VA.gallery_object(g)\n    if altar and not VA.claimed(g,altar):add('service',altar['x'],altar['y']-24)\n    out.append(('player',g.player.cx/TILE,g.player.cy/TILE))")
