"""Combat balance and frame-rate safeguards for the extracted original game."""
from pathlib import Path
import sys
root=Path(sys.argv[1])/"deepcells"
p=root/"entities.py"
s=p.read_text(encoding="utf-8")
def replace(old,new):
    global s
    assert s.count(old)>=1,(old[:90],s.count(old))
    s=s.replace(old,new) if old.startswith("        if self.slow > 0:") else s.replace(old,new,1)

# A hit may still deal damage during immunity, but cannot renew the stagger.
# Use unscaled real simulation dt for resistance, including ice-slowed enemies.
replace("        if self.slow > 0:\n            self.slow -= dt\n            dt *= 0.45",
"""        self._stun_guard = max(0., getattr(self, "_stun_guard", 0.) - dt)
        if self.slow > 0:
            self.slow -= dt
            dt *= 0.45""")
replace('''        if "stun" in tags and not self.boss:
            self.stun = max(self.stun, 1.3)
            self.vx = 0
            g.text(self.cx, self.y - 18, "ATORDIT", (255, 230, 120))
        elif not self.armor and not self.boss:
            self.stun = 0.18
            self.vx = kbx * kb
            self.vy = -140 if not self.flying else 0
            self.state = "idle" if self.state in ("windup", "attack") else self.state''',
'''        if "stun" in tags and not self.boss:
            if getattr(self, "_stun_guard", 0.) <= 0 and self.stun <= 0:
                self.stun = .48 if self.armor or self.elite else .72
                self._stun_guard = 2.6
                self.vx = 0
                g.text(self.cx, self.y - 18, "ATORDIT", (255, 230, 120))
        elif not self.armor and not self.boss and self.stun <= 0 and getattr(self, "_stun_guard", 0.) <= 0:
            self.stun = .12
            self._stun_guard = .48
            self.vx = kbx * kb
            self.vy = -100 if not self.flying else 0
            self.state = "idle" if self.state in ("windup", "attack") else self.state''')
# Preserve very short melee attack windows even if a browser frame is late.
replace('        a["t"] += dt * self.atk_speed\n        t = a["t"]',
        '        previous_t = a["t"]\n        a["t"] += dt * self.atk_speed\n        t = a["t"]')
replace('        elif w["startup"] <= t < w["startup"] + w["active"]:',
        '        elif t >= w["startup"] and previous_t < w["startup"] + w["active"]:')

# Replace the ogre's single leap loop with proximity-based, readable attacks.
start=s.index("    def ai(self, dt, g):",s.index("class Ogre(Enemy):"))
end=s.index("    def draw(",start)
s=s[:start]+'''    def ai(self, dt, g):
        p, room = g.player, g.room
        dx, dy = p.cx - self.cx, p.cy - self.cy
        distance=abs(dx)
        if self.state == "idle":
            sees=distance<360 and abs(dy)<125 and room.line_clear(self.cx,self.cy,p.cx,p.cy)
            if sees:
                self.face=sign(dx)
            ahead=self.cx+self.face*(self.w/2+6)
            self.vx=self.face*78 if sees and distance>83 and room_ok(room,ahead,self) else 0
            self._ogre_jump_cd=max(0.,getattr(self,"_ogre_jump_cd",0.)-dt)
            if sees and self.cool<=0 and self.on_ground and g.attackers(self)<2:
                if distance<=self.w/2+62:
                    self._ogre_attack="swing"
                    self.state,self.st,self.vx="windup",.40,0
                elif 105<distance<245 and self._ogre_jump_cd<=0:
                    self._ogre_attack="jump"
                    self.state,self.st,self.vx="windup",.72,0
        elif self.state=="windup":
            self.vx=0
            self.st-=dt
            if self.st<=0:
                if getattr(self,"_ogre_attack","jump")=="swing":
                    self.state,self.st="slam",.24
                    g.sfx.play("heavy")
                    reach=64
                    bx=self.cx+self.w*.15 if self.face>0 else self.cx-self.w*.15-reach
                    box=(bx,self.y+self.h-78,reach,78)
                    if overlap(box,p.hurtbox()) and room.line_clear(self.cx,self.cy,p.cx,p.cy):
                        p.hurt(self.dmg*.78,self.cx,g,source=self.name+": cop")
                    g.add_shake(4)
                elif distance<280 and room.line_clear(self.cx,self.cy,p.cx,p.cy):
                    self.face=sign(dx)
                    self._ogre_jump_cd=3.0
                    self.state,self.st="leap",1.4
                    self.vy=-640
                    self.vx=clamp(dx/.67,-280,280)
                    self.on_ground=False
                    g.sfx.play("heavy")
                else:
                    self.state,self.st="recover",.25
        elif self.state=="leap":
            self.st-=dt
            if self.hit_wall:self.vx=0
            if self.on_ground:
                self.state,self.st,self.vx="land_attack",.28,0
                g.add_shake(8)
                g.sfx.play("land")
                box=(self.cx-self.w*.85,self.y+self.h-40,self.w*1.7,48)
                if overlap(box,p.hurtbox()) and room.line_clear(self.cx,self.cy,p.cx,p.cy):
                    p.hurt(self.dmg,self.cx,g,source=self.name+": salt")
            elif self.st<=0:self.vx=0
        elif self.state in ("slam","land_attack"):
            self.vx=0
            self.st-=dt
            if self.st<=0:self.state,self.st="recover",.42 if self.state=="slam" else .62
        elif self.state=="recover":
            self.vx=0
            self.st-=dt
            if self.st<=0:self.state,self.cool="idle",.42
''' + s[end:]
p.write_text(s,encoding="utf-8")

