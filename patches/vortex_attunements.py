"""Expedition-only disciplines, claimed through the optional gallery altar.
No permanent upgrades or new save format. Attack adjustments affect copied
weapon dictionaries only and respect the existing balance floors.
"""
from functools import wraps
from .settings import TILE

KEY="vortex_attunements_v1"
KIND="vortex_attunement"
NAMES={"valor":"Vigor","arcana":"Ressonància","ritme":"Cadència",
       "guarda":"Bastió","flux":"Flux"}
DETAILS={"valor":"+6% de dany cos a cos per rang",
         "arcana":"+6% de dany a distància i màgia per rang",
         "ritme":"−4% de recuperació per rang",
         "guarda":"4 punts de guarda per rang amb el combo final (6 s de recàrrega)",
         "flux":"−6% de recàrrega de les habilitats per rang"}
COLORS={"valor":(225,150,106),"arcana":(142,195,231),"ritme":(169,207,144),
        "guarda":(232,191,113),"flux":(196,156,232)}
PAIRS=(("valor","ritme"),("valor","arcana"),("arcana","ritme"),("ritme","valor"),
       ("arcana","valor"),("ritme","arcana"),("valor","ritme"),("arcana","ritme"))
CAP=3
OFFER_KEY="vortex_attunement_offers_v1"
CODEX_KEY="vortex_attunement_codex_v1"
UNLOCKS={"guarda":2,"flux":4}

def choices(g):
    data=g.expedition_state.get(KEY,{})
    return data if isinstance(data,dict) else {}

def ranks(g):
    counts=dict.fromkeys(NAMES,0)
    for k,v in choices(g).items():
        if isinstance(k,str) and isinstance(v,str) and v in NAMES:counts[v]=min(CAP,counts[v]+1)
    return counts

def key(g):return "%s:%s"%(g.seed,g.level_no)

def codex(g):
    """Use the existing extensible permanent save namespace."""
    root=g.meta.setdefault("longquest",{})
    data=root.setdefault(CODEX_KEY,{})
    if not isinstance(data,dict):
        data={};root[CODEX_KEY]=data
    levels=data.get("levels",[])
    if not isinstance(levels,list):levels=[]
    data["levels"]=sorted({n for n in levels if type(n) is int and 0<=n<len(PAIRS)})
    data["completion_reward"]=data.get("completion_reward") is True
    return data

def unlocked(g,discipline):
    return discipline not in UNLOCKS or len(codex(g)["levels"])>=UNLOCKS[discipline]

def remember(g):
    """Permanent knowledge from different biomes, never farmed by revisiting."""
    data=codex(g);n=g.level_no
    if n in data["levels"]:return ()
    before=len(data["levels"])
    data["levels"].append(n);data["levels"].sort()
    after=before+1
    earned=[NAMES[k] for k,threshold in UNLOCKS.items() if before<threshold<=after]
    if after==len(PAIRS) and not data["completion_reward"]:
        data["completion_reward"]=True
        g.meta["fragments"]=g.meta.get("fragments",0)+1
        earned.append("+1 fragment")
    g.save_meta()
    return tuple(earned)

def offer(g,freeze=False):
    """Freeze a pair per seed and biome before opening the altar.
    Unlocking a discipline later cannot reroll an already generated altar.
    """
    base=PAIRS[g.level_no]
    store=g.expedition_state.get(OFFER_KEY,{})
    if not isinstance(store,dict):store={}
    pair=store.get(key(g))
    if (isinstance(pair,(list,tuple)) and len(pair)==2 and
            all(isinstance(k,str) and k in NAMES for k in pair) and pair[0]!=pair[1]):
        return tuple(pair)
    new=[k for k in UNLOCKS if unlocked(g,k)]
    if new:base=(base[0],new[(int(g.seed)+g.level_no)%len(new)])
    if freeze:
        store=dict(store);store[key(g)]=list(base);g.expedition_state[OFFER_KEY]=store
    return base

