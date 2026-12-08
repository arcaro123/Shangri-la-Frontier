from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("guardian_challenges.py"),root/"guardian_challenges.py")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import guardian_challenges as _guardian_challenges\n_guardian_challenges.install(Game)\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("N4: isolated guardian practice, fixed standard kit, independent personal records.")
