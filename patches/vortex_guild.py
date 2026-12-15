"""V18/V19: permanent guild projects and run-specific class specializations.
Native classes, skill kits, residents, dialogue and geometry remain authoritative.
"""
from functools import lru_cache
import random
import pygame
from .classes import CLASSES,CLASS_BY_ID
from . import vortex_encounters as VE, vortex_routes as VR, vortex_gear as GEAR
from . import weapon_mastery as WM
from .bestiary import Native
from . import interface_theme as UI
KEY="vortex_guild_v2"
MODE="vortex_guild"
CLASS_PATHS={
 "espadatxi":(("Mestre del ritme","combo","Combo final: +3% de dany per grau."),
             ("Caminant veloç","switch","Alternar armes: retorna 0,04 s d’esquiva per grau.")),
 "tanc":(("Mur de pedra","guard","Contacte cos a cos: 2 de guarda per grau (6 s)."),
         ("Contrapès","heavy","Amb menys del 60% de vida: +3% de dany cos a cos per grau.")),
 "mag":(("Canalitzador","magic","Armes màgiques: +3% de dany per grau."),
        ("Teixidor","skill","Habilitats: −2% de recàrrega per grau.")),
 "curandero":(("Herbolari","healer","En connectar combo final amb vida baixa: recupera 1 de vida per grau (8 s)."),
              ("Custodi","guard","Contacte cos a cos: 2 de guarda per grau (6 s).")),
 "alquimista":(("Catalitzador","skill","Habilitats: −2% de recàrrega per grau."),
                ("Experimentador","switch","Alternar armes: retorna 0,04 s d’esquiva per grau.")),
 "arquer":(("Explorador","ranged","Armes a distància: +3% de dany per grau."),
            ("Fletxa errant","air","En l’aire: +3% de dany a distància per grau.")),
 "assassi":(("Ombra mòbil","dodge","Després d’esquivar: −3% de preparació per grau."),
              ("Dansa de fulles","switch","Alternar armes: retorna 0,04 s d’esquiva per grau.")),
}
PROJECTS={
 "garden":("Hivernacle de Luma","garden",1,"ves","Llavors del Jardí adormit.","+1 capacitat de flascó en expedicions noves."),
 "archive":("Arxiu dels caminants","archive",2,"sira","Llibre de la Biblioteca tancada.","Revela un sector inicial del mapa."),
 "forge":("Taller de Tarek","forge",1,"tarek","Eines del Taller itinerant.","Primera arma millorada en expedicions noves."),
}
GOLD=(224,191,127);PAPER=(225,229,234);MUTED=(156,174,189)
def meta(g):
    root=g.meta.setdefault("longquest",{})
    s=root.get(KEY)
    if not isinstance(s,dict):s={};root[KEY]=s
    if not isinstance(s.get("paths"),dict):s["paths"]={}
    if not isinstance(s.get("projects"),list):s["projects"]=[]
    return s
def choice(g,cid):
    val=meta(g)["paths"].get(cid,0)
    return val if type(val) is int and val in (0,1) else 0
def project_ready(g,k):
    return k in VE.permanent(g.meta)["aid"] and g.meta.get("restoration",0)>=PROJECTS[k][2]
def built(g,k):return k in meta(g)["projects"]
def restore(g,k):
    if not g.in_hub or k not in PROJECTS or built(g,k) or not project_ready(g,k) or g.meta.get("fragments",0)<2:return False
    g.meta["fragments"]-=2;meta(g)["projects"].append(k)
    # Preserve the existing departure condition and personal story. A restored
    # profession offers a second path to settling an already-known traveler.
    settle(g)
    g.save_meta();g.load_hub();g.sfx.play("vortex_project");g.mode=MODE;return True
def settle(g):
    if not g.in_hub:return
    book=g.meta.setdefault("npc_memory",{})
    for k,(_,_,_,resident,_,_) in PROJECTS.items():
        r=book.get(resident,{})
        if built(g,k) and not r.get("departed") and r.get("trust",0)>=4 and r.get("story_stage",0)>=1:
            r["settled"]=True
