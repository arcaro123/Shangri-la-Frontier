from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("biome_depth.py"),root/"biome_depth.py")
shutil.copyfile(Path(__file__).with_name("biome_living.py"),root/"biome_living.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def game(s):
    s=rep(s,"            world_art.background(self, cam, theme)","            from . import biome_depth\n            biome_depth.background(self,cam,theme)")
    s=rep(s,"        world_art.draw_chamber_profiles(self, cam)","        world_art.draw_chamber_profiles(self, cam)\n        from . import biome_depth\n        biome_depth.chamber(self,cam)")
    s=rep(s,"                    surf.blit(terrain_detail.rock(lv,tx,ty,th,v),(x,y))","                    surf.blit(terrain_detail.rock(lv,tx,ty,th,v),(x,y))\n                    from . import biome_depth\n                    trim=biome_depth.terrain(lv,tx,ty,th,v)\n                    if trim is not None:surf.blit(trim,(x,y))")
    s=rep(s,'                        surf.blit(tiles[12], (x, y))','                        from . import biome_depth\n                        surf.blit(biome_depth.platform(th,v) if th in biome_depth.THEME_KEYS else tiles[12],(x,y))')
    s=rep(s,'        fam = FAMILY.get(theme, "cave")\n        if fam == "outside":','        from . import biome_depth\n        if biome_depth.foreground(self,cam,theme):return\n        fam = FAMILY.get(theme, "cave")\n        if fam == "outside":')
    s=rep(s,"        ambient_detail.ground(self, cam)","        ambient_detail.ground(self, cam)\n        from . import biome_living\n        biome_living.anchored(self,cam)")
    s=rep(s,"                tr.draw(s, cam)\n        for tr in self.traps:","                biome_living.trap(self,tr,cam)\n                tr.draw(s, cam)\n        for tr in self.traps:")
    s=rep(s,"        ambient_detail.air(self, cam, theme)","        ambient_detail.air(self, cam, theme)\n        biome_living.air(self,cam,theme)")
    return s
edit("game",game)
print("Integrated layered scenery, world-anchored motifs, and tile-clipped materials.")
