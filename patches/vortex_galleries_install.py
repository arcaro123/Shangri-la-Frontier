from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("vortex_galleries.py"),root/"vortex_galleries.py")
shutil.copyfile(Path(__file__).with_name("vortex_attunements.py"),root/"vortex_attunements.py")
def edit(name,a,b):
    p=root/(name+".py");s=p.read_text(encoding="utf-8")
    assert s.count(a)==1,(name,a,s.count(a))
    s=s.replace(a,b);ast.parse(s);p.write_text(s,encoding="utf-8")
edit("levels","    exploration.extend(room)\\n    return room".replace("\\n","\n"),"    exploration.extend(room)\n    from . import vortex_galleries\n    return vortex_galleries.extend(room,seed)")
edit("game","        biome_depth.chamber(self,cam)","        biome_depth.chamber(self,cam)\n        from . import vortex_galleries\n        vortex_galleries.draw(self,cam)")

edit("entities","        WM.prepare(self.atk,self,g)","        WM.prepare(self.atk,self,g)\n        from . import vortex_attunements\n        vortex_attunements.apply_attack(self.atk,self,g)")
edit("entities","            WM.after_melee(g,a,hits)",
     "            WM.after_melee(g,a,hits)\n            from . import vortex_attunements\n            vortex_attunements.after_melee(g,a,hits)")
p=root/"game.py"
s=p.read_text(encoding="utf-8")+"\nfrom . import vortex_attunements as _vortex_attunements\n_vortex_attunements.install()\n"
ast.parse(s);p.write_text(s,encoding="utf-8")

# Reuse the existing map service icon; the new marker obeys fog of war.
edit("cartography","    out.append(('player',g.player.cx/TILE,g.player.cy/TILE))",
     "    from . import vortex_attunements as VA\n    altar=VA.gallery_object(g)\n    if altar and not VA.claimed(g,altar):add('service',altar['x'],altar['y']-24)\n    out.append(('player',g.player.cx/TILE,g.player.cy/TILE))")

# V2 routes and browser pacing. Keep the existing native sanctuary geometry.
shutil.copyfile(Path(__file__).with_name("vortex_routes.py"),root/"vortex_routes.py")
edit("game","    def load_level(self, n, at=None):\\n        self.level_no = n".replace("\\n","\n"),
     "    def load_level(self, n, at=None):\n        from . import vortex_routes as VR\n        VR.visit(self,n)\n        self.level_no = n")
edit("game","self.room = build_sanctuary(NEXT[from_id], from_id)",
     "self.room = build_sanctuary(VR.options(self,from_id), from_id)")
edit("game","    def load_sanctuary(self, from_id):",
     "    def load_sanctuary(self, from_id):")
edit("game",'        self.room = build_sanctuary(VR.options(self,from_id), from_id)',
     '        from . import vortex_routes as VR\n        VR.visit(self,from_id)\n        self.room = build_sanctuary(VR.options(self,from_id), from_id)')
edit("game",'lambda t=obj["target"]: self.load_level(t)',
     'lambda t=obj["target"]: __import__("deepcells.vortex_routes",fromlist=["enter"]).enter(self,t)')
edit("game",'self.draw_text(info[1], self.f, info[2], W // 2, H - 218, center=True)',
     'from . import vortex_routes as VR\n                    self.draw_text(info[1], self.f_small, info[2], W // 2, H - 241, center=True)\n                    self.draw_text(VR.description(obj["target"]), self.f, info[2], W // 2, H - 218, center=True)')

# V2 generation is opt-in only for newly started expeditions.
edit("game","    def new_game(self, class_id=\"espadatxi\"):\n        self.reset_progress()",
     "    def new_game(self, class_id=\"espadatxi\"):\n        self.reset_progress()\n        from . import vortex_routes as VR\n        self.expedition_state[VR.LAYOUT_KEY]=True")
edit("game","self.room = build_level(n, self.seed)",
     "self.room = build_level(n, self.seed, variation=VR.variation(self))")
edit("levels","def build_level(n, seed):","def build_level(n, seed, variation=0):")
edit("levels","    room=build(Gen(n, seed))",
     "    gen=Gen(n,seed)\n    gen.vortex_variation=bool(variation)\n    room=build(gen)")
