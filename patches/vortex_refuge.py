"""V7/V8: expedition mutations and limited refuge merchants.

All purchases use earned cells. No real-money transactions, no repeatable
free loot. Native equipment IDs, the existing save and art are retained.
"""
import random
import pygame
from .weapons import WEAPONS
from . import vortex_routes as VR
from . import vortex_gear as GEAR
from .bestiary import Native
from . import interface_theme as UI

KEY="vortex_refuge_v2"
MODE="vortex_refuge"
CAP=3
# Name, discipline, minimum completed stages, description.
MUTATIONS={
 "duel":("Esperit del duel","Ofensiva",1,"+8% de dany al combo final cos a cos."),
 "focus":("Ment clara","Ofensiva",1,"+7% de dany a distància o màgia amb més del 80% de vida."),
 "wind":("Impuls del vent","Mobilitat",1,"El primer contacte aeri retorna 0,10 s d’esquiva."),
 "guard":("Pell de pedra","Defensa",1,"Un contacte amb vida inferior al 50% dona 5 de guarda (6 s)."),
 "flow":("Ressonància fluent","Ofensiva",2,"−5% de recàrrega en usar una habilitat."),
 "balance":("Equilibri","Mobilitat",2,"Alternar armes retorna 0,08 s d’esquiva en connectar."),
 "anchor":("Arrelament","Defensa",2,"El combo final a terra dona 6 de guarda (6 s)."),
 "echo":("Eco distant","Mobilitat",3,"El primer contacte d’un projectil llunyà retorna 0,12 s d’esquiva."),
 "concord":("Concòrdia","Ofensiva",3,"Amb Vigor i Ressonància actius, +4% de dany amb equip mixt."),
}
GROUP_COLOR={"Ofensiva":(221,151,108),"Defensa":(139,201,158),"Mobilitat":(139,184,231)}
GOLD=(224,191,127);PAPER=(225,229,234);MUTED=(156,174,189)
TABS=("MUTACIONS","MERCAT","FORJA")
def safe(g):
    return not g.in_hub and not g.in_sanct and not getattr(g,"_n4_snapshot",None)
def refuge(g):
    return bool(g.in_sanct and not g.in_hub and not getattr(g,"_n4_snapshot",None) and not g.player.dead)
def state(g):
    s=g.expedition_state.get(KEY)
    if not isinstance(s,dict):
        s={};g.expedition_state[KEY]=s
    return s
def selected(g):
    raw=state(g).get("mutations",[])
    if not isinstance(raw,list):return ()
    return tuple(dict.fromkeys(k for k in raw if isinstance(k,str) and k in MUTATIONS))[:CAP]
def inherited(g):
    return {"mutations":list(selected(g))}
def available(g,k):
    return len(VR.history(g))>=MUTATIONS[k][2] or k in selected(g)
def location(g):
    return "%s:%s"%(g.seed,g.level_no)
def local(g):
    root=state(g).setdefault("refuges",{})
    if not isinstance(root,dict):
        root={};state(g)["refuges"]=root
    row=root.get(location(g))
    if not isinstance(row,dict):
        row={};root[location(g)]=row
    return row
def mutation_cost(g):
    return 40 if local(g).get("confirmed") else 0
def confirm(g,values):
    if not refuge(g):return False,"Només al refugi."
    if not isinstance(values,(list,tuple)) or len(values)>CAP or any(not isinstance(k,str) or k not in MUTATIONS for k in values) or len(set(values))!=len(values):
        return False,"Tria fins a tres mutacions diferents."
    if any(not available(g,k) for k in values):return False,"Encara hi ha mutacions bloquejades."
    if set(values)==set(selected(g)):return True,"Cap canvi."
    cost=mutation_cost(g)
    if g.player.cells<cost:return False,"No tens prou cel·les."
    g.player.cells-=cost
    state(g)["mutations"]=list(values);local(g)["confirmed"]=True
    g.save();g.sfx.play("vortex_mutation")
    return True,"Mutacions equipades."
