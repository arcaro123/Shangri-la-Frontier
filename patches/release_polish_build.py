"""Final polish patches on the original engine; preserve existing saves."""
from pathlib import Path
import ast,sys,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("release_polish.py"),root/"release_polish.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def method(s,cls,name,fn):
    a=ast.parse(s);scope=a.body if cls is None else next(n.body for n in a.body if isinstance(n,ast.ClassDef) and n.name==cls)
    n=next(n for n in scope if isinstance(n,ast.FunctionDef) and n.name==name)
    lines=s.splitlines(keepends=True)
    return "".join(lines[:n.lineno-1])+fn("".join(lines[n.lineno-1:n.end_lineno])).rstrip()+"\n"+"".join(lines[n.end_lineno:])
def game(s):
    s=rep(s,"from .settings import W, H, FPS, TILE, TITLE, KEYS","from .settings import W, H, FPS, TILE, TITLE, KEYS\nfrom . import release_polish as RP")
    s=rep(s,"        self.opts = self.load_settings()","        self.opts = self.load_settings()\n        RP.install_keys(self.opts)")
    s=method(s,"Game","load_settings",lambda m:rep(m,"        opts = dict(self.DEFAULT_OPTS)",'        opts = dict(self.DEFAULT_OPTS,language="ca",quality="auto",keybinds={},fps_limit="auto")'))
    s=method(s,"Game","load_settings",lambda m:rep(m,"        return opts",'''        if opts["language"] not in RP.LANGS:opts["language"]="ca"
        if opts["quality"] not in ("auto","high","low"):opts["quality"]="auto"
        if opts["fps_limit"] not in ("auto","60"):opts["fps_limit"]="auto"
        return opts'''))
    s=method(s,"Game","step",lambda m:rep(m,"        for ev in pygame.event.get():","        for ev in pygame.event.get():\n            if RP.advanced_event(self,ev):continue"))
    s=method(s,"Game","update",lambda m:rep(m,"        inp = self.inp","        if self.mode==\"advanced_settings\":return\n        inp = self.inp"))
    s=method(s,"Game","draw_text",lambda m:m.replace("\n        ","\n        s=RP.translate(s,getattr(self,\"opts\",{}).get(\"language\",\"ca\"))\n        ",1))
    s=method(s,"Game","draw",lambda m:rep(m,"        real = self.screen","        if self.mode==\"advanced_settings\":\n            RP.draw_advanced(self);return\n        real = self.screen"))
    def draw(m):
        a=m.index('        elif self.mode == "dead":')
        b=m.index('        elif self.mode == "pause":',a)
        return m[:a]+'        elif self.mode == "dead":\n            RP.death(self)\n'+m[b:]
    s=method(s,"Game","draw",draw)
    s=method(s,"Game","draw_win",lambda m:'''    def draw_win(self):
        title,lines=chronicle.epilogue(self.meta)
        RP.epilogue(self,title,lines)''')
    s=method(s,"Game","draw_menu",lambda m:rep(m,'            s.blit(SPR.fit(SPR.load(relief), r[2], r[3]), r[:2])','            RP.menu_panel(s,r,sel,enabled)'))
    s=method(s,"Game","draw_options_panel",lambda m:m+'        self.draw_text("F2 · Controls i qualitat",self.f_small,RP.GOLD,W//2,H-23,center=True)\n')
    s=method(s,"Game","draw_title",lambda m:m+'        self.draw_text("F2 · Controls i qualitat",self.f_small,RP.GOLD,14,H-26)\n')
    # Keep one short pause menu and group the existing secondary actions.
    s=method(s,"Game","menu_items",lambda m:rep(m,"        return MENU_ITEMS[self.mode]",'''        if self.mode=="pause":
            items=MENU_ITEMS["pause"]
            if getattr(self,"_pause_archive",False):
                return list(items[2:8])+[("Tornar","pause_archive_back")]
            return list(items[:2])+[("Diari i guia","pause_archive")]+list(items[8:])
        return MENU_ITEMS[self.mode]'''))
    def pause_action(m):
        head,body=m.split("\n",1)
        return head+"\n"+'''        if act in ("pause_archive","pause_archive_back"):
            self._pause_archive=act=="pause_archive"
            self.menu_sel=0
            return
        if self.mode=="pause":
            self._pause_archive=False
'''+body
    s=method(s,"Game","do_menu",pause_action)
    s=method(s,"Game","update_menu",lambda m:rep(m,'        if inp.pressed("m_back"):', '''        if self.mode=="pause" and getattr(self,"_pause_archive",False) and (inp.pressed("m_back") or inp.pressed("pause")):
            self._pause_archive=False
            self.menu_sel=0
            self.sfx.play("ui_back")
            return
        if inp.pressed("m_back"):'''))
    s=method(s,"Game","draw_pause_panel",lambda m:'''    def draw_pause_panel(self):
        self.overlay(225)
        self.draw_text("DIARI I GUIA" if getattr(self,"_pause_archive",False) else "PAUSA",self.f_big,RP.PAPER,W//2,72,center=True)
        self.draw_menu()''')
    s=method(s,"Game","draw",lambda m:rep(m,'        if self.mode != "dialog": self.draw_hud(cam)','        if self.mode not in ("dialog","pause"): self.draw_hud(cam)'))
    def armory(m):
        m=rep(m,'            pygame.draw.rect(s, (30, 26, 48) if sel else (18, 14, 28), (x, y, 166, 62), border_radius=8)\n            pygame.draw.rect(s, WEAPONS[wid]["color"] if (sel and un) else ((255, 255, 255) if sel else (80, 76, 108)), (x, y, 166, 62), 2, border_radius=8)',
           '            RP.menu_panel(s,(x,y,166,62),sel,un,WEAPONS[wid]["color"])')
        m=rep(m,'            self.draw_text(w["desc"], self.f_small, (230, 230, 245), 56, 446)',
        '''            self.draw_text(w["desc"], self.f_small, (230, 230, 245), 56, 446)
            cycle=w["startup"]+w["active"]+w["recovery"]
            self.draw_text("Dany %g  ·  Cicle %.2fs  ·  Abast %d"%(w["dmg"],cycle,w["reach"][0]),self.f_small,RP.GOLD,56,474)''')
        return m
    s=method(s,"Game","draw_armory",armory)
    s=method(s,"Game","draw_item_card",lambda m:rep(m,'        pygame.draw.rect(s, (22, 18, 34), (x, y, w, h), border_radius=10)\n        pygame.draw.rect(s, highlight or col, (x, y, w, h), 2, border_radius=10)','        RP.menu_panel(s,(x,y,w,h),big,True,highlight or col)'))
    return s
