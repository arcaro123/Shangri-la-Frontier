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
# Use actual authored jump frames: takeoff, rise, apex, fall and landing.
# The action selector still takes precedence over movement.
p=root/"animation_timing.py";s=p.read_text(encoding="utf-8")
old="    if p.land_t>0:return 'jump',min(clips['jump']-1,2)"
assert s.count(old)==1
s=s.replace(old,"")
# Landing contact takes priority over running, but never over dodge, attack,
# hurt, healing or airborne poses; those were handled by the native selector.
old="    if abs(p.vx)>30:"
assert s.count(old)==1
s=s.replace(old,"    landing=landing_pose(p,clips)\n    if landing is not None:return landing\n"+old)
old="    if not p.on_ground:"
assert s.count(old)==1
s=s.replace(old,"    slam=slam_pose(p,clips)\n    if slam is not None:return slam\n"+old)
old="    if abs(p.vx)>30:"
assert s.count(old)==1
s=s.replace(old,"    running=run_pose(p,clips)\n    if running is not None:return running\n"+old)
old="    return 'idle',int(p.anim*8)%clips['idle']"
assert s.count(old)==1
s=s.replace(old,"    return idle_pose(p,clips)")
old="    if p.throw_t>0:return 'light',min(clips['light']-1,8)"
assert s.count(old)==1
s=s.replace(old,"    if p.throw_t>0:return skill_pose(p,clips)")
s+="\nfrom .vortex_animation import landing_pose,slam_pose,run_pose,idle_pose,skill_pose\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
p=root/"game.py";s=p.read_text(encoding="utf-8")
s+="\nfrom . import vortex_animation as _vortex_animation\n_vortex_animation.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("VORTEX: authored player stride clock and ten enemy walk cycles installed.")