def begin(g,cid):
    g.expedition_state[KEY]={"class":cid,"path":choice(g,cid),"projects":[k for k in PROJECTS if built(g,k)]}
    if "garden" in g.expedition_state[KEY]["projects"]:
        g.player.max_flasks+=1;g.player.flasks+=1
    if "forge" in g.expedition_state[KEY]["projects"]:
        p=g.player;wid=p.weapons[0];rng=random.Random(int(g.seed)*65537+83)
        compatible=[k for k in GEAR.AFFIXES if GEAR.compatible(wid,k)]
        GEAR.state(g)["slots"]=[{"id":wid,"q":1,"mods":[rng.choice(compatible)]},GEAR.common(p.weapons[1])]
def after_entry(g):
    s=g.expedition_state.get(KEY,{})
    if not isinstance(s,dict) or s.get("archive_used") or "archive" not in s.get("projects",[]) or g.level_no!=0:return
    if getattr(g,"_restoring",False):return
    s["archive_used"]=True
    from . import expedition_features as EF
    EF.reveal(g,g.player.cx,g.player.cy,13)
    g.save()
def inheritance(g):
    s=g.expedition_state.get(KEY,{})
    if not isinstance(s,dict):return {}
    return dict(s,completed=max(0,len(VR.history(g))-1)+s.get("completed",0))