edit("levels","    return vortex_galleries.extend(room,seed)",
     "    room=vortex_galleries.extend(room,seed)\n    if variation:vortex_galleries.rare_annex(room,seed)\n    return room")
edit("ascension","    g.expedition_state={KEY:st}",
     "    from . import vortex_routes as VR\n    modern=VR.variation(g)\n    g.expedition_state={KEY:st}\n    if modern:g.expedition_state[VR.LAYOUT_KEY]=True")
edit("maze","    depth = chart.depth + layout_rng.randint(-1, 2)",
     "    depth = chart.depth + layout_rng.randint(-1, 2)\n    mode=(gen.seed+n*7)%3 if getattr(gen,'vortex_variation',False) else -1\n    if mode>=0:\n        pitch+=(-3,2,5)[mode]\n        depth+=(0,3,-1)[mode]")
edit("maze","        widths[k] = ax if k in bosses else (15 if k == chart.fight else 7 + (row + col + n) % 5)",
     "        widths[k] = ax if k in bosses else (15 if k == chart.fight else 7 + (row + col + n) % 5)\n        if mode>=0 and k not in bosses and k not in (start,chart.rest,chart.fight):\n            widths[k]=max(7,widths[k]+((-1,1,2)[(mode+row+col)%3]))")
edit("maze","    if extra:\n        edges=sorted(edges+[layout_rng.choice(extra)])",
     "    if extra:\n        selected=layout_rng.choice(extra)\n        edges=sorted(edges+[selected])\n        if mode==2 and len(extra)>1:edges=sorted(edges+[layout_rng.choice([e for e in extra if e!=selected])])")
edit("maze","    lv.layout_version = 5","    lv.layout_version = 5\n    lv.vortex_layout_mode=mode")
edit("maze",'        elif k not in (start, chart.rest):\n            gallery_segments.append(seg)',
     '        elif k not in (start, chart.rest):\n            gallery_segments.append(seg)\n            if mode>=0 and k not in vertical_nodes and k!=secret_node:\n                offset=(-3,0,3)[(mode+int(k))%3]\n                for up in (3,6) if mode==1 else (3,):\n                    yy=f-up;xx=x+offset-2\n                    if all(lv.tile(tx,y)=="." for tx in range(xx,xx+5) for y in range(yy-2,yy+1)):\n                        lv.plat(xx,yy,5)')
edit("game","    def open_chest(self, c):\n        if c.taken: return",
     "    def open_chest(self, c):\n        if c.taken: return\n        guard=c.extra.get('vault_guard')\n        if guard is not None and any(not e.dead and e.key==(self.level_no,guard) for e in self.enemies):\n            self.show_msg('Derrota el guardià de la cambra per obrir el cofre.',3)\n            return")
# Common-case theme lookup avoids scanning the single immutable theme box.
edit("rooms","    def theme_at(self, tx, ty=None):",
     "    def theme_at(self, tx, ty=None):\n        if len(self.theme_boxes)==1:return self.theme_boxes[0][4]")

# V4/V5 equipment instances. Native attack, swap and drop ownership remain.
shutil.copyfile(Path(__file__).with_name("vortex_gear.py"),root/"vortex_gear.py")
shutil.copyfile(Path(__file__).with_name("vortex_legends.py"),root/"vortex_legends.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")
assert s.count('Drop("weapon", ')==4
s=s.replace('Drop("weapon", ','GEAR.drop(self, ')
s=s.replace('        lst[slot] = wid\n','        old_gear=GEAR.swap(self,slot,d) if ch["kind"]=="weapon" else None\n        lst[slot] = wid\n',1)
a='        self.drops.append(Drop(ch["kind"], old, p.cx, p.y + p.h))'
b='        dropped=Drop(ch["kind"], old, p.cx, p.y + p.h)\n        if old_gear is not None:dropped.vortex_gear=old_gear\n        self.drops.append(dropped)'
assert s.count(a)==1;s=s.replace(a,b)
a='        self.mode = "play"\n\n    def upgrade_cost'
assert s.count(a)==1;s=s.replace(a,'        self.mode = "play"\n        self.save()\n\n    def upgrade_cost')
s+='\nfrom . import vortex_gear as GEAR\nGEAR.install(Game)\n'
ast.parse(s);p.write_text(s,encoding="utf-8")
edit("entities","        vortex_attunements.apply_attack(self.atk,self,g)",
     "        vortex_attunements.apply_attack(self.atk,self,g)\n        from . import vortex_gear\n        vortex_gear.prepare(g,self,self.atk)")
