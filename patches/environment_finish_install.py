from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("environment_finish.py"),root/"environment_finish.py")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import environment_finish as _environment_finish\n_environment_finish.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("M8: existing sprite silhouettes, animated vegetation, room-local waterfall and puddle reflections.")
