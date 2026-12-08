from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("environment_finish.py"),root/"environment_finish.py")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import environment_finish as _environment_finish\n_environment_finish.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
p=root/"world_art.py";s=p.read_text(encoding="utf-8")
a="        palette = THEMES[theme]"
assert s.count(a)==1
s=s.replace(a,'        if theme in BIOMES:continue\n'+a)
ast.parse(s);p.write_text(s,encoding="utf-8")
print("M8: native sprite silhouettes, textured chamber art, animated vegetation and biome-adapted water.")
