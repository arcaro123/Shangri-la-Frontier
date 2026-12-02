"""Apply phase 2/3 changes on the verified extracted runtime."""
from pathlib import Path
import ast,sys,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("combat_polish.py"),root/"combat_polish.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def method(s,cls,name,fn):
    a=ast.parse(s)
    scope=a.body if cls is None else next(n.body for n in a.body if isinstance(n,ast.ClassDef) and n.name==cls)
    n=next(n for n in scope if isinstance(n,ast.FunctionDef) and n.name==name)
    lines=s.splitlines(keepends=True)
    old="".join(lines[n.lineno-1:n.end_lineno])
    new=fn(old)
    return "".join(lines[:n.lineno-1])+new.rstrip()+"\n"+"".join(lines[n.end_lineno:])
def entities(s):
    s=rep(s,"from . import enemy_scale, enemy_motion","from . import enemy_scale, enemy_motion, combat_polish")
    def start(m):
        m=rep(m,"        PG.prepare_weapon(w, self, g.meta)","        PG.prepare_weapon(w, self, g.meta)\n        combat_polish.balance(w,WEAPONS[w[\"wid\"]])")
        m=rep(m,"        self.cur = slot","        self.cur = slot\n        self.wtrail.clear()")
        return m
    s=method(s,"Player","start_attack",start)
    def update(m):
        m=rep(m,"            self.atk = None\n            self.heal_t = 0","            self.atk = None\n            self.lunge_t=0\n            self.wtrail.clear()\n            self.heal_t = 0")
        # Prefer the last buffered button over a previously held one.
        m=rep(m,'            slot = 0 if inp.held("attack") else (1 if inp.held("attack2") else None)\n            if slot is None and self.abuf > 0:\n                slot = self.abuf_slot',
          '            slot = self.abuf_slot if self.abuf>0 else (0 if inp.held("attack") else (1 if inp.held("attack2") else None))')
        m=rep(m,'self.abuf, self.abuf_slot = 0.22,','self.abuf, self.abuf_slot = 0.28,') if m.count('self.abuf, self.abuf_slot = 0.22,')==1 else m.replace('self.abuf, self.abuf_slot = 0.22,','self.abuf, self.abuf_slot = 0.28,')
        return m
    s=method(s,"Player","update",update)
    def hurt(m):
        return rep(m,"        self.atk = None\n        self.heal_t = 0","        self.atk = None\n        self.lunge_t=0\n        self.wtrail.clear()\n        self.heal_t = 0")
    s=method(s,"Player","hurt",hurt)
    def attack(m):
        # Cap animation-speed multipliers without changing character speed.
        return rep(m,'        a["t"] += dt * self.atk_speed','        a["t"] += dt * max(.5,min(1.50,self.atk_speed))')
    s=method(s,"Player","update_attack",attack)
    def draw_weapon(m):
        m=rep(m,"        if f < 0:\n            ang = 180 - ang","        if self.atk:\n            ang=combat_polish.weapon_angle(self.atk,ang)\n        if f < 0:\n            ang = 180 - ang")
        m=rep(m,'        if a and a["w"]["kind"] == "melee" and not ART[wid]["fixed"]:\n            self.wtrail.append((px + cam[0], py + cam[1], ang, 0.12))',
          '''        if a and a["w"]["kind"]=="melee" and not ART[wid]["fixed"]:
            stage,_=combat_polish.timing(a)
            if stage==1 and (not self.wtrail or getattr(self,"_trail_stamp",None)!=int(self.anim*30)):
                self._trail_stamp=int(self.anim*30)
                self.wtrail.append((px+cam[0],py+cam[1],ang,.10))
                self.wtrail=self.wtrail[-3:]''')
        return m
    s=method(s,"Player","draw_weapon",draw_weapon)
    def eupdate(m):
        return rep(m,"            self.ai(dt, g)\n            enemy_motion.steer", "            self.ai(dt, g)\n            combat_polish.transition(self,prev_state)\n            enemy_motion.steer")
    s=method(s,"Enemy","update",eupdate)
    s=method(s,"Enemy","render",lambda m:rep(m,"        self.draw(s, cam)","        self.draw(s, cam)\n        combat_polish.tell(self,s,cam)"))
    # Add the same group attack budget to species previously exempt from it.
    def gated(m,old,new):return rep(m,old,new)
    for cls,old,new in (
        ("Flyer","if self.cool <= 0 and self.can_see(g, 300):","if self.cool <= 0 and self.can_see(g, 300) and combat_polish.can_start(g,self):"),
        ("Charger","and room.line_clear(self.cx, self.cy, p.cx, p.cy)):","and room.line_clear(self.cx, self.cy, p.cx, p.cy) and combat_polish.can_start(g,self)):"),
        ("Imp","if self.cool <= 0 and abs(dx) < 520 and g.room.line_clear(self.cx, self.cy, p.cx, p.cy):","if self.cool <= 0 and abs(dx) < 520 and g.room.line_clear(self.cx, self.cy, p.cx, p.cy) and combat_polish.can_start(g,self):"),
        ("Slime","if self.cool <= 0 and visible:","if self.cool <= 0 and visible and combat_polish.can_start(g,self):"),
    ):
        s=method(s,cls,"ai",lambda m:rep(m,old,new))
    # Charge telegraph stays facing the committed direction; do not pursue off ledges.
    s=method(s,"Charger","ai",lambda m:rep(m,'if self.hit_wall or (self.on_ground and not room.ground_px(ahead, self.y + self.h + 4)):', 'if self.hit_wall or (self.on_ground and not self.safe_step(room,self.dirx)):'))
    # The stone guardian walks with its weight instead of overlapping the player.
    s=method(s,"Golem","ai",lambda m:rep(m,'self.vx = self.face * 40 if (sees and abs(dx) > 70 and room_ok(room, ahead, self)) else 0','self.vx = self.face * 52 if (sees and abs(dx) > max(86,self.w) and room_ok(room, ahead, self)) else 0'))
    # A wolf cannot remain indefinitely stuck in its pounce against a wall.
    s=method(s,"Wolf","ai",lambda m:rep(m,'if self.on_ground and self.st < 0.45:','if (self.on_ground and self.st < 0.45) or self.hit_wall or self.st<=-.35:'))
    return s