def prepare(g,p,a):
    # A successful attack snapshots its mutation set; no per-frame stat changes.
    if not safe(g):return
    keys=selected(g)
    previous=getattr(p,"_vortex_mutation_slot",None);p._vortex_mutation_slot=a["slot"]
    if not keys:return
    w=a["w"];a["_refuge_mutations"]=keys
    a["_refuge_air"]=not p.on_ground
    a["_refuge_switch"]=previous is not None and previous!=a["slot"]
    a["_refuge_low"]=p.hp<p.max_hp*.50
    if "duel" in keys and a.get("last") and w["kind"]=="melee":w["dmg"]*=1.08
    if "focus" in keys and w["kind"]!="melee" and p.hp>p.max_hp*.80:w["dmg"]*=1.07
    if "concord" in keys:
        from . import vortex_attunements as VA
        ranks=VA.ranks(g)
        if ranks["valor"] and ranks["arcana"] and len({WEAPONS[wid]["kind"]=="melee" for wid in p.weapons})==2:w["dmg"]*=1.04
    if w["kind"]!="melee":
        w["_refuge_shot_mutations"]=tuple(k for k in keys if k in ("echo","wind","balance"))
        w["_refuge_shot_air"]=a["_refuge_air"];w["_refuge_shot_switch"]=a["_refuge_switch"]
def contact(g,a,hits):
    if not hits or not safe(g):return
    from . import weapon_mastery as WM
    keys=a.get("_refuge_mutations",());p=g.player
    if "wind" in keys and a.get("_refuge_air") and WM.once(a,"mut_wind"):p.roll_cd=max(0.,p.roll_cd-.10)
    if "balance" in keys and a.get("_refuge_switch") and WM.once(a,"mut_balance"):p.roll_cd=max(0.,p.roll_cd-.08)
    if "guard" in keys and a.get("_refuge_low") and WM.once(a,"mut_guard"):WM.guard(g,"mut_guard",5)
    if "anchor" in keys and a.get("last") and p.on_ground and WM.once(a,"mut_anchor"):WM.guard(g,"mut_anchor",6)
def skill(p,i,g):
    if safe(g) and "flow" in selected(g) and 0<=i<len(p.scd):p.scd[i]*=.95
def shots(primary,w):
    keys=w.get("_refuge_shot_mutations",())
    if not keys:return
    shared=set()
    for shot in primary:
        shot._refuge_mutation_data=(keys,w.get("_refuge_shot_air"),w.get("_refuge_shot_switch"),shot.x,shot.y,shared)
def shot_contact(g,shot,e):
    if not safe(g) or shot.hostile:return
    data=getattr(shot,"_refuge_mutation_data",None)
    if not data:return
    from math import hypot
    keys,air,switch,x,y,used=data
    p=g.player
    for k,ok,n in (("wind",air,.10),("balance",switch,.08),("echo",hypot(shot.x-x,shot.y-y)>=180,.12)):
        if k in keys and ok and k not in used:
            used.add(k);p.roll_cd=max(0.,p.roll_cd-n)
def make_stock(g,cycle):
    # Separate seeded stream: viewing or refreshing the market never advances
    # native loot, encounter or level RNG. Each row has a fixed item and price.
    rng=random.Random(int(g.seed)*65537+g.level_no*1021+cycle*31337)
    pool=sorted(w for w in WEAPONS if g.is_unlocked(w))
    if not pool:pool=["espasa"]
    rows=[];used=set()
    from .levels import LEVELS
    tier=max(0,min(4,int(LEVELS[g.level_no]["tier"])))
    for category in ("melee","ranged","magic"):
        opts=[w for w in pool if w not in used and WEAPONS[w]["kind"]==category]
        if not opts:opts=[w for w in pool if w not in used] or pool
        wid=rng.choice(opts);used.add(wid)
        item=GEAR.generate(wid,tier,rng)
        rows.append({"item":item,"price":65+15*tier+30*item["q"],"sold":False})
    return rows
