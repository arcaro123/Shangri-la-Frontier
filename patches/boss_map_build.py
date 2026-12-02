"""Boss and level upgrade applied after previous patches."""
from pathlib import Path
import ast,sys,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("boss_art.py"),root/"boss_art.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def method(s,cls,name,code):
    a=ast.parse(s);cl=next(n for n in a.body if isinstance(n,ast.ClassDef) and n.name==cls)
    n=next(n for n in cl.body if isinstance(n,ast.FunctionDef) and n.name==name)
    lines=s.splitlines(keepends=True)
    return "".join(lines[:n.lineno-1])+code.rstrip()+"\n"+"".join(lines[n.end_lineno:])
def bosses(s):
    s=rep(s,"from . import sprites as SPR","from . import sprites as SPR, boss_art")
    # Phase changes are distinct and never overlap an older attack pattern.
    s=rep(s,"        self.tele = max(0.0, self.tele - dt)",
      """        if type(self).__name__ in ("DragonBoss","KingBoss"):
            ph=self.phase()
            old=getattr(self,"_visual_phase",1)
            if ph!=old:
                self._visual_phase=ph
                self._phase_change=.95
                self.script=self.cond=None
                self.wait=self.tele=self.swing=0.
                self.vx=self.vy=0
                self.state="idle"
                self.idle_t=1.0
                g.projs=[p for p in g.projs if not p.hostile]
                g.hazards=[]
                g.boss_title=(self.title+" · "+("DESPERTAR","RESSONÀNCIA","ÚLTIMA LLUM")[ph-1],2.)
                g.sfx.play("boss")
            if getattr(self,"_phase_change",0)>0:
                self._phase_change=max(0.,self._phase_change-dt)
                return
            if self.tele>getattr(self,"_last_tele",0):
                self._tell_duration=self.tele
            self._last_tele=self.tele
        self.tele = max(0.0, self.tele - dt)""")
    # New dragon attack selection instead of inheriting the generic goblin boss.
    s=method(s,"DragonBoss","draw",'''    def pick(self):
        ph=self.phase()
        options=[self.a_combo,self.a_leap,self.a_breath]
        if ph>=2:options+=[self.a_crystal_rain]
        if ph==3:options+=[self.a_breath,self.a_crystal_rain]
        options=[o for o in options if o!=self.last] or options
        self.last=random.choice(options)
        self.start(self.last())
    def a_breath(self):
        g=self.g;self.face_player()
        self.vx=0
        self.tele=.9
        yield .9
        self.swing=.42
        g.sfx.play("magic_fire")
        for i in range(3 if self.phase()==1 else 4):
            for v in (-.16,.16):
                g.projs.append(Proj(self.cx+self.face*64,self.cy-5,self.face*360,v*230,24,24,self.dmg,True,(247,145,73) if self.phase()<3 else (133,211,255),1.8))
            yield .16
        yield .7
    def a_crystal_rain(self):
        g=self.g;self.tele=.7
        yield .7
        self.swing=.42
        lo,hi=self.arena
        for i in range(3):
            x=clamp(g.player.cx+(i-1)*105,lo+40,hi-40)
            g.hazards.append(Hazard((x-26,self.floor_px-190,52,190),.8,.25,self.dmg,(222,154,92) if self.phase()<3 else (128,210,255)))
            yield .28
        yield .8
    def draw(self,s,cam):
        boss_art.draw(self,s,cam,"dragon")''')
    s=rep(s,'super().__init__(x, yb, key, 60, 60, 760)','super().__init__(x, yb, key, 76, 96, 760)')
    s=rep(s,'        self.y = yb - 60','        self.y = yb - 96')
    s=rep(s,'self.hover_y = self.floor_y() - 190','self.hover_y = self.floor_y() - 132')
    s=method(s,"KingBoss","pick",'''    def pick(self):
        ph=self.phase()
        if ph==1:options=[self.a_aimed,self.a_dive]
        elif ph==2:options=[self.a_orbs,self.a_spikes,self.a_dive]
        else:options=[self.a_crown,self.a_aimed,self.a_dive]
        options=[o for o in options if o!=self.last] or options
        self.last=random.choice(options)
        self.start(self.last())
    def a_crown(self):
        g=self.g;self.vx=self.vy=0
        self.tele=1.0
        yield 1.0
        self.swing=.42
        lo,hi=self.arena
        # A clearly marked open lane remains in each wave.
        for wave in range(2):
            width=max(1.,hi-lo)
            positions=[lo+width*(i+.5)/7 for i in range(7)]
            safe=min(range(7),key=lambda i:abs(positions[i]-g.player.cx))
            for i,x in enumerate(positions):
                if abs(i-safe)<=1:continue
                g.hazards.append(Hazard((x-23,self.floor_px-220,46,220),.95,.28,self.dmg,(130,213,255)))
            g.sfx.play("trap_warning")
            yield 1.3
        yield 1.0''')
    s=method(s,"KingBoss","draw",'''    def draw(self,s,cam):
        boss_art.draw(self,s,cam,"king")''')
    return s
edit("bosses",bosses)
def patterns(s):
    return rep(s,"    if b is None or b.dead:return","    if b is None or b.dead or type(b).__name__ in ('DragonBoss','KingBoss'):return")
