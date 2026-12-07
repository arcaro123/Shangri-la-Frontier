"""M2 installation after M1: attach only to existing gameplay contacts."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("weapon_mastery.py"),root/"weapon_mastery.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def entities(s):
    s=rep(s,"from . import enemy_animation_upgrade as AU, combat_flow as CF","from . import enemy_animation_upgrade as AU, combat_flow as CF, weapon_mastery as WM")
    s=rep(s,'        if self.atk["last"] and "finisher" in w["arts"]:','        WM.prepare(self.atk,self,g)\n        if self.atk["last"] and "finisher" in w["arts"]:')
    s=rep(s,'                g.projs.extend(PG.projectile_rules(g.projs[before:], w, w.get("speed", 0)))','                primary=g.projs[before:]\n                g.projs.extend(PG.projectile_rules(primary,w,w.get("speed",0)))\n                WM.projectiles(primary,w)')
    s=rep(s,'            hits = g.hit_targets(box, dmg * mult, f, w["kb"], a["hit"], w)','            hits = g.hit_targets(box, dmg * mult, f, w["kb"], a["hit"], w)\n            WM.after_melee(g,a,hits)')
    s=rep(s,'PG.damage(g.meta, e.last_weapon, e, self.dmg)','PG.damage(g.meta, e.last_weapon, e, WM.shot_damage(self))')
    s=rep(s,'                PG.contact(g, e.last_weapon, e, self.hit_ids)','                PG.contact(g, e.last_weapon, e, self.hit_ids)\n                WM.shot_contact(g,self,e)')
    return s
def game(s):
    s=rep(s,"from . import enemy_animation_upgrade as AU, combat_flow as CF","from . import enemy_animation_upgrade as AU, combat_flow as CF, weapon_mastery as WM")
    s=rep(s,"            d = dmg\n            if (\"backstab\"","            d = WM.melee_damage(weapon,p,e,dmg)\n            if (\"backstab\"")
    s=rep(s,"                PG.contact(self, e.last_weapon, e, hitset)\n                n += 1","                PG.contact(self, e.last_weapon, e, hitset)\n                WM.melee_contact(self,weapon,e)\n                n += 1")
    s=rep(s,'                    self.text(pr.x, pr.y - 12, "PARAT!", (255, 255, 200))','                    self.text(pr.x, pr.y - 12, "PARAT!", (255, 255, 200))\n                    WM.reflect(self,weapon)')
    return s
def tree(s):
    s=rep(s,"from . import memories, ui_polish","from . import memories, ui_polish, weapon_mastery as WM")
    return rep(s,'        text(g,"Una tècnica final per arma",(130,329),MIST,center=True)','        WM.draw_card(g,book)')
edit("entities",entities);edit("game",game);edit("tree_ui",tree)
print("M2: 19 mastery signatures at 24 XP; original engravings, weapon IDs and save format retained.")