edit("game",game)
def npc(s):
    return rep(s,"            cycle = actor[\"clock\"] % 19","            cycle = (actor[\"clock\"]+sum(ord(c) for c in key)*.31) % 19")
edit("sanctuary",npc)
def life(s):
    s=rep(s,"    if getattr(g,'run_kills',0)>35:return 'Sembla que has recorregut moltes galeries. Si descobreixes alguna història, m’agradaria escoltar-la.'",
    """    if getattr(g,'in_hub',False):
        stage=g.meta.get('restoration',0)
        if stage>=2:
            return {'iora':'Els mapes ja tenen noms nous. Encara ens queda una ciutat per recordar.',
                    'bram':'He acabat un suport nou per al taller. Les coses petites també compten.',
                    'luma':'Les primeres plantes ja han arrelat. El refugi comença a respirar.',
                    'orun':'He deixat una pàgina buida per a la teva pròxima expedició.'}.get(key)
    if getattr(g,'run_kills',0)>35:return 'Sembla que has recorregut moltes galeries. Si descobreixes alguna història, m’agradaria escoltar-la.'""")
    return s
edit("npc_life",life)
def quests(s):
    s=rep(s,"('Eco dels guardians',1.25,4,'Tots els enemics i guardians tenen un 25% més de salut.')","('Eco dels guardians',1.15,4,'Salut +15%; recuperació dels enemics normals més ràpida.')")
    s=rep(s,"('Llegat de la Fractura',1.5,8,'Tots els enemics i guardians tenen un 50% més de salut.')","('Llegat de la Fractura',1.30,8,'Salut +30%; enemics normals més actius i recompenses de victòria.')")
    s=rep(s,"    e._trial_scaled=True; factor=TRIALS[tier][1];e.hp*=factor;e.max_hp*=factor","    e._trial_scaled=True; factor=TRIALS[tier][1];e.hp*=factor;e.max_hp*=factor\n    e._legacy_trial=tier")
    s=rep(s,"        meta['fragments']=meta.get('fragments',0)+TRIALS[tier][2]","        meta['fragments']=meta.get('fragments',0)+TRIALS[tier][2]")
    return s
edit("longquest",quests)
def entities(s):
    return method(s,"Enemy","update",lambda m:rep(m,"        self.cool = max(0.0, self.cool - dt)","        trial=getattr(self,'_legacy_trial',0)\n        self.cool = max(0.0,self.cool-dt*(1 if self.boss else 1+.12*trial))"))
edit("entities",entities)
def relics(s):
    s=rep(s,"({'memory','seed'},'Llegat viu'))","({'memory','seed'},'Llegat viu'),({'merchant','traveler'},'Pacte del camí'))")
    s=rep(s,"if has(g.meta,'traveler'):g.player.cells+=4","if has(g.meta,'traveler'):g.player.cells+=6 if pair(g.meta,'merchant','traveler') else 4")
    # Keep four rows inside the existing panel.
    s=rep(s,"        y=147+i*94;r.rect((594,y,324,82),bg,line);","        y=145+i*81;r.rect((594,y,324,72),bg,line);")
    return s
edit("relics",relics)
def events(s):
    return rep(s,"else:p.flasks+=1","else:p.flasks=min(p.max_flasks,p.flasks+1)")
edit("expedition_features",events)
print("Phase 6–9: menu and result polish, advanced controls and graphics, menu localization, NPC context, legacy trials and relic synergy.")