edit("boss_patterns",patterns)
def game(s):
    s=rep(s,"        world_art.draw_chamber_profiles(self, cam)","        world_art.draw_chamber_profiles(self, cam)\n        from . import boss_art\n        boss_art.arena(self,cam)")
    s=rep(s,'        if b and not b.dead:\\n            bw2 = 336',
      '''        if b and not b.dead and type(b).__name__=="KingBoss":
            from .boss_art import final_hud
            final_hud(self,b)
        elif b and not b.dead:
            bw2 = 336''')
    # Defeat animation and final reward persist through existing save mechanism.
    a=s.index("    def on_boss_dead(");b=s.index("\n    def ",a+10)
    m=s[a:b]
    m=rep(m,'        if pixel_name and "death" in PIXEL_INDEX.get(pixel_name,{}):',
      '''        if type(e).__name__ in ("DragonBoss","KingBoss"):
            from .boss_art import Defeat
            self.corpses.append(Defeat(e))
        elif pixel_name and "death" in PIXEL_INDEX.get(pixel_name,{}):''')
    m=rep(m,'        if e.key == "boss2":\n            self.show_msg("El Rei Podrit ha caigut! Camina cap a la llum del sol...", 5)',
      '''        if e.key == "boss2":
            self.meta["fragments"]+=40
            self.save_meta()
            self.show_msg("El Rei Podrit ha caigut! +40 fragments del llegat. Segueix la llum...", 5)''')
    s=s[:a]+m+s[b:]
    s=rep(s,'        self.sfx.update_music(None if self.mode == "story" else theme, bool(self.boss or self.amb_active is not None) and self.mode == "play", dt)',
      '''        if self.boss and type(self.boss).__name__=="KingBoss" and self.mode=="play":
            theme="final_guardian"
        self.sfx.update_music(None if self.mode == "story" else theme, bool(self.boss or self.amb_active is not None) and self.mode == "play", dt)''')
    return s
edit("game",game)
def sound(s):
    return rep(s,'target="combat" if self.combat_tail>0. and theme not in ("menu","santuari") else theme',
       'target="combat" if self.combat_tail>0. and theme not in ("menu","santuari","final_guardian") else theme')
edit("sound",sound)

def maze(s):
    # All extra links are between neighbouring stations on the same depth.
    # Preserve the selected secret and every arena/checkpoint/entrance.
    s=rep(s,'    _,_,secret_node,secret_side=min(candidates)',
      '''    _,_,secret_node,secret_side=min(candidates)
    protected={start,end,chart.rest,chart.fight,secret_node,*bosses}
    extra=[]
    for a in nodes:
        for b in nodes:
            if a>=b or a in protected or b in protected:continue
            if a[1]!=b[1] or abs(int(a[0])-int(b[0]))!=1:continue
            if (a,b) not in edges:extra.append((a,b))
    if extra:
        edges=sorted(edges+[layout_rng.choice(extra)])''')
    s=rep(s,'    lv.layout_version = 4','    lv.layout_version = 5')
    s=rep(s,'            contour += 0.9 * sin(4*pi*t + int(a) * 0.2) * shape * 0.55',
      '''            contour += 0.9 * sin(4*pi*t + int(a) * 0.2) * shape * 0.55
            contour += (1.25+(gen.seed%7)*.14)*sin(2*pi*t+((gen.seed+int(a)*17)%11)*.4)*shape''')
    # Reward exploration at a safe section of one optional gallery.
    s=rep(s,'    gen.place_treasures()\n    from .encounters import mark_optional_chest',
      '''    gen.place_treasures()
    lv.optional_rewards=[]
    optional=[seg for seg in gallery_segments if seg.get("edge") is not None and seg["edge"] not in main_edges]
    layout_rng.shuffle(optional)
    for seg in optional:
        for i in sorted(range(5,max(5,len(seg["cols"])-5)),key=lambda i:abs(i-len(seg["cols"])/2)):
            tx,fy=seg["cols"][i],seg["F"][i]
            if not all(lv.tile(tx+d,fy)=="#" and lv.tile(tx+d,fy-1)=="." and lv.tile(tx+d,fy-2)=="." for d in (-1,0,1)):continue
            if any(abs(tx*32+16-x)<150 and abs(fy*32-y)<100 for _,x,y,_ in lv.spawns):continue
            if any(abs(tx*32+16-lift["x"])<160 and lift["high"]-32<=fy*32<=lift["low"]+32 for lift in lv.lifts):continue
            lv.spawn("W",tx,fy-1,dict(kind="cells",n=layout_rng.randint(70,115)))
            lv.optional_rewards.append((tx,fy));break
        if len(lv.optional_rewards)>=2:break
    from .encounters import mark_optional_chest''')
    return s
edit("maze",maze)
def biome(s):
    # Existing biome-specific mechanics are guaranteed more often; optional
    # random events remain independent and limited to three.
    s=rep(s,'    for key,name,prop,effect,chance in BIOMES[level]:','    for feature_index,(key,name,prop,effect,chance) in enumerate(BIOMES[level]):')
    s=rep(s,'        if force or roll<chance:','        if force or feature_index<2 or roll<chance:')
    return s
edit("expedition_features",biome)
print("Phase 4/5: original dragon and final guardian artwork, phase patterns, finale reward and music, optional route variety and biome mechanics.")