edit("entities","            vortex_attunements.after_melee(g,a,hits)",
     "            vortex_attunements.after_melee(g,a,hits)\n            from . import vortex_gear\n            vortex_gear.contact(g,a,hits)")
edit("ascension","    modern=VR.variation(g)",
     "    modern=VR.variation(g)\n    from . import vortex_gear as GEAR\n    gear=GEAR.inherit(g)")
edit("ascension","    if modern:g.expedition_state[VR.LAYOUT_KEY]=True",
     "    if modern:g.expedition_state[VR.LAYOUT_KEY]=True\n    g.expedition_state[GEAR.KEY]=gear")

# V9/V10: exact frame-scoped neighborhood queries.
shutil.copyfile(Path(__file__).with_name("vortex_neighbors.py"),root/"vortex_neighbors.py")
edit("game","        self._enemy_ai_active = tuple(active)\n        self._pursuit_budget=3\n        for e in active:",
     "        self._enemy_ai_active = tuple(active)\n        self._pursuit_budget=3\n        from . import vortex_neighbors as VN\n        self._vortex_ai_max_height=max((e.h for e in active),default=0)\n        for e in VN.ordered(self,active):")
# V7/V8 mutation and merchant services; only visible inside a real refuge.
shutil.copyfile(Path(__file__).with_name("vortex_refuge.py"),root/"vortex_refuge.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")+'\nfrom . import vortex_refuge as REFUGE\nREFUGE.install(Game)\n'
ast.parse(s);p.write_text(s,encoding="utf-8")
edit("entities","        vortex_gear.prepare(g,self,self.atk)",
     "        vortex_gear.prepare(g,self,self.atk)\n        from . import vortex_refuge\n        vortex_refuge.prepare(g,self,self.atk)")
edit("entities","            vortex_gear.contact(g,a,hits)",
     "            vortex_gear.contact(g,a,hits)\n            from . import vortex_refuge\n            vortex_refuge.contact(g,a,hits)")
edit("vortex_animation","            vortex_attunements.after_skill(p,i,g)",
     "            vortex_attunements.after_skill(p,i,g)\n            from . import vortex_refuge\n            vortex_refuge.skill(p,i,g)")
edit("ascension","    gear=GEAR.inherit(g)",
     "    gear=GEAR.inherit(g)\n    from . import vortex_refuge as REFUGE\n    mutations=REFUGE.inherited(g)")
edit("ascension","    g.expedition_state[GEAR.KEY]=gear",
     "    g.expedition_state[GEAR.KEY]=gear\n    g.expedition_state[REFUGE.KEY]=mutations")

# V11/V12: new-run variants and an optional rare guard; reuse approved art.
shutil.copyfile(Path(__file__).with_name("vortex_variants.py"),root/"vortex_variants.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")+'\nfrom . import vortex_variants as VARIANTS\nVARIANTS.install()\n'
ast.parse(s);p.write_text(s,encoding="utf-8")

# V13–V15: Fractures selected only in the hub, saved per expedition, and
# unique permanent mastery rewards. Keep original trial and Ascension paths.
shutil.copyfile(Path(__file__).with_name("vortex_fractures.py"),root/"vortex_fractures.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")
a="        self.trial = longquest.selected(self.meta)"
assert s.count(a)==1;s=s.replace(a,a+"\n        DF.begin(self)")
# Native refill locations, including a recovered checkpoint before the
# saved actual flask count is restored. Capacity and other rewards remain.
assert s.count("p.flasks = p.max_flasks")>=4
s=s.replace("p.flasks = p.max_flasks","p.flasks = DF.refill(self,p)")
s+="\nfrom . import vortex_fractures as DF\nDF.install(Game)\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
edit("entities","self.cool = max(0.0,self.cool-dt*(1 if self.boss else 1+.12*trial))",
     "self.cool = max(0.0,self.cool-dt*(1 if self.boss else 1+.12*trial+getattr(self,'_vortex_fracture_speed',0.)))")
