"""N10: final HUD alignment and recovery regression installation."""
from pathlib import Path
import ast,sys
root=Path(sys.argv[1])/"deepcells"
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def game(s):
    s=rep(s,'W-12, 49 if self.in_hub else 165, right=True)','W-12, 49 if self.in_hub else 188, right=True)')
    s=rep(s,'self.draw_text(self.msg[0], self.f, (255, 240, 200), W // 2, 160, center=True)','self.draw_text(self.msg[0], self.f, (255, 240, 200), W // 2, 192 if self.boss and self.boss_title[1]>0 else 160, center=True)')
    s=rep(s,'self.draw_text(b.title+f" · Fase {boss_patterns.phase(b)}", self.f, (240, 230, 230), W // 2, y - 24, center=True)','self.draw_text((b.title+" · " if self.boss_title[1]<=0 else "")+f"Fase {boss_patterns.phase(b)}", self.f, (240, 230, 230), W // 2, y - 24, center=True)')
    return s
def boss(s):
    return rep(s,'    g.draw_text(b.title,g.f_mid,(244,228,192),s.get_width()//2,40,center=True)','    if g.boss_title[1]<=0:g.draw_text(b.title,g.f_mid,(244,228,192),s.get_width()//2,40,center=True)')
edit("game",game);edit("boss_art",boss)
print("N10: minimap footer separated, guardian title duplication removed, messages clear of cinematic banner.")
