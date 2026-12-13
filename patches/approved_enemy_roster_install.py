"""Install the approved roster after every other gameplay/animation adapter."""
import ast,sys,shutil
from pathlib import Path
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("approved_enemy_roster.py"),root/"approved_enemy_roster.py")
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def mini(s):
    # The arcmage's old Imp summons were airborne. Use the approved flying
    # species, with the original limit and the same zero loot reward.
    s=rep(s,"from .entities import (Proj, Hazard, Spider, Imp, approach, sign, clamp, circle, blit_strip)",
            "from .entities import (Proj, Hazard, Spider, Flyer, approach, sign, clamp, circle, blit_strip)")
    s=rep(s,"if sum(1 for e in g.enemies if isinstance(e, Imp)) < 3:",
            "if sum(1 for e in g.enemies if not e.dead and getattr(e,'_arcane_summon',None)==self.key) < 3:")
    s=rep(s,'e = g.spawn_enemy(Imp, self.cx + d * 70, self.cy, None, size="petit", lvl=g.level_no)\n                e.cells = 0',
            'e = g.spawn_enemy(Flyer, self.cx + d * 70, self.cy, None, size="petit", lvl=g.level_no)\n                e._arcane_summon=self.key\n                e.cells = 0')
    s=rep(s,'    title = "ESPECTRE CRIDANER"','    title = "MAG ESPECTRAL"')
    return s
def field(s):
    s=rep(s,'found=sum(bool(book.get(k,{}).get("seen")) for k in B.INDEX)',
            'found=sum(bool(book.get(d[0],{}).get("seen")) for d in B.DATA)')
    # Bestiary previews of guardians use exactly their material in the game.
    s=rep(s,'        fr=SPR.strip(f"{folder}/{name}_{row}.png",128)[idx]',
            '''        fr=SPR.strip(f"{folder}/{name}_{row}.png",128)[idx]
        from .full_enemy_animation import MATERIAL
        if key in MATERIAL:
            fr=fr.copy();fr.fill(MATERIAL[key]+(255,),special_flags=pygame.BLEND_RGBA_MULT)''')
    return s
edit("minibosses",mini)
edit("field_bestiary",field)
edit("game",lambda s:s+"\nfrom . import approved_enemy_roster as _approved_enemy_roster\n_approved_enemy_roster.install(Game,CLS)\n")
print("Approved roster: 10 authored species, 8 guardian identities, no retired live enemy types, stable slot IDs.")