# Retain different roles: burst, reach, speed, control, ammo and defensive utility.
p=root/"weapons.py"
s=p.read_text(encoding="utf-8")
s += '''
# Balance pass: all values remain base values, compatible with existing upgrades.
BALANCE = {
    "espasa": dict(dmg=10, recovery=.15),
    "daga": dict(dmg=5, recovery=.10),
    "gran": dict(dmg=29, startup=.32, recovery=.39),
    "llanca": dict(dmg=14, recovery=.25),
    "destral": dict(dmg=22, recovery=.33),
    "maca": dict(dmg=12, startup=.30, recovery=.48, hitstop=.065,
                 desc="Atordeix breument. Els enemics guanyen resistència temporal. Trenca escuts."),
    "fuet": dict(dmg=8, recovery=.17),
    "escut": dict(dmg=4, recovery=.30),
    "arc": dict(dmg=10, recovery=.32),
    "ballesta": dict(dmg=26, recovery=.85),
    "bacul_foc": dict(dmg=15, recovery=.47),
    "bacul_gel": dict(dmg=5, recovery=.32),
    "tom_llamps": dict(dmg=12, recovery=.50),
    "estoc": dict(dmg=8, recovery=.16),
    "katana": dict(dmg=12, recovery=.24),
    "guadanya": dict(dmg=25, recovery=.42),
    "daga_llancadissa": dict(dmg=6, recovery=.20),
    "arc_llarg": dict(dmg=22, recovery=.45),
    "bacul_veri": dict(dmg=5, recovery=.38),
}
for _wid, _values in BALANCE.items():
    WEAPONS[_wid].update(_values)
'''
p.write_text(s,encoding="utf-8")

# Browser adaptive detail: no collision, enemies, pickups, or lights removed.
p=root/"game.py"
s=p.read_text(encoding="utf-8")
replace("        ambient_detail.ground(self, cam)",'        if not getattr(self,"_web_low_detail",False):\n            ambient_detail.ground(self, cam)')
replace("        ambient_detail.air(self, cam, theme)",'        if not getattr(self,"_web_low_detail",False):\n            ambient_detail.air(self, cam, theme)')
replace("        for f in self.fx:\n            if f[8] == 0 and f[7] > 20:",
        '        for f in self.fx:\n            if not (-80 < f[0]-cam[0] < VW+80 and -80 < f[1]-cam[1] < VH+80):continue\n            if f[8] == 0 and f[7] > 20:')
replace('        else:\n            real.blit(pygame.transform.scale(self.world, (W, H)), (0, 0))',
        '''        else:
            scaled=getattr(self,"_scaled_world",None)
            if scaled is None or scaled.get_size()!=(W,H):
                scaled=self._scaled_world=pygame.Surface((W,H),0,self.world)
            pygame.transform.scale(self.world,(W,H),scaled)
            real.blit(scaled,(0,0))''')
p.write_text(s,encoding="utf-8")
print("Combat balance, ogre melee/leap, anti-stunlock and adaptive rendering applied.")
