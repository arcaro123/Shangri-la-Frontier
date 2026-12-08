"""M6: progressive field notes and real sprite previews, preserving the original bestiary.
Only visible observed states are recorded. No simulated sightings or added rewards.
"""
from functools import lru_cache
import pygame
from . import bestiary as B, sprites as SPR, pixel_enemies as PX, longquest
from . import enemy_animation_upgrade as AU
ROLES=("idle","walk","attack","special")
LABELS={"idle":"Presència","walk":"Desplaçament","attack":"Acció","special":"Habilitat especial"}
SPECIAL_STATES={"charge","pounce","swoop","slam","land_attack","leap","drop","bones","n3_channel"}
def notes(entry):
    n=entry.setdefault("field_m6",{})
    if not isinstance(n,dict):n={};entry["field_m6"]=n
    for key in ("roles","regions"):
        if not isinstance(n.get(key),list):n[key]=[]
    n["roles"]=list(dict.fromkeys(x for x in n["roles"] if isinstance(x,str) and x in ROLES))
    n["regions"]=sorted(set(x for x in n["regions"] if type(x) is int and 0<=x<8))
    return n

def observed_role(e):
    state=e.state
    if state in SPECIAL_STATES or (e.boss and getattr(e,"_special",None) and e._special.get("warning",0)>0):return "special"
    if state in AU.ATTACKS or getattr(e,"tele",0)>0 or getattr(e,"swing",0)>0 or AU.release(e) is not None:return "attack"
    if abs(e.vx)>6 or (e.flying and abs(e.vy)>6):return "walk"
    return "idle"

def observe(g,active):
    if g.in_hub or g.in_sanct:return
    book=g.meta.setdefault("bestiary",{})
    changed=False
    for e in active:
        key=type(e).__name__
        if key not in B.INDEX or e.dead:continue
        if abs(e.cx-g.player.cx)>330 or abs(e.cy-g.player.cy)>190:continue
        role=observed_role(e);variant=B.variant_for(e)
        item=book.get(key,{})
        n=item.get("field_m6",{})
        kind=getattr(e,"_n3_kind",None)
        specific="channel" if e.state=="n3_channel" else "recovery" if kind=="knight" and e.state=="recover" else role
        variant_notes=n.get("exceptional_roles",{})
        known=not kind or specific in variant_notes.get(kind,[])
        if known and item.get("seen") and variant in item.get("variants",[]) and role in n.get("roles",[]) and g.level_no in n.get("regions",[]):continue
        if not g.room.line_clear(g.player.cx,g.player.cy,e.cx,e.cy):continue
        changed=B.record(g.meta,e) or changed
        n=notes(book[key])
        if role not in n["roles"]:n["roles"].append(role);changed=True
        if kind:
            nr=n.setdefault("exceptional_roles",{}).setdefault(kind,[])
            if specific not in nr:nr.append(specific);changed=True
        if 0<=g.level_no<8 and g.level_no not in n["regions"]:n["regions"].append(g.level_no);changed=True
    if changed:g.save_meta()

@lru_cache(maxsize=32)
def clips(key):
    # Return original sprite strips/atlas cells, not illustrations.
    if key in PX.SPECIES:
        name=PX.SPECIES[key]
        return {r:("pixel",name,r,tuple(range(PX.INDEX[name][r]))) for r in ROLES if r in PX.INDEX[name]}
    if key in AU.GOBLIN:
        name,height=AU.GOBLIN[key]
        # Some legacy atlases are not full 6x4 grids. Inspect real cells
        # and omit any incomplete or transparent cell rather than crash
        # or invent a missing animation.
        sheet=SPR.goblin(name,height)
        cols=sheet.sheet.get_width()//sheet.cw
        rows=sheet.sheet.get_height()//sheet.ch
        out={}
        for role,row in (("idle",0),("walk",1),("attack",2)):
            if row>=rows:continue
            indices=tuple(i for i in range(cols) if sheet.sheet.subsurface((i*sheet.cw,row*sheet.ch,sheet.cw,sheet.ch)).get_bounding_rect().w)
            if indices:out[role]=("goblin",name,row,indices)
        return out if "idle" in out else {"idle":("portrait",B.INDEX[key][2],0,(0,))}
    if key in AU.LEGACY:
        name,idle,walk,prepare,action,recover=AU.LEGACY[key]
        return {"idle":("legacy",name,0,idle),"walk":("legacy",name,0,walk),"attack":("legacy",name,0,(prepare,action,recover))}
    # Bosses with older atlases retain their real original strip. Do not label
    # the complete strip as an attack when frame semantics aren't established.
    return {"idle":("portrait",B.INDEX[key][2],0,(0,))}