def rank(g):
    s=g.expedition_state.get(KEY,{})
    if not isinstance(s,dict) or s.get("class")!=getattr(g.player,"class_id",None):return 0
    completed=s.get("completed",0)
    if type(completed) is not int:completed=0
    return min(3,1+(max(0,completed)+max(0,len(VR.history(g))-1))//2)
def profile(g):
    s=g.expedition_state.get(KEY,{})
    if not isinstance(s,dict):return None
    cid=s.get("class");path=s.get("path")
    if cid not in CLASS_PATHS or type(path) is not int or path not in (0,1):return None
    return CLASS_PATHS[cid][path]
def enabled(g):
    return not g.in_hub and not g.in_sanct and getattr(g,"_n4_snapshot",None) is None
def prepare(g,p,a):
    if not enabled(g):return
    spec=profile(g);n=rank(g)
    if not spec or not n:return
    _,effect,_=spec;w=a["w"];melee=w["kind"]=="melee"
    old=getattr(p,"_guild_slot",None);p._guild_slot=a["slot"]
    a["_guild_effect"]=(effect,n,old is not None and old!=a["slot"])
    if effect=="combo" and melee and a.get("last") or effect=="heavy" and melee and p.hp<p.max_hp*.60 or effect=="magic" and w["kind"]=="magic" or effect=="ranged" and w["kind"]=="ranged" or effect=="air" and w["kind"]=="ranged" and not p.on_ground:
        w["dmg"]*=1+.03*n
    if effect=="dodge" and p.roll_cd>0 and p.roll_t<=0:
        w["startup"]=max(w["startup"]*(1-.03*n),.72*GEAR.WEAPONS[a["id"]]["startup"])
    if effect=="switch" and not melee:w["_guild_shot"]=(n,a["_guild_effect"][2])
def contact(g,a,hits):
    if not hits or not enabled(g):return
    data=a.get("_guild_effect")
    if not data:return
    effect,n,switched=data;p=g.player
    if effect=="guard" and WM.once(a,"guild_guard"):WM.guard(g,"guild",2*n)
    elif effect=="switch" and switched and WM.once(a,"guild_switch"):p.roll_cd=max(0.,p.roll_cd-.04*n)
    elif effect=="healer" and a.get("last") and p.hp<p.max_hp*.5 and g.real_t>=getattr(p,"_guild_heal_until",0.) and WM.once(a,"guild_heal"):
        p.hp=min(p.max_hp,p.hp+n);p._guild_heal_until=g.real_t+8.
def skill(p,i,g):
    if not enabled(g):return
    spec=profile(g);n=rank(g)
    if spec and spec[1]=="skill" and n and 0<=i<len(p.scd):p.scd[i]*=1-.02*n
def shots(primary,w):
    data=w.get("_guild_shot")
    if not data:return
    shared=set()
    for shot in primary:shot._guild_shot=(*data,shared)
def shot_contact(g,shot,e):
    if not enabled(g) or shot.hostile:return
    data=getattr(shot,"_guild_shot",None)
    if data:
        n,switched,used=data
        if switched and not used:
            used.add(1);g.player.roll_cd=max(0.,g.player.roll_cd-.04*n)
@lru_cache(maxsize=24)
def restored_panel(base,kind):
    # Small integrated workshop fittings on a copy of the original bay art.
    # No extra world surface allocations per frame, no collision changes.
    s=base.copy();p=pygame.draw
    if kind=="garden":
        for x,h in ((37,17),(58,23),(79,13)):
            p.rect(s,(64,44,37),(x-7,211,15,12));p.rect(s,(152,103,63),(x-6,212,13,9))
            p.line(s,(85,134,83),(x,212),(x,212-h),2)
            p.ellipse(s,(113,173,105),(x-8,207-h,10,7));p.ellipse(s,(151,200,119),(x,203-h,9,7))
    elif kind=="archive":
        p.rect(s,(43,32,31),(23,166,55,58));p.rect(s,(121,84,53),(26,169,49,53),3)
        for y in (189,213):
            for i,c in enumerate(((156,110,73),(111,148,159),(187,162,100),(123,98,148))):p.rect(s,c,(30+i*10,y-15,7,15))
            p.line(s,(168,126,77),(26,y),(75,y),3)
    else:
        p.rect(s,(71,48,35),(22,203,62,8));p.rect(s,(132,96,59),(26,211,6,13));p.rect(s,(132,96,59),(74,211,6,13))
        for x in (34,48,62):
            p.line(s,(170,151,115),(x,202),(x+8,185),3);p.rect(s,(126,140,147),(x+3,182,12,5))
    return s
def open_menu(g):
    if not g.in_hub:return False
    g._guild_tab=0;g._guild_row=0;g._guild_notice="";g.mode=MODE;return True
def update(g):
    i=g.inp
    if i.pressed("m_back") or i.pressed("pause"):g.mode="pause";g.menu_sel=0;return
    if i.pressed("m_left") or i.pressed("m_right"):g._guild_tab=1-g._guild_tab;g._guild_row=0
    n=len(CLASSES) if g._guild_tab==0 else len(PROJECTS)
    if i.pressed("m_up"):g._guild_row=(g._guild_row-1)%n
    if i.pressed("m_down"):g._guild_row=(g._guild_row+1)%n
    if i.pressed("attack"):
        x,y=pygame.mouse.get_pos()
        if 62<=y<100:
            g._guild_tab=int(x>=480);g._guild_row=0;return
        if g._guild_tab==0 and 112<=y<112+7*51:
            g._guild_row=(y-112)//51
            if x>=290:
                cid=CLASSES[g._guild_row]["id"];meta(g)["paths"][cid]=int(x>=620);g.save_meta()
                g._guild_notice="Especialització seleccionada per a la pròxima expedició."
            return
        if g._guild_tab==1 and 125<=y<125+3*108:
            g._guild_row=(y-125)//108;return
    if i.pressed("m_ok"):
        if g._guild_tab==0:
            cid=CLASSES[g._guild_row]["id"];meta(g)["paths"][cid]=1-choice(g,cid);g.save_meta()
            g._guild_notice="Especialització seleccionada."
        else:
            k=list(PROJECTS)[g._guild_row];g._guild_notice="Projecte restaurat." if restore(g,k) else "Cal complir els requisits i tenir 2 fragments."
def draw(g):
    r=Native(g.screen);r.rect((0,0,960,540),(16,22,31))
    r.text("CASA DELS GREMIS",28,16,30,GOLD)
    for i,title in enumerate(("ESPECIALITZACIONS","PROJECTES DEL SANTUARI")):
        box=(28+i*456,62,448,38);r.rect(box,(52,47,37) if g._guild_tab==i else (25,33,45),GOLD)
        r.text(title,252+i*456,71,20,GOLD,align="center")
    if g._guild_tab==0:
        for i,c in enumerate(CLASSES):
            y=112+i*51;cid=c["id"];r.rect((28,y,904,47),(43,40,36) if i==g._guild_row else (24,33,44),(79,83,91))
            r.text(c["name"],42,y+13,21,c["color"])
            for j,(title,effect,desc) in enumerate(CLASS_PATHS[cid]):
                x=290+j*330;selected=choice(g,cid)==j
                r.rect((x,y+3,306,41),(57,51,39) if selected else (29,37,48),GOLD if selected else (79,83,91))
                UI.text(r,title,x+8,y+5,18,GOLD if selected else PAPER,290)
                UI.text(r,desc,x+8,y+24,13,MUTED,290)
        r.text("Graus 1 / 2 / 3: inici, dos i quatre refugis superats.",480,476,17,MUTED,align="center")
    else:
        r.text(str(g.meta.get("fragments",0))+" fragments disponibles",932,20,19,PAPER,align="right")
        for i,(k,(title,bay,stage,npc,req,bonus)) in enumerate(PROJECTS.items()):
            y=125+i*108;r.rect((28,y,904,96),(43,40,36) if i==g._guild_row else (24,33,44),GOLD if i==g._guild_row else (79,83,91))
            UI.text(r,title,43,y+8,24,GOLD,650)
            UI.text(r,req+" · Restauració "+str(stage),43,y+42,17,MUTED,700)
            UI.text(r,bonus,43,y+65,18,PAPER,700)
            r.text("RESTAURAT" if built(g,k) else "2 FRAGMENTS" if project_ready(g,k) else "BLOQUEJAT",916,y+14,18,GOLD,align="right")
    UI.text(r,g._guild_notice or "← → Pestanya · ↑ ↓ Selecció · Enter Confirmar · Esc Tornar",480,509,18,GOLD,916,"center")
def install(Game):
    from . import sanctuary_life_upgrade as LIFE, fracture as FR
    old_panel=LIFE.room_panel
    def panel(g,kind,stage):
        base=old_panel(g,kind,stage)
        if g.in_hub and kind in PROJECTS and built(g,kind):return restored_panel(base,kind)
        return base
    LIFE.room_panel=panel
    old_prepare=FR.prepare
    def prep(g):
        if g.in_hub:settle(g)
        return old_prepare(g)
    FR.prepare=prep
    old_level=Game.load_level
    def level(g,*a,**kw):
        result=old_level(g,*a,**kw);after_entry(g);return result
    Game.load_level=level
    op,oc=WM.projectiles,WM.shot_contact
    def projectile(primary,w):
        op(primary,w);shots(primary,w)
    def hit(g,shot,e):
        oc(g,shot,e);shot_contact(g,shot,e)
    WM.projectiles=projectile;WM.shot_contact=hit
    old_items,old_do=Game.menu_items,Game.do_menu
    def items(g):
        rows=old_items(g)
        if g.mode=="pause" and getattr(g,"in_hub",False) and not getattr(g,"_pause_archive",False):
            return rows[:2]+[("Casa dels gremis","vortex_guild")]+rows[2:]
        return rows
    def action(g,act):
        if act=="vortex_guild":return open_menu(g)
        return old_do(g,act)
    Game.menu_items=items;Game.do_menu=action
    old_update,old_draw=Game.update,Game.draw
    def tick(g,dt):
        if g.mode==MODE:return update(g)
        return old_update(g,dt)
    def render(g):
        if g.mode==MODE:
            pygame.mouse.set_visible(True);return draw(g)
        return old_draw(g)
    Game.update=tick;Game.draw=render