def stock(g):
    row=local(g);offers=row.get("stock")
    if not isinstance(offers,list) or len(offers)!=3 or any(not isinstance(o,dict) or not isinstance(o.get("item"),dict) or o["item"].get("id") not in WEAPONS or type(o.get("price")) is not int or o["price"]<1 for o in offers):
        cycle=int(row.get("renewed") is True)
        offers=make_stock(g,cycle);row["stock"]=offers;g.save()
    return offers
def renew(g):
    if not refuge(g):return False,"Només al refugi."
    row=local(g)
    if row.get("renewed"):return False,"Ja has renovat les ofertes."
    cost=45
    if g.player.cells<cost:return False,"No tens prou cel·les."
    g.player.cells-=cost;row["renewed"]=True;row["stock"]=make_stock(g,1);g.save()
    return True,"Noves ofertes disponibles."
def buy(g,index,slot):
    if not refuge(g) or type(index) is not int or not 0<=index<3 or slot not in (0,1):return False,"Compra no disponible."
    offer=stock(g)[index]
    if offer.get("sold"):return False,"Article venut."
    from . import vortex_encounters as VE
    price=max(1,offer["price"]-VE.benefit(g,"trade"))
    if g.player.cells<price:return False,"No tens prou cel·les."
    from .entities import Drop
    p=g.player;item=GEAR.clean(offer["item"]["id"],offer["item"])
    old_id=p.weapons[slot]
    old=GEAR.equipped(g,slot);rows=[GEAR.equipped(g,i) for i in range(2)]
    rows[slot]=item
    # Commit the whole transaction before native save; the prior weapon drops
    # at the player's feet exactly as in the regular swap.
    p.cells-=price;VE.consume(g,"trade");offer["sold"]=True
    p.weapons[slot]=item["id"];p.cur=slot;p.ammo_of(item["id"]);p.atk=None
    GEAR.state(g)["slots"]=rows
    d=Drop("weapon",old_id,p.cx,p.y+p.h);d.vortex_gear=old
    g.drops.append(d);g.save();g.sfx.play("vortex_trade")
    return True,"Compra completada. L’arma anterior és a terra."
def forge_cost(g,slot):
    item=GEAR.equipped(g,slot)
    from . import vortex_encounters as VE
    return max(1,75+45*item["q"]-VE.benefit(g,"forge")) if item["q"]<3 else None
def forge(g,slot):
    if not refuge(g) or slot not in (0,1):return False,"Millora no disponible."
    cost=forge_cost(g,slot)
    if cost is None:return False,"Qualitat màxima de la forja."
    if g.player.cells<cost:return False,"No tens prou cel·les."
    item=GEAR.equipped(g,slot)
    used={GEAR.AFFIXES[k][1] for k in item["mods"]}
    pool=[k for k in GEAR.AFFIXES if GEAR.compatible(item["id"],k) and GEAR.AFFIXES[k][1] not in used]
    if not pool:return False,"No hi ha modificadors compatibles."
    serial=local(g).get("forge_serial",0)
    if type(serial) is not int or serial<0:serial=0
    rng=random.Random(int(g.seed)*131071+g.level_no*65537+serial*149)
    item["q"]+=1;item["mods"].append(rng.choice(pool))
    rows=[GEAR.equipped(g,i) for i in range(2)];rows[slot]=item
    GEAR.state(g)["slots"]=rows;local(g)["forge_serial"]=serial+1
    from . import vortex_encounters as VE
    VE.consume(g,"forge")
    g.player.cells-=cost;g.save()
    g.sfx.play("vortex_forge")
    return True,"Qualitat millorada."
def open_menu(g):
    if not refuge(g):return False
    g._refuge_tab=0;g._refuge_sel=0;g._refuge_slot=0;g._refuge_draft=list(selected(g));g._refuge_notice=""
    g.mode=MODE;return True
def entries(g):
    tab=g._refuge_tab
    if tab==0:return list(MUTATIONS)+["confirm"]
    if tab==1:return ["offer0","offer1","offer2","renew"]
    return ["forge0","forge1"]
def rects(g):
    if g._refuge_tab==0:return [pygame.Rect(28,114+i*34,904,30) for i in range(len(MUTATIONS))]+[pygame.Rect(308,426,344,42)]
    if g._refuge_tab==1:return [pygame.Rect(28+i*308,129,288,277) for i in range(3)]+[pygame.Rect(655,422,277,42)]
    return [pygame.Rect(86+i*400,129,388,290) for i in range(2)]
