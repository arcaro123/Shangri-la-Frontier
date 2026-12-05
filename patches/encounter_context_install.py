"""Attach contextual event scheduling after existing expedition feature patches."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("encounter_context.py"),root/"encounter_context.py")
p=root/"expedition_features.py"
s=p.read_text(encoding="utf-8")
s+="\nfrom . import encounter_context as _context\n_context.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("Contextual events: biome weighting, stable placements, cooldown, choice history and delivery consequences.")