def gallery_object(g):
    info=getattr(g.room,"vortex_gallery",None)
    if not info or g.in_hub or g.in_sanct:return None
    return dict(key=KIND+":"+key(g),kind=KIND,name="Altar de ressonància",prop="grave",effect="event",
                x=info["center"]*TILE+TILE/2,y=info["floor"]*TILE)

def claimed(g,o):return key(g) in choices(g)

def claim(g,o,i):
    from . import expedition_features as EF
    if i==2:g.mode="play";return False
    if i not in (0,1) or g.player.dead or g.in_hub or g.in_sanct:return False
    if o!=gallery_object(g) or not EF.close(g,o) or not g.room.line_clear(g.player.cx,g.player.cy,o["x"],o["y"]-24):return False
    if g.amb_active is not None or g.room.active_doors or EF.nearby_enemies(g,o):return False
    if claimed(g,o):g.mode="play";return False
    choice=offer(g,True)[i]
    state=dict(choices(g));count=ranks(g)[choice]
    state[key(g)]=choice;g.expedition_state[KEY]=state
    EF.status(g,o)["done"]=True
    if count>=CAP:
        g.player.cells+=25
        g.show_msg("Rang màxim · +25 cel·les",3)
    else:g.show_msg(NAMES[choice]+" · rang "+str(count+1),4)
    earned=remember(g)
    if earned:g.show_msg("Llegat de ressonància · "+" / ".join(earned),6)
    g.mode="play";g.sfx.play("pickup");g.save()
    return True

def apply_attack(a,p,g):
    if g.in_hub or g.in_sanct:return
    r=ranks(g)
    if not any(r.values()):return
    w=a["w"];kind=w["kind"]
    dmg=1+.06*r["valor" if kind=="melee" else "arcana"]
    # Complementary disciplines reward mixed equipment and full combos.
    if r["valor"] and r["ritme"] and kind=="melee" and a.get("last"):dmg+=.05
    from .weapons import WEAPONS
    if r["valor"] and r["arcana"] and len({WEAPONS[wid]["kind"]=="melee" for wid in p.weapons})==2:dmg+=.03
    w["dmg"]*=dmg
    reduction=.04*r["ritme"]+(.04 if r["ritme"] and r["arcana"] and kind!="melee" else 0)
    if reduction:
        from .combat_polish import FLOORS,FAMILIES
        wid=a["id"];floor=WEAPONS[wid]["recovery"]*FLOORS[FAMILIES[wid]]
        w["recovery"]=min(w["recovery"],max(floor,w["recovery"]*(1-reduction)))

def after_melee(g,a,hits):
    if not hits or not a.get("last") or g.in_hub or g.in_sanct:return
    r=ranks(g)
    if not r["guarda"]:return
    from . import weapon_mastery as WM
    if WM.once(a,"vortex_guard"):
        # Shares the native mastery guard cooldown: no stacking infinite shields.
        WM.guard(g,"vortex",4*r["guarda"]+(2 if r["flux"] else 0))

def after_skill(p,i,g):
    if g.in_hub or g.in_sanct:return
    r=ranks(g)
    if r["flux"] and 0<=i<len(p.scd):
        p.scd[i]*=1-(.06*r["flux"]+(.03 if r["ritme"] else 0))