def tab_rect(i):return pygame.Rect(28+i*308,62,288,38)
def choose(g,i):
    item=entries(g)[i];tab=g._refuge_tab
    if tab==0:
        if item=="confirm":
            _,g._refuge_notice=confirm(g,g._refuge_draft)
        elif item in g._refuge_draft:g._refuge_draft.remove(item)
        elif not available(g,item):g._refuge_notice="Continua l’expedició per desbloquejar-la."
        elif len(g._refuge_draft)>=CAP:g._refuge_notice="Màxim tres mutacions."
        else:g._refuge_draft.append(item);g._refuge_notice=""
    elif tab==1:
        if item=="renew":_,g._refuge_notice=renew(g)
        else:_,g._refuge_notice=buy(g,i,g._refuge_slot)
    else:_,g._refuge_notice=forge(g,i)
def update(g):
    inp=g.inp
    if not refuge(g) or inp.pressed("m_back") or inp.pressed("pause"):
        g.mode="pause";g.menu_sel=0;return
    if inp.pressed("buy1"):g._refuge_slot=0
    if inp.pressed("buy2"):g._refuge_slot=1
    if inp.pressed("m_left") or inp.pressed("m_right"):
        g._refuge_tab=(g._refuge_tab+(1 if inp.pressed("m_right") else -1))%3
        g._refuge_sel=0;g._refuge_notice=""
    n=len(entries(g))
    if inp.pressed("m_down"):g._refuge_sel=(g._refuge_sel+1)%n
    if inp.pressed("m_up"):g._refuge_sel=(g._refuge_sel-1)%n
    if inp.pressed("attack"):
        pos=pygame.mouse.get_pos()
        for i in range(3):
            if tab_rect(i).collidepoint(pos):
                g._refuge_tab=i;g._refuge_sel=0;g._refuge_notice="";return
        if g._refuge_tab==1:
            for i in range(2):
                if pygame.Rect(28+i*190,422,180,42).collidepoint(pos):g._refuge_slot=i;return
        for i,r in enumerate(rects(g)):
            if r.collidepoint(pos):
                g._refuge_sel=i
                # Purchases and forging require explicit Enter after selecting,
                # so merely inspecting a card cannot spend cells.
                if g._refuge_tab==0 and i<len(MUTATIONS):choose(g,i)
                return
    if inp.pressed("m_ok"):choose(g,g._refuge_sel)
