from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("interface_theme.py"),root/"interface_theme.py")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import interface_theme as _interface_theme\n_interface_theme.install(Game)\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("N8: shared panels, compact menu hierarchy, four clickable journal tabs and bounded text.")