def available(key,e):
    if not e.get("seen"):return ()
    # Existing discoveries migrate without inventing combat observations.
    allowed={"idle"}|set(e.get("field_m6",{}).get("roles",[]))
    return tuple(r for r in ROLES if r in allowed and r in clips(key))

def clip_data(key,role,kind=None):
    if kind=="mage" and role=="channel":return ("pixel","mage","attack",tuple(range(6)))
    if kind=="knight" and role=="recovery":return ("pixel","knight","attack",(9,10,11,12))
    return clips(key)[role]

def preview_choices(key,e):
    base=[(role,None) for role in available(key,e)]
    if not base:return base
    from . import exceptional_enemies as N3
    kind=N3.BY_CLASS.get(key)
    if kind and N3.SPECS[kind][0] in e.get("variants",[]):
        seen=e.get("field_m6",{}).get("exceptional_roles",{}).get(kind,[])
        base.append(("idle",kind))
        for role in ("walk","attack","special","channel","recovery"):
            if role in seen and (role in clips(key) or role=="channel" and kind=="mage" or role=="recovery" and kind=="knight"):
                base.append((role,kind))
    return base

@lru_cache(maxsize=256)
def preview(key,role,i,kind=None):
    source,name,row,indices=clip_data(key,role,kind)
    idx=indices[i%len(indices)]
    if source=="pixel":
        folder="exceptional" if kind==name else "pixel"
        fr=SPR.strip(f"{folder}/{name}_{row}.png",128)[idx]
    elif source=="goblin":
        sheet=SPR.goblin(name,AU.GOBLIN[key][1])
        fr=sheet.get(row,idx)
    elif source=="legacy":
        from .entities import STRIP
        fr=SPR.strip(name+".png",STRIP[name][0])[idx]
    else:return B.native_portrait(name,150,124)
    # Keep whole cells anchored across animation frames, rather than recropping
    # each frame and causing the character to jump or change size.
    w,h=fr.get_size();k=min(158/w,138/h)
    return pygame.transform.scale(fr,(max(1,round(w*k)),max(1,round(h*k))))

def selected(g):
    rows=B.entries(g.bestiary_filter);return rows[max(0,min(g.bestiary_sel,len(rows)-1))]

def update(g,old):
    before=selected(g)[0];old(g)
    if g.mode!="bestiary":return
    key=selected(g)[0]
    if before!=key:g._m6_clip=0;g._m6_start=g.real_t
    elif g.inp.pressed("m_ok") or (g.inp.pressed("attack") and pygame.Rect(352,285,202,48).collidepoint(pygame.mouse.get_pos())):
        allowed=preview_choices(key,g.meta.get("bestiary",{}).get(key,{}))
        if allowed:g._m6_clip=(getattr(g,"_m6_clip",0)+1)%len(allowed);g._m6_start=g.real_t

