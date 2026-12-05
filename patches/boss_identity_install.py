from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("boss_identity.py"),root/"boss_identity.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")
s+="\nfrom .boss_identity import install as _install_boss_identity\n_install_boss_identity(Game)\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
