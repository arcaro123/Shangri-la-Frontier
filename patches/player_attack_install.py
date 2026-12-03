"""Integrate player clips, staffless fire spell and ice staff loot after all other patches."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/'deepcells'
shutil.copyfile(Path(__file__).with_name('player_attack_art.py'),root/'player_attack_art.py')
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+'.py');s=fn(p.read_text(encoding='utf-8'));ast.parse(s);p.write_text(s,encoding='utf-8')
def weapons(s):
    return s+'''\n# Keep historical weapon ID for save/engraving compatibility; remove the staff as a physical weapon.\nWEAPONS["bacul_foc"].update(name="Esfera de Foc",dmg=64,startup=1.65,active=.14,recovery=.95,kb=330,\n    speed=260,move=.18,cost=20,color=(255,65,35),ammo=(1,5.5),\n    desc="Conjura una esfera de foc gegant. Carrega lenta, impacte explosiu i una carrega recarregable.")\nWEAPONS["bacul_gel"]["name"]="Bastó de Gel"\n'''
edit('weapons',weapons)
edit('fracture',lambda s:rep(s,"'Mage':'bacul_foc'","'Mage':'bacul_gel'"))
def entities(s):
    s=rep(s,'from . import enemy_scale, enemy_motion, combat_polish, pack_ai, impact_polish','from . import enemy_scale, enemy_motion, combat_polish, pack_ai, impact_polish, player_attack_art')
    s=rep(s,'        a["t"] += dt * max(.5,min(1.50,self.atk_speed))','        a["t"] += dt * max(.5,min(1.0 if a["id"]==player_attack_art.FIRE else 1.50,self.atk_speed))')
    s=rep(s,'                    g.projs.append(Proj(ox, oy, f * w["speed"], 0, 24, 24, dmg, False, w["color"], 1.3, kind="fire",\n                                        explode=72, kb=w["kb"]))','                    g.projs.append(Proj(self.cx+f*42, self.cy-14, f*w["speed"], 0, 76, 76, dmg, False, w["color"], 2.8, kind="giant_fire",\n                                        explode=210, kb=w["kb"]))')
    s=rep(s,'        if g.room.solid_px(self.x, self.y):','        if g.room.solid_px(self.x, self.y) or (self.kind=="giant_fire" and g.room.solid_px(self.x+sign(self.vx)*self.w*.35,self.y)):')
    s=rep(s,'            g.explode(self.x, self.y, self.explode, self.dmg, ("explosion", "magic"), wid=getattr(self,"wid",None))','            g.explode(self.x, self.y, self.explode, self.dmg, ("explosion", "magic"), color=(255,65,35) if self.kind=="giant_fire" else (255,160,60), wid=getattr(self,"wid",None))')
    s=rep(s,'        if impact_polish.draw_spell(self,s,cam):return','        if self.kind=="giant_fire":\n            player_attack_art.draw_fire(self,s,cam);return\n        if impact_polish.draw_spell(self,s,cam):return')
    s=rep(s,'        grip=draw_pixel_player(self,s,cam,bottom,blink)','        authored=player_attack_art.draw(self,s,cam,bottom,blink)\n        grip=authored[1] if authored else draw_pixel_player(self,s,cam,bottom,blink)')
    s=rep(s,'        if grip is not None and not blink and getattr(g,"mode",None)!="dialog":','        if grip is not None and not blink and getattr(g,"mode",None)!="dialog" and self.weapon_id!=player_attack_art.FIRE:')
    s=rep(s,'        if self.shield > 0:\n            x, y = self.cx - cam[0], self.cy - cam[1]','        if self.atk and self.atk["id"]==player_attack_art.FIRE and not authored and not blink and self.atk["t"]<self.atk["w"]["startup"]:\n            q=self.atk["t"]/self.atk["w"]["startup"]\n            player_attack_art.giant_fire(s,self.cx-cam[0]+self.facing*27,self.cy-cam[1]-9,4+19*q,self.atk["t"],self.facing,0.)\n        if self.shield > 0:\n            x, y = self.cx - cam[0], self.cy - cam[1]')
    s=rep(s,"            g.explode(self.x, self.y, self.explode, self.dmg, (\"explosion\", \"magic\"), color=(255,65,35) if self.kind==\"giant_fire\" else (255,160,60), wid=getattr(self,\"wid\",None))","            g.explode(self.x, self.y, self.explode, self.dmg, (\"explosion\", \"magic\"), color=(255,65,35) if self.kind==\"giant_fire\" else (255,160,60), wid=getattr(self,\"wid\",None))\n            if self.kind==\"giant_fire\":player_attack_art.fire_impact(g,self)")
    return s
edit('entities',entities)
edit('game',lambda s:rep(s,"        for im in self.impacts:\n            k = 1 - im[2] / 0.18","        for im in self.impacts:\n            if len(im)>5 and im[5]==\"giant_fire\":\n                from .player_attack_art import draw_fire_impact\n                draw_fire_impact(s,im,cam)\n                continue\n            k = 1 - im[2] / 0.18"))
edit('sprites',lambda s:rep(s,'    sheet = strip("weapons.png", 64)\n    return sheet[ART[wid]["i"]]','    if wid=="bacul_foc":\n        from .player_attack_art import fire_icon\n        key=("fire_spell_icon",True)\n        if key not in _img:_img[key]=fire_icon()\n        return _img[key]\n    sheet = strip("weapons.png", 64)\n    return sheet[ART[wid]["i"]]'))
edit('progression',lambda s:rep(s,"        if 'flare' in w['arts']:\n            shot.explode = 106\n        if 'fan' in w['arts']:","        if 'flare' in w['arts']:\n            shot.explode = max(shot.explode,245 if w['wid']=='bacul_foc' else 106)\n        if 'fan' in w['arts'] and w['wid']=='bacul_foc':\n            shot.dmg *= 1.12\n        if 'fan' in w['arts'] and w['wid']!='bacul_foc':"))
print('Staffless giant fire orb, authored player clips, ice mage loot, compatible saves.')