edit("ascension","    mutations=REFUGE.inherited(g)",
     "    mutations=REFUGE.inherited(g)\n    from . import vortex_fractures as DF\n    fracture=DF.rank(g)")
edit("ascension","    g.expedition_state[REFUGE.KEY]=mutations",
     "    g.expedition_state[REFUGE.KEY]=mutations\n    g.expedition_state[DF.KEY]=fracture")

# V16/V17: additional contextual events; preserve old twelve-entry catalogue.
shutil.copyfile(Path(__file__).with_name("vortex_encounters.py"),root/"vortex_encounters.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")+'\nfrom . import vortex_encounters as ENCOUNTERS\nENCOUNTERS.install()\n'
ast.parse(s);p.write_text(s,encoding="utf-8")

# V18/V19: original guild architecture, project services and class trees.
shutil.copyfile(Path(__file__).with_name("vortex_guild.py"),root/"vortex_guild.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")
a="        self.player.apply_class(CLASS_BY_ID[class_id])"
assert s.count(a)==1;s=s.replace(a,a+"\n        GUILD.begin(self,class_id)")
s+="\nfrom . import vortex_guild as GUILD\nGUILD.install(Game)\n"
ast.parse(s);p.write_text(s,encoding="utf-8")
edit("entities","        vortex_refuge.prepare(g,self,self.atk)",
     "        vortex_refuge.prepare(g,self,self.atk)\n        from . import vortex_guild\n        vortex_guild.prepare(g,self,self.atk)")
edit("entities","            vortex_refuge.contact(g,a,hits)",
     "            vortex_refuge.contact(g,a,hits)\n            from . import vortex_guild\n            vortex_guild.contact(g,a,hits)")
edit("vortex_animation","            vortex_refuge.skill(p,i,g)",
     "            vortex_refuge.skill(p,i,g)\n            from . import vortex_guild\n            vortex_guild.skill(p,i,g)")
edit("ascension","    fracture=DF.rank(g)",
     "    fracture=DF.rank(g)\n    from . import vortex_guild as GUILD\n    guild=GUILD.inheritance(g)")
edit("ascension","    g.expedition_state[DF.KEY]=fracture",
     "    g.expedition_state[DF.KEY]=fracture\n    g.expedition_state[GUILD.KEY]=guild")

# V20/V21: read-only comparison and route map on the original pause menu.
shutil.copyfile(Path(__file__).with_name("vortex_overview.py"),root/"vortex_overview.py")
p=root/"game.py"
s=p.read_text(encoding="utf-8")+'\nfrom . import vortex_overview as OVERVIEW\nOVERVIEW.install(Game)\n'
ast.parse(s);p.write_text(s,encoding="utf-8")

# V23: scale directly into the real screen when the SDL pixel formats match.
# The fallback preserves the previous blit path on other devices.
edit("game",'''            scaled=getattr(self,"_scaled_world",None)
            if scaled is None or scaled.get_size()!=(W,H):
                scaled=self._scaled_world=pygame.Surface((W,H),0,self.world)
            pygame.transform.scale(self.world,(W,H),scaled)
            real.blit(scaled,(0,0))''',
     '''            from .performance import present_world
            present_world(self,real)''')

# Smooth exploration: exact ellipse spans and bytearray scans, cached static
# minimap layer, low-tier decorative vignette, and off-screen effect culling.
shutil.copyfile(Path(__file__).with_name("vortex_fast.py"),root/"vortex_fast.py")
edit("game",'''        for y in range(max(0, ty - R), min(lv.h, ty + R + 1)):
            row = self.reveal[y]
            for x in range(max(0, tx - R * 2), min(lv.w, tx + R * 2 + 1)):
                if row[x] or lv.secret_hidden(x, y):
                    continue
                if ((x - tx) / 2.0) ** 2 + (y - ty) ** 2 > R * R:
                    continue
                row[x] = 1
                self.paint_map_cell(x, y)''',
     '''        from . import vortex_fast
        vortex_fast.reveal(self,R,tx,ty)''')
edit("game",'''        if self.punch > 0.002:
            z = 1.0 + self.punch''',
     '''        from . import vortex_fast
        vignette_done=vortex_fast.vignette(self,SPR.load("vignette.png"),real)
        if self.punch > 0.002:
            z = 1.0 + self.punch''')