edit("entities",entities)
def timing(s):
    s=rep(s,'ATTACKS = frozenset','from . import combat_polish\nATTACKS = frozenset')
    s=rep(s,"getattr(e,'ogre_action','slam')=='slam'","getattr(e,'_ogre_attack','jump')=='jump'")
    s=rep(s,"    if getattr(e,'flash',0)>0 or getattr(e,'_pixel_hurt_until',0)>e.t: return 'hurt'",
        "    if (getattr(e,'flash',0)>0 or getattr(e,'_pixel_hurt_until',0)>e.t) and (state not in ATTACKS or getattr(e,'stun',0)>0): return 'hurt'")
    s=rep(s,"        a=p.atk;w=a['w'];t=a['t'];start=", "        a=p.atk\n        family_pose=combat_polish.pose_index(a,clips)\n        if family_pose is not None:return family_pose\n        w=a['w'];t=a['t'];start=")
    return s
edit("animation_timing",timing)
def pixels(s):
    s=rep(s,"    idx=frame_for(role,state,elapsed,clips[role],name,e.st)",
     """    idx=frame_for(role,state,elapsed,clips[role],name,e.st)
    if state=="windup" and not e.boss and role in ("attack","special"):
        length=max(.01,getattr(e,"_windup_length",e.st))
        cut=max(1,int(clips[role]*.48)) if role=="attack" else min(4,clips[role])
        idx=min(cut-1,int(max(0.,1-e.st/length)*cut))""")
    return s
edit("pixel_enemies",pixels)
def game(s):
    # Keep real overlap and line-of-sight checks. Reuse the active enemy list during enemy AI.
    s=method(s,"Game","attackers",lambda m:'''    def attackers(self,e):
        from .combat_polish import nearby_attackers
        return nearby_attackers(self,e)''')
    return s
edit("game",game)
print("Phase 2/3: weapon families, capped upgrade timing, buffered attacks, bounded trails, readable windups and enemy coordination.")
