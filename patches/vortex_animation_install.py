"""Attach Vortex locomotion to the final, roster-approved runtime."""
import ast,shutil,sys
from pathlib import Path
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("vortex_animation.py"),root/"vortex_animation.py")
p=root/"entities.py";s=p.read_text(encoding="utf-8")
old="grip=authored[1] if authored else draw_pixel_player(self,s,cam,bottom,blink)"
assert s.count(old)==1
s=s.replace(old,"grip=authored[1] if authored else VA.draw_player(draw_pixel_player,self,s,cam,bottom,blink)")
s+="\nfrom . import vortex_animation as VA\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import vortex_animation as _vortex_animation\n_vortex_animation.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("VORTEX: authored player stride clock and ten enemy walk cycles installed.")