edit("game",'        real.blit(SPR.load("vignette.png"), (0, 0))',
     '        if not vignette_done:real.blit(SPR.load("vignette.png"), (0, 0))')
edit("game",'''        for im in self.impacts:
            if len(im)>5 and im[5]=="giant_fire":''',
     '''        from . import vortex_fast
        for im in self.impacts:
            if not vortex_fast.visible_impact(im,cam,VW,VH):continue
            if len(im)>5 and im[5]=="giant_fire":''')
# Cache the minimap background alone (full map retains native path). Exact
# visible markers and lift state continue to be handled by native code.
edit("cartography",'''    for x in range(px+12,px+pw,24):pygame.draw.line(s,(22,29,40),(x,py+2),(x,py+ph-2))
    for y in range(py+12,py+ph,24):pygame.draw.line(s,(22,29,40),(px+2,y),(px+pw-2,y))
    s.blit(img,(ox,oy))''',
     '''    if mini:
        from . import vortex_fast
        s.blit(vortex_fast.minimap_backdrop(g,atlas,slot,key,rect,w,h,img),(px,py))
    else:
        for x in range(px+12,px+pw,24):pygame.draw.line(s,(22,29,40),(x,py+2),(x,py+ph-2))
        for y in range(py+12,py+ph,24):pygame.draw.line(s,(22,29,40),(px+2,y),(px+pw-2,y))
        s.blit(img,(ox,oy))''')
# Frame diagnostics: measure actual simulation and draw separately. Retain
# native step/flip exactly once, including all input handling.
p=root/"game.py"
s=p.read_text(encoding="utf-8")
a="        self.real_t += dt\n        self.update(dt)"
assert s.count(a)==1
s=s.replace(a,"        from time import perf_counter\n        _tick_start=perf_counter()\n"+a+"\n        _tick_update=perf_counter()")
a="        self.draw()\n        if getattr(self,\"_show_perf\",False):"
assert s.count(a)==1
s=s.replace(a,"        _tick_draw=perf_counter()\n"+a)
a="        pygame.display.flip()\n\n    def update(self, dt):"
assert s.count(a)==1
s=s.replace(a,"        pygame.display.flip()\n        self._vortex_stage_ms=((_tick_update-_tick_start)*1000,(perf_counter()-_tick_draw)*1000)\n\n    def update(self, dt):")
ast.parse(s);p.write_text(s,encoding="utf-8")

# Separate native update and present, preserving the old step(dt) contract.
p=root/"game.py"
s=p.read_text(encoding="utf-8")
a=ast.parse(s)
cl=next(n for n in a.body if isinstance(n,ast.ClassDef) and n.name=="Game")
fn=next(n for n in cl.body if isinstance(n,ast.FunctionDef) and n.name=="step")
lines=s.splitlines(keepends=True)
part="".join(lines[fn.lineno-1:fn.end_lineno])
anchor="        _tick_draw=perf_counter()\n"
assert part.count(anchor)==1
first,last=part.split(anchor,1)
first=first.replace("    def step(self, dt):","    def advance_frame(self, dt):",1)
first=first.replace("        self.inp.clear()","        self._vortex_render_dt=dt\n        self.inp.clear()",1)
first+="        self._vortex_update_ms=(_tick_update-_tick_start)*1000\n        return True\n"
last=last.replace("((_tick_update-_tick_start)*1000,(perf_counter()-_tick_draw)*1000)","(getattr(self,'_vortex_update_ms',0.),(perf_counter()-_tick_draw)*1000)")
new=first+"\n    def present_frame(self):\n        from time import perf_counter\n"+anchor+last.rstrip()+"\n\n    def step(self,dt):\n        if self.advance_frame(dt):self.present_frame()\n"
s="".join(lines[:fn.lineno-1])+new+"".join(lines[fn.end_lineno:])
ast.parse(s);p.write_text(s,encoding="utf-8")
# Time-normalize two cosmetic status particles without changing status damage.
# The enemy and boss both have _stun_guard; the unique particle branch
# identifies the enemy update, never patches the boss method accidentally.
edit("entities","        if self.slow > 0:\n            self.slow -= dt\n            dt *= 0.45\n            if random.random() < 0.15:",
     "        _cosmetic_dt=dt\n        if self.slow > 0:\n            self.slow -= dt\n            dt *= 0.45\n            if random.random() < 1-.85**(_cosmetic_dt*60):")