def draw(g):
    from .bestiary import Native
    r=Native(g.screen);counts=ranks(g)
    r.rect((0,0,960,540),(16,22,31))
    r.text("RESSONÀNCIES DE L’EXPEDICIÓ",480,27,26,(225,203,151),align="center")
    r.text("Tria una disciplina. Només dura aquesta expedició.",480,66,21,(189,200,209),align="center")
    for j,k in enumerate(NAMES):
        x=24+j*184;active=unlocked(g,k)
        c=COLORS[k] if active else (89,96,109)
        r.rect((x,104,176,66),(28,36,45),c)
        r.text(NAMES[k]+" · "+str(counts[k])+"/3",x+88,116,20,c,align="center")
        detail="Rang actual" if active else str(len(codex(g)["levels"]))+"/"+str(UNLOCKS[k])+" biomes"
        r.text(detail,x+88,143,15,(180,192,201),align="center")
    for i,k in enumerate(offer(g)+("leave",)):
        y=188+i*80;c=COLORS.get(k,(151,166,183))
        r.rect((80,y,800,72),(54,53,43) if g.event_choice==i else (25,32,43),c)
        title=NAMES.get(k,"Marxar")
        desc="Pots tornar més endavant." if i==2 else ("Rang màxim · +25 cel·les" if counts[k]>=CAP else DETAILS[k])
        r.text(title,480,y+5,23,c,align="center")
        r.text(desc,480,y+36,17,(215,221,227),align="center")
    synergies=[]
    if counts["valor"] and counts["ritme"]:synergies.append("Combo final +5%")
    if counts["arcana"] and counts["ritme"]:synergies.append("Recuperació a distància −4%")
    if counts["valor"] and counts["arcana"]:synergies.append("Equip mixt +3%")
    if counts["guarda"] and counts["flux"]:synergies.append("Guarda +2")
    if counts["flux"] and counts["ritme"]:synergies.append("Habilitats −3%")
    from . import interface_theme as UI
    from .bestiary import font
    label=" · ".join(synergies) if synergies else "Combina disciplines per activar sinergies."
    for j,row in enumerate(UI.wrapped(label,font(15),860,2)):
        r.text(row,480,429+j*17,15,(170,191,203),align="center")
    data=codex(g);n=len(data["levels"])
    next_unlock=next((NAMES[k]+" a "+str(v)+" biomes" for k,v in UNLOCKS.items() if n<v),"Llegat complet" if n==8 else "Fragment als 8 biomes")
    r.text("Llegat permanent "+str(n)+"/8 · "+next_unlock,480,469,18,(225,203,151),align="center")
    r.text("↑ ↓ Seleccionar · Enter Confirmar · Esc Tornar",480,503,18,(180,192,201),align="center")

def install():
    from . import expedition_features as EF
    if getattr(EF,"_vortex_attunements_installed",False):return
    EF._vortex_attunements_installed=True
    old_candidates=EF.candidates
    def candidates(room):
        # The old event allocator must see the exact old geometry/spawns.
        # Scoped synchronous swap preserves RNG order and historical positions.
        changes=getattr(room,"_vortex_base_changes",None)
        if not changes:return old_candidates(room)
        current={xy:room.grid[xy[1]][xy[0]] for xy in changes}
        spawns=room.spawns
        try:
            for (x,y),ch in changes.items():room.grid[y][x]=ch
            room.spawns=spawns[:room._vortex_base_spawn_count]
            return old_candidates(room)
        finally:
            room.spawns=spawns
            for (x,y),ch in current.items():room.grid[y][x]=ch
    EF.candidates=candidates
    old_prepare=EF.prepare;old_draw=EF.draw;old_activate=EF.activate
    old_resolve=EF.event_resolve;old_event_draw=EF.event_draw
    def prepare(g):
        old_prepare(g)
        o=gallery_object(g)
        if o:
            offer(g,True)
            g.expedition_objects.append(o)
            if claimed(g,o):EF.status(g,o)["done"]=True
    def world(g,cam):
        objects=g.expedition_objects
        try:
            g.expedition_objects=[o for o in objects if o["kind"]!=KIND]
            old_draw(g,cam)
        finally:g.expedition_objects=objects
    def activate(g,o):
        if o.get("kind")!=KIND:return old_activate(g,o)
        if o!=gallery_object(g) or claimed(g,o) or not EF.close(g,o) or g.player.dead:return
        if not g.room.line_clear(g.player.cx,g.player.cy,o["x"],o["y"]-24) or EF.nearby_enemies(g,o) or g.amb_active is not None or g.room.active_doors:return
        g.event_selected=o;g.event_choice=0;g.event_notice="";g.mode="expedition_event"
    def resolve(g,i):
        if g.event_selected.get("kind")==KIND:return claim(g,g.event_selected,i)
        return old_resolve(g,i)
    def event(g):
        if g.event_selected.get("kind")==KIND:return draw(g)
        return old_event_draw(g)
    EF.prepare=prepare;EF.draw=world;EF.activate=activate
    EF.event_resolve=resolve;EF.event_draw=event