def draw(g):
    from . import sprites as SPR
    r=Native(g.screen);r.rect((0,0,960,540),(16,22,31))
    r.text("REFUGI · PREPARA L’EXPEDICIÓ",28,16,27,GOLD)
    r.text(str(g.player.cells)+" cel·les",932,21,21,PAPER,align="right")
    for i,tab in enumerate(TABS):
        box=tab_rect(i);active=g._refuge_tab==i
        r.rect(box,(52,47,37) if active else (26,35,46),GOLD if active else (81,94,105))
        r.text(tab,box.centerx,box.y+10,20,GOLD if active else PAPER,align="center")
    rr=rects(g)
    if g._refuge_tab==0:
        for i,(k,(name,group,req,desc)) in enumerate(MUTATIONS.items()):
            box=rr[i];c=GROUP_COLOR[group] if available(g,k) else (101,111,125)
            r.rect(box,(50,49,42) if i==g._refuge_sel else (24,33,44),GOLD if k in g._refuge_draft else (74,84,95))
            r.text("✓" if k in g._refuge_draft else "·",box.x+12,box.y+5,18,c)
            UI.text(r,name,box.x+38,box.y+7,17,c,202)
            UI.text(r,desc if available(g,k) else "Desbloqueig al refugi "+str(req),box.x+255,box.y+7,16,PAPER if available(g,k) else MUTED,box.w-270)
        box=rr[-1];r.rect(box,(57,51,39),GOLD if g._refuge_sel==len(MUTATIONS) else (93,92,81))
        r.text("Confirmar %d/3 · %d cel·les"%(len(g._refuge_draft),mutation_cost(g)),box.centerx,box.y+11,19,GOLD,align="center")
    elif g._refuge_tab==1:
        for i,o in enumerate(stock(g)):
            box=rr[i];item=GEAR.clean(o["item"]["id"],o["item"]);c=GEAR.quality_color(item)
            r.rect(box,(43,40,36) if g._refuge_sel==i else (24,33,44),GOLD if g._refuge_sel==i else c)
            g.screen.blit(SPR.weapon_icon(item["id"],64),(box.centerx-32,box.y+16))
            UI.text(r,WEAPONS[item["id"]]["name"],box.centerx,box.y+90,21,c,box.w-16,"center")
            r.text(GEAR.label(item),box.centerx,box.y+118,18,c,align="center")
            for j,k in enumerate(item["mods"]):UI.text(r,GEAR.AFFIXES[k][-1],box.x+10,box.y+144+j*24,15,PAPER,box.w-20)
            if item["q"]==4:
                from . import vortex_legends as LEG
                UI.wrap(r,LEG.SPECS[item["id"]][1],box.x+10,box.y+196,box.w-20,14,c,2)
            r.text("VENUT" if o.get("sold") else str(max(1,o["price"]-__import__("deepcells.vortex_encounters",fromlist=["benefit"]).benefit(g,"trade")))+" cel·les",box.centerx,box.bottom-29,20,MUTED if o.get("sold") else GOLD,align="center")
        for i in range(2):
            box=pygame.Rect(28+i*190,422,180,42);r.rect(box,(55,50,37) if i==g._refuge_slot else (26,35,46),GOLD if i==g._refuge_slot else (81,94,105))
            r.text("Equipar a "+str(i+1),box.centerx,box.y+10,18,PAPER,align="center")
        box=rr[-1];r.rect(box,(53,48,36) if g._refuge_sel==3 else (26,35,46),GOLD)
        r.text("Renovada" if local(g).get("renewed") else "Renovar · 45 cel·les",box.centerx,box.y+10,18,GOLD,align="center")
    else:
        for i,box in enumerate(rr):
            item=GEAR.equipped(g,i);c=GEAR.quality_color(item);cost=forge_cost(g,i)
            r.rect(box,(43,40,36) if i==g._refuge_sel else (24,33,44),GOLD if i==g._refuge_sel else c)
            g.screen.blit(SPR.weapon_icon(item["id"],64),(box.centerx-32,box.y+20))
            UI.text(r,WEAPONS[item["id"]]["name"],box.centerx,box.y+95,22,c,box.w-20,"center")
            r.text(GEAR.label(item),box.centerx,box.y+126,20,c,align="center")
            for j,k in enumerate(item["mods"]):UI.text(r,GEAR.AFFIXES[k][-1],box.x+14,box.y+160+j*24,16,PAPER,box.w-28)
            r.text("Qualitat màxima" if cost is None else "Millorar · "+str(cost)+" cel·les",box.centerx,box.bottom-39,21,GOLD,align="center")
    UI.text(r,g._refuge_notice,480,479,17,GOLD,916,"center")
    r.text("← → Pestanya · ↑ ↓ Selecció · Enter Confirmar · Esc Tornar",480,509,18,MUTED,align="center")
def install(Game):
    from . import weapon_mastery as WM
    op,oc=WM.projectiles,WM.shot_contact
    def projectile(primary,w):
        op(primary,w);shots(primary,w)
    def hit(g,shot,e):
        oc(g,shot,e);shot_contact(g,shot,e)
    WM.projectiles=projectile;WM.shot_contact=hit
    old_items,old_do=Game.menu_items,Game.do_menu
    def items(g):
        result=old_items(g)
        if g.mode=="pause" and refuge(g) and not getattr(g,"_pause_archive",False):
            return result[:2]+[("Mercat i mutacions","vortex_refuge")]+result[2:]
        return result
    def action(g,act):
        if act=="vortex_refuge":return open_menu(g)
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