edit("entities","            if random.random() < 0.1:\n                g.burst(self.cx, self.cy, (120, 230, 90)",
     "            if random.random() < 1-.9**(_cosmetic_dt*60):\n                g.burst(self.cx, self.cy, (120, 230, 90)")

# Combat anti-stutter: impact feedback must not pause global simulation.
# Keep the existing manually set short-pause input path for special legacy
# states and regression tests, but no ordinary impact can request it.
shutil.copyfile(Path(__file__).with_name("vortex_combat_smooth.py"),root/"vortex_combat_smooth.py")
edit("game",'''    def add_hitstop(self, t):
        self.hitstop = max(self.hitstop, t)''',
     '''    def add_hitstop(self, t):
        # Fluid combat: keep local recoil, hit flash, particles and shake.
        # Do not stop input, enemy movement or world clocks on a hit.
        self.hitstop = 0.0''')
edit("game","        self.slowmo = 1.6","        self.slowmo = 0.0")
edit("game",'''        self._pursuit_budget=3
        from . import vortex_neighbors as VN''',
     '''        # At most one expensive navigation search per frame. Other
        # enemies retain their native movement and retry on the next step.
        self._pursuit_budget=1
        from . import vortex_neighbors as VN''')
edit("game",'''            z = 1.0 + self.punch
            big = pygame.transform.scale(self.world, (int(W * z), int(H * z)))
            real.blit(big, (-(big.get_width() - W) // 2, -(big.get_height() - H) // 2))''',
     '''            from . import vortex_combat_smooth
            vortex_combat_smooth.impact_zoom(self,real,W,H)''')
# The original pixel/exceptional atlas frames are read-only sources for
# scale/flip/colour/fade operations. Keep subsurface views instead of copying
# every cell when an attack clip is first observed. Other sheets retain their
# old copy semantics (weapons, props, etc.).
edit("sprites",'''        _strips[key] = [img.subsurface((i * frame_w, 0, frame_w, img.get_height())).copy() for i in range(n)]''',
     '''        cells=[img.subsurface((i * frame_w, 0, frame_w, img.get_height())) for i in range(n)]
        _strips[key]=cells if name.startswith(("pixel/","exceptional/")) else [c.copy() for c in cells]''')

# Visibility regression: temporary invulnerability must never hide the body.
# Keep the original damage feedback toggle and the actual invulnerability
# timer; render a small ground indicator in place of the old blink-out.
edit("entities",'''        blink = self.invuln > 0 and self.roll_t <= 0 and self.hurt_anim_t <= 0 and getattr(g,"opts",{}).get("flashes",True) and int(self.anim * 20) % 2 == 0''',
     '''        flash = self.invuln > 0 and self.roll_t <= 0 and self.hurt_anim_t <= 0 and getattr(g,"opts",{}).get("flashes",True) and int(self.anim * 20) % 2 == 0
        blink = False
        if flash:
            xx=round(self.cx-cam[0])
            yy=round(bottom-cam[1])
            pygame.draw.ellipse(s,(220,192,124),(xx-19,yy-3,38,7),1)''')
# The generic player renderer must also recover from an empty pose.
# Nearest valid cell retains the original geometry and hand-anchor index.
edit("pixel_enemies",'''    role,idx=player_pose(p,INDEX['player'],dead_t)
    fr,ax,ay,k=frame('player',role,idx,p.facing,p.SPRITE_H)''',
     '''    role,idx=player_pose(p,INDEX['player'],dead_t)
    from .player_attack_art import visible_pose
    cells=SPR.strip(f'pixel/player_{role}.png',128)
    idx=max(0,min(len(cells)-1,idx))
    if not visible_pose(cells[idx]):
        valid=[j for j,cell in enumerate(cells) if visible_pose(cell)]
        if valid:idx=min(valid,key=lambda j:abs(j-idx))
        else:
            role='idle';idx=0
    fr,ax,ay,k=frame('player',role,idx,p.facing,p.SPRITE_H)''')