def draw(g):
    r=B.Native(g.screen);meta=g.meta;book=meta.get("bestiary",{})
    bg=(16,22,31);panel=(25,32,43);line=(79,83,91);gold=(229,203,149);pale=(223,226,228);muted=(143,155,167)
    r.rect((0,0,960,540),bg)
    from . import interface_theme as UI
    UI.text(r,"BESTIARI · QUADERN DE CAMP",24,15,30,gold,690)
    found=sum(bool(book.get(k,{}).get("seen")) for k in B.INDEX)
    r.text(f"{found} / {len(B.DATA)} descoberts",933,23,21,pale,align="right")
    r.rect((740,50,194,5),(49,57,65));r.rect((740,50,int(194*found/len(B.DATA)),5),(181,162,112))
    for i,name in enumerate(B.FILTERS):
        x=24+i*152;r.rect((x,66,146,30),(64,56,43) if i==g.bestiary_filter else panel,line)
        r.text(name,x+73,73,17,gold if i==g.bestiary_filter else muted,align="center")
    rows=B.entries(g.bestiary_filter);sel=max(0,min(g.bestiary_sel,len(rows)-1));start=max(0,min(sel-3,len(rows)-8))
    for j,d in enumerate(rows[start:start+8]):
        key,title,src,*_=d;e=book.get(key,{});seen=e.get("seen",False);y=112+j*45
        r.rect((24,y,296,41),(62,55,43) if start+j==sel else panel,gold if start+j==sel else line)
        if seen:r.portrait(src,(32,y+3,42,35))
        else:r.text("?",53,y+7,25,muted,align="center")
        UI.text(r,title if seen else "Sense descobrir",83,y+10,20,pale if seen else muted,186)
        if seen:r.text(str(e.get("kills",0)),306,y+11,18,gold,align="right")
    r.text(f"{start+1}–{min(start+8,len(rows))} de {len(rows)}",24,483,17,muted)
    key,title,src,family,lore,behavior,tip=rows[sel];e=book.get(key,{});seen=e.get("seen",False);kills=e.get("kills",0)
    r.rect((336,112,598,386),panel,line)
    r.rect((352,130,202,203),(18,24,34),line)
    if not seen:
        r.text("?",453,172,78,muted,align="center");r.text("Criatura desconeguda",574,145,28,gold)
        r.wrap("Explora les galeries per descobrir-ne la presència.",574,193,340,20,muted)
        r.text("Les dades de camp apareixeran quan la puguis observar.",354,376,19,muted)
    else:
        n=e.get("field_m6",{});allowed=preview_choices(key,e);role,kind=allowed[getattr(g,"_m6_clip",0)%len(allowed)]
        count=len(clip_data(key,role,kind)[3]);age=max(0.,g.real_t-getattr(g,"_m6_start",0.))
        frame=int(age*(7 if role=="idle" else 10))%(count+4)
        im=preview(key,role,min(count-1,frame),kind)
        pygame.draw.ellipse(g.screen,(13,18,26),(377,257,152,17))
        g.screen.blit(im,(453-im.get_width()//2,273-im.get_height()))
        r.rect((358,285,190,42),(42,49,56),line)
        label=LABELS.get(role,{"channel":"Canalització","recovery":"Guarda oberta"}.get(role,role))
        r.text(("Variant · " if kind else "")+label,453,290,17,gold,align="center")
        r.text("Enter / clic · %d/%d"%(allowed.index((role,kind))+1,len(allowed)),453,310,15,muted,align="center")
        UI.text(r,title,570,134,28,gold,344);UI.text(r,family,570,168,18,muted,344)
        r.text("Derrotes: "+str(kills),570,194,20,pale)
        r.text("Variants observades",570,222,17,gold)
        UI.wrap(r,", ".join(e.get("variants",[])) or "Sense dades",570,242,344,17,pale,2)
        r.text("Observacions",570,283,17,gold)
        observed=set(n.get("roles",[]))
        UI.wrap(r," · ".join(LABELS[x] for x in ROLES if x in observed) or "Sense notes de camp",570,302,344,17,pale,2)
        r.text("Regions observades",354,343,17,gold)
        regions=[longquest.BIOMES[i] for i in n.get("regions",[]) if type(i) is int and 0<=i<8]
        UI.wrap(r," · ".join(regions) if regions else "Encara sense localització registrada",354,363,558,17,pale,2)
        r.text("Origen i comportament",354,407,17,gold)
        UI.wrap(r,lore,354,427,558,17,pale,2)
        if kills:UI.wrap(r,behavior,354,465,558,16,pale,1)
        else:UI.wrap(r,"La primera derrota desbloqueja la descripció del comportament.",354,465,558,16,muted,1)
    r.text("Amunt / Avall Fitxa · Esquerra / Dreta Família · Enter Animació · Esc Tornar",480,516,17,muted,align="center")

def install():
    old=B.update;old_open=B.open_menu
    def open_menu(g):
        old_open(g);g._m6_clip=0;g._m6_start=g.real_t
    B.open_menu=open_menu;B.observe=observe;B.update=lambda g:update(g,old);B.draw=draw
