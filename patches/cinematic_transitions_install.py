from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("cinematic_transitions.py"),root/"cinematic_transitions.py")
p=root/"game.py";s=p.read_text(encoding="utf-8")
# Replace only the old HUD titles. Preserve existing timers, fades, phase UI,
# door transitions, prologue and the final one-time Ascension sequence.
start=s.index("        if self.room_title_t > 0:",s.index("    def draw_hud("))
end=s.index("        if self.msg[1] > 0:",start)
s=s[:start]+"        from . import cinematic_transitions as N7\n        N7.titles(self)\n"+s[end:]
s+="\nfrom . import cinematic_transitions as _cinematic_transitions\n_cinematic_transitions.install(Game)\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
print("N7: bounded guardian/region introductions, restored landmark memory scenes and skip controls.")
