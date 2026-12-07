from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("field_bestiary.py"),root/"field_bestiary.py")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import field_bestiary as _field_bestiary\n_field_bestiary.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("M6: field observations, original sprite previews, preserved bestiary records.")
