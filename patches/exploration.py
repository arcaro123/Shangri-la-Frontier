"""Optional discoveries built on the authored side chambers. No main-route edits."""
from . import chronicle, longquest
from .settings import TILE

# Name, three symbols, rule, answer, local clue, recovered testimony, NPC, colour.
MYSTERIES=(
 ("Els primers caminants",("Pedra","Flama","Petjada"),"order",(0,1,2),"Primer la pedra, després el foc, finalment les petjades.","Els primers caminants van construir refugis abans que trons.","iora",(172,194,163)),
 ("El taller silenciós",("Manxa","Enclusa","Roda"),"order",(2,0,1),"La roda mou la manxa; la manxa escalfa l’enclusa.","Els miners mantenien oberts els camins cap als refugis.","bram",(223,160,91)),
 ("Santuari de les arrels",("Arrel","Espora","Aigua"),"switch",(0,2),"Desperta les arrels i l’aigua. Deixa les espores adormides.","El pantà era un jardí que protegia els viatgers.","luma",(141,195,119)),
 ("La memòria del gel",("Sol","Floc","Lluna"),"choice",(1,),"Tria allò que conserva un record sense escalfar-lo: el floc.","El gel va preservar les cartes dels qui no van tornar.","neri",(156,208,239)),
 ("La cambra ressonant",("Greu","Mitjà","Agut"),"order",(0,2,1),"La pedra canta greu, després agut, finalment mitjà.","Els cristalls transmetien avisos entre les ciutats.","orun",(179,151,226)),
 ("El darrer testimoni",("Corona","Porta","Llum"),"switch",(1,2),"Obre la porta i encén la llum. La corona ha de reposar.","El regne no es va perdre en un sol dia: els refugis van resistir.","neri",(236,208,149)),
 ("El jurament de pedra",("Escut","Clau","Espasa"),"choice",(0,),"El jurament era protegir els habitants, no conquerir. Tria l’escut.","Els guardians havien jurat protegir les portes de la ciutat.","bram",(217,139,125)),
 ("L’arxiu submergit",("Onada","Campana","Llibre"),"order",(1,0,2),"La campana va sonar, l’aigua va arribar, el llibre va sobreviure.","L’arxiu guardava noms de famílies, no només de reis.","iora",(135,186,202)),
)
LINKS=((0,1,2),(3,4),(6,7,5))
LINK_TEXT=("Els primers refugis formaven una xarxa comuna.","El gel i el cristall preservaven la mateixa història.","Els testimonis del tron i de la ciutat es complementen.")

# Optional vaults use original enemy animation sets and keep the main boss list untouched.
GUARDIANS={
    1:("Golem","Custodi de la ferreria"),
    4:("Knight","Custodi de la ressonància"),
    7:("Skeleton","Custodi dels arxius"),
}

def extend(room):
    """Carve only a verified pocket of previously solid rock, never an existing path."""
    if hasattr(room,"mystery_vault"):return room.mystery_vault
    room.mystery_vault=None
    profile=next((p for p in getattr(room,"chamber_profiles",()) if p[0]=="secret"),None)
    if not profile or not room.secrets:return None
    _,cols,floors,ceilings,theme=profile
    end,fy=cols[-1],floors[-1]
    direction=1 if cols[-1]>cols[0] else -1
    roof=fy-5
    for length in (9,8,7):
        extra=[end+direction*i for i in range(1,length+1)]
        tail=extra[-1]+direction
        if not (2<=min(extra+[tail]) and max(extra+[tail])<room.w-2 and roof>=2 and fy+2<room.h):continue
        if not all(room.grid[y][tx]=="#" for tx in extra+[tail] for y in range(roof-1,fy+2)):continue
        if not any(room.grid[y][end]=="." for y in range(fy-3,fy)):continue
        for tx in extra:
            for y in range(roof,fy):room.grid[y][tx]="."
        import pygame
        left,right=min(extra),max(extra)
        bounds=pygame.Rect(left,roof,right-left+1,fy-roof)
        room.secrets[0]["bounds"]=room.secrets[0]["bounds"].union(bounds)
        room.chamber_profiles.append(("mystery_vault",tuple(extra),(fy,)*length,(roof,)*length,theme))
        room.torches.append((extra[-3],roof+1))
        room.mystery_vault=dict(cols=tuple(extra),floor=fy,bounds=bounds,
            altar=dict(kind="vault",number=-1,x=extra[1]*TILE+TILE//2,y=fy*TILE),
            spawn=(extra[-2]*TILE+TILE//2,fy*TILE))
        break
    return room.mystery_vault

def archive(meta):
    data=longquest.state(meta).setdefault("exploration_v2",{})
    if not isinstance(data,dict):
        data={};longquest.state(meta)["exploration_v2"]=data
    for key in ("records","hints","links","guardians","vaults"):
        if not isinstance(data.get(key),list):data[key]=[]
    return data

def complete(meta,level):
    a=archive(meta)
    if level in a["records"]:return False,()
    a["records"].append(level)
    meta["fragments"]=meta.get("fragments",0)+1
    chronicle.note(meta,"mystery",level)
    new=[]
    for i,group in enumerate(LINKS):
        if i not in a["links"] and all(n in a["records"] for n in group):
            a["links"].append(i);meta["fragments"]+=1;new.append(i)
    return True,tuple(new)

def state(g):
    all_states=g.expedition_state.setdefault("exploration_v2",{})
    if not isinstance(all_states,dict):
        all_states={};g.expedition_state["exploration_v2"]=all_states
    key="%s:%s"%(g.seed,g.level_no)
    st=all_states.setdefault(key,{})
    if not isinstance(st,dict):
        st={};all_states[key]=st
    if not isinstance(st.get("steps"),list):st["steps"]=[]
    st["steps"]=[i for i in st["steps"] if type(i) is int and i in (0,1,2)][:3]
    for k in ("done","seen","read"):
        st[k]=st.get(k) is True
    if st["done"]:st["seen"]=st["read"]=True
    return st

def remember_discovery(g):
    if not active(g) or not any(s["found"] for s in g.room.secrets):return
    st=state(g)
    if not st["seen"]:
        st["seen"]=True
        g.save()

def restore_discovery(g):
    if active(g) and state(g)["seen"]:
        for s in g.room.secrets:s["found"]=True

def advance(rule,answer,steps,index):
    """Retry freely: a mistaken choice never costs life, resources or access."""
    if index not in (0,1,2):return list(steps),False,False
    if rule=="switch":
        updated=sorted(set(steps)^ {index})
        return updated,tuple(updated)==tuple(sorted(answer)),False
    if rule=="choice":
        return ([index] if index==answer[0] else []),index==answer[0],index!=answer[0]
    updated=list(steps)+[index]
    if tuple(updated)!=answer[:len(updated)]:
        return [],False,True
    return updated,tuple(updated)==answer,False

def active(g):
    return not g.in_hub and not g.in_sanct and 0<=g.level_no<len(MYSTERIES) and bool(g.room.secrets)

def placements(room):
    """Use the exact original secret profile; do not carve, move spawns or alter the seed."""
    if hasattr(room,"_mystery_placements"):return room._mystery_placements
    profile=next((p for p in getattr(room,"chamber_profiles",()) if p[0]=="secret"),None)
    out=[]
    if profile:
        _,cols,floors,ceilings,theme=profile
        if len(cols)>=20:
            for index,kind,number in ((5,"clue",-1),(8,"stone",0),(11,"stone",1),(14,"stone",2),(19,"return",-1)):
                x,y=cols[index],floors[index]
                if all(room.tile(x,y-h)=="." for h in (1,2,3)) and room.tile(x,y)=="#":
                    out.append(dict(kind=kind,number=number,x=x*TILE+TILE//2,y=y*TILE))
            if len(out)!=5:out=[]
    room._mystery_placements=out
    return out

def available(g):
    if not active(g) or not any(s["found"] for s in g.room.secrets):return ()
    st=state(g)
    out=[o for o in placements(g.room) if o["kind"]!="return" or st["done"]]
    vault=getattr(g.room,"mystery_vault",None)
    if st["done"] and vault:out.append(vault["altar"])
    return out

def reachable(g,o):
    p=g.player
    return (abs(p.cx-o["x"])<=38 and abs(p.cy-o["y"]+24)<=48
            and g.room.line_clear(p.cx,p.cy,o["x"],o["y"]-24))

def candidates(g):
    if not active(g) or g.player.dead or g.amb_active is not None or g.room.active_doors:return []
    p=g.player;out=[]
    for o in available(g):
        if reachable(g,o):
            out.append((abs(p.cx-o["x"])+2,"mystery",o))
    return out

def label(g,o):
    name,symbols,rule,*_=MYSTERIES[g.level_no]
    if o["kind"]=="vault":return vault_label(g)
    if o["kind"]=="clue":return "Llegir: "+name
    if o["kind"]=="return":return "Mecanisme · tornar a l’entrada secreta"
    if state(g)["done"]:return "Segell resolt · "+symbols[o["number"]]
    return "Activar: "+symbols[o["number"]]

def return_spot(room,p):
    profile=next((q for q in room.chamber_profiles if q[0]=="secret"),None)
    if not profile:return None
    _,cols,floors,_,_=profile
    # Stay inside the original alcove, on its entrance side, never across a boss gate.
    for i in (2,1,0,3):
        x=cols[i]*TILE+TILE/2-p.w/2;y=floors[i]*TILE-p.h
        import pygame
        box=pygame.Rect(round(x),round(y),p.w,p.h)
        if not any(room.rect_has_tile(box,ch) for ch in ("#","S")) and all(room.ground_px(px,y+p.h+1) for px in (x+2,x+p.w-2)):
            return x,y
    return None

def guardian_key(g):
    return (g.level_no,"mystery_guardian")

def guardian(g):
    return next((e for e in g.enemies if getattr(e,"_mystery_guardian",False) and not e.dead),None)

def vault_label(g):
    a=archive(g.meta)
    if g.level_no in GUARDIANS and g.level_no not in a["guardians"]:
        return "Custodi actiu · Pots retirar-te" if guardian(g) else "Despertar el custodi (opcional)"
    return "Llegir el testimoni de la cambra interior"

def vault_activate(g):
    a=archive(g.meta);n=g.level_no
    if n in GUARDIANS and n not in a["guardians"]:
        if guardian(g):g.show_msg("Pots retirar-te pel passadís en qualsevol moment.",4);return
        if guardian_key(g) in g.killed:
            guardian_reward(g,n);return
        from . import entities
        cls,name=GUARDIANS[n];x,y=g.room.mystery_vault["spawn"]
        e=getattr(entities,cls)(x,y,guardian_key(g),size="mitja",elite=False,lvl=0)
        if not g.fit_enemy_spawn(e,x,y):
            g.show_msg("El custodi no es pot despertar en aquesta cambra.",4);return
        b=g.room.mystery_vault["bounds"]
        if not b.collidepoint(e.cx/TILE,e.cy/TILE):
            g.show_msg("El custodi no es pot despertar en aquesta cambra.",4);return
        e.name=name;e._mystery_guardian=True;e.cool=max(e.cool,1.4)
        g.enemies.append(e)
        g.show_msg(name+" · Repte opcional. Pots retirar-te.",5)
        return
    if n not in a["vaults"]:
        a["vaults"].append(n);chronicle.note(g.meta,"vault",n);g.save_meta()
    g.show_msg(MYSTERIES[n][5],7)

def guardian_reward(g,n):
    a=archive(g.meta)
    if n in a["guardians"]:return False
    a["guardians"].append(n)
    g.meta["fragments"]=g.meta.get("fragments",0)+2
    chronicle.note(g.meta,"guardian",n);g.save_meta()
    g.show_msg("Custodi superat · Testimoni recuperat · +2 fragments",6)
    return True

def guardian_defeated(g,e):
    if getattr(e,"_mystery_guardian",False):guardian_reward(g,g.level_no)

def guardian_tick(g):
    if not active(g):return
    e=guardian(g)
    if not e:return
    bounds=g.room.mystery_vault["bounds"]
    if not bounds.collidepoint(g.player.cx/TILE,g.player.cy/TILE) or g.player.dead:
        g.enemies.remove(e)

def activate(g,o):
    if not active(g) or g.player.dead or o not in available(g) or not reachable(g,o) or g.room.active_doors or g.amb_active is not None:return
    st=state(g);name,symbols,rule,answer,clue,lore,npc,color=MYSTERIES[g.level_no]
    if o["kind"]=="vault":
        vault_activate(g);return
    if o["kind"]=="clue":
        st["seen"]=st["read"]=True
        g.show_msg(lore if st["done"] else clue,8)
        g.save()
        return
    if o["kind"]=="return":
        spot=return_spot(g.room,g.player)
        if spot is None:g.show_msg("Segueix el passadís fins a l’entrada.",3);return
        p=g.player;p.x,p.y=spot;p.vx=p.vy=0;p.last_safe=spot;p.on_ground=True
        g.update_camera(0,snap=True);g.show_msg("Has tornat al passadís secret.",3)
        return
    if st["done"]:g.show_msg(lore,5);return
    st["steps"],solved,wrong=advance(rule,answer,st["steps"],o["number"])
    if solved:
        st["done"]=st["seen"]=True
        new,links=complete(g.meta,g.level_no)
        g.save_meta();g.sfx.play("pickup")
        g.show_msg("Record recuperat"+(" · +1 fragment" if new else "")+(" · Connexió a la crònica" if links else ""),5)
    else:
        if wrong:msg="El segell es reinicia. Torna a llegir la pista."
        elif rule=="order":msg="Ressonància · %d/%d"%(len(st["steps"]),len(answer))
        else:msg="Segell · "+(" / ".join(symbols[i] for i in st["steps"]) or "Apagat")
        g.show_msg(msg,3)
    g.save()

def glyph(s,x,y,index,color):
    import pygame
    x,y=int(x),int(y)
    if index==0:pygame.draw.rect(s,color,(x-6,y-6,13,13),2)
    elif index==1:pygame.draw.polygon(s,color,[(x,y-8),(x+8,y),(x,y+8),(x-8,y)],2)
    else:
        pygame.draw.line(s,color,(x-7,y+6),(x,y-7),2)
        pygame.draw.line(s,color,(x,y-7),(x+7,y+6),2)
        pygame.draw.line(s,color,(x-7,y+6),(x+7,y+6),2)

MATERIALS=(
 ((45,52,49),(84,91,78),"rune"),
 ((61,45,36),(110,84,53),"gear"),
 ((37,56,39),(72,99,51),"root"),
 ((37,57,74),(87,132,161),"ice"),
 ((52,43,76),(111,81,144),"crystal"),
 ((70,58,43),(129,104,64),"sun"),
 ((63,40,44),(115,66,67),"shield"),
 ((35,54,60),(70,107,111),"wave"),
)

def ornament(s,x,y,style,color):
    import pygame as p
    if style=="gear":
        p.draw.rect(s,color,(x-8,y-5,17,11),1);p.draw.rect(s,color,(x-3,y-9,7,19),1)
    elif style=="root":
        for dx in (-6,0,6):p.draw.line(s,color,(x,y+6),(x+dx,y-6),2)
    elif style=="ice":
        for dx,dy in ((8,0),(4,7),(4,-7)):p.draw.line(s,color,(x-dx,y-dy),(x+dx,y+dy),2)
    elif style=="crystal":
        p.draw.polygon(s,color,[(x,y-9),(x+6,y-2),(x+3,y+8),(x-4,y+8),(x-7,y-2)],1)
    elif style=="sun":
        p.draw.rect(s,color,(x-4,y-4,9,9),1)
        for dx,dy in ((0,1),(0,-1),(1,0),(-1,0)):p.draw.line(s,color,(x+dx*6,y+dy*6),(x+dx*9,y+dy*9),2)
    elif style=="shield":
        p.draw.polygon(s,color,[(x-7,y-7),(x+7,y-7),(x+5,y+3),(x,y+8),(x-5,y+3)],1)
    elif style=="wave":
        for dy in (-4,3):p.draw.lines(s,color,False,[(x-8,y+dy),(x-4,y+dy-3),(x,y+dy),(x+4,y+dy+3),(x+8,y+dy)],2)
    else:
        p.draw.lines(s,color,False,[(x-6,y+7),(x,y-7),(x+6,y+7)],2)
        p.draw.line(s,color,(x-4,y+3),(x+4,y+3),2)

def draw(g,cam):
    if not active(g):return
    import pygame
    s=g.screen;color=MYSTERIES[g.level_no][-1];st=state(g)
    material,edge,style=MATERIALS[g.level_no]
    # A few carved pixels in the original cracked wall, not a floating waypoint.
    for secret in g.room.secrets:
        if not secret["found"]:
            tx,ty=secret["mouth"];x=int(tx*TILE+TILE/2-cam[0]);y=int((ty-1)*TILE-cam[1])
            if s.get_rect().collidepoint(x,y):
                ornament(s,x,y,style,tuple(c//2 for c in color))
    for o in available(g):
        x=int(o["x"]-cam[0]);y=int(o["y"]-cam[1])
        if not -32<x<s.get_width()+32 or not -64<y<s.get_height()+64:continue
        kind=o["kind"];i=o["number"]
        light=color if st["done"] or i in st["steps"] else tuple(int(c*.65) for c in color)
        # Pixel-aligned stone plinths, palette keyed to the existing biome.
        if kind=="vault":
            pygame.draw.rect(s,material,(x-21,y-52,42,52))
            pygame.draw.rect(s,edge,(x-21,y-52,42,52),2)
            pygame.draw.rect(s,(22,24,30),(x-15,y-46,30,39))
            ornament(s,x,y-28,style,light)
            pygame.draw.rect(s,light,(x-12,y-8,24,3))
        elif kind=="clue":
            pygame.draw.rect(s,material,(x-15,y-57,30,57))
            pygame.draw.rect(s,edge,(x-15,y-57,30,57),2)
            pygame.draw.rect(s,(22,24,30),(x-11,y-49,22,44))
            ornament(s,x,y-37,style,light)
            for k in range(3):pygame.draw.rect(s,light,(x-7,y-20+k*5,14-k*3,2))
            pygame.draw.rect(s,edge,(x-20,y-5,40,5))
        elif kind=="stone":
            pygame.draw.rect(s,material,(x-14,y-37,28,37))
            pygame.draw.rect(s,edge,(x-14,y-37,28,37),2)
            pygame.draw.rect(s,(22,24,30),(x-10,y-33,20,20))
            glyph(s,x,y-23,i,light)
            ornament(s,x,y-8,style,edge)
            pygame.draw.rect(s,edge,(x-18,y-4,36,4))
            if st["done"] or i in st["steps"]:
                pygame.draw.rect(s,light,(x-7,y-39,14,2))
            if abs(g.player.cx-o["x"])<125:
                g.world_labels.append((o["x"],o["y"]-52,MYSTERIES[g.level_no][1][i],light))
        else:
            pygame.draw.rect(s,material,(x-15,y-40,30,40))
            pygame.draw.rect(s,edge,(x-15,y-40,30,40),2)
            pygame.draw.polygon(s,color,[(x+6,y-24),(x-8,y-18),(x+6,y-12)],2)

def npc_hint(g,key,lines):
    if key not in ("iora","bram","luma","neri","orun"):return lines
    a=archive(g.meta)
    eligible=[i for i,m in enumerate(MYSTERIES) if m[6]==key and i not in a["hints"] and i not in a["records"]]
    if not eligible:return lines
    i=eligible[0];a["hints"].append(i);g.save_meta()
    return list(lines)+["Busca gravats a les parets de "+longquest.BIOMES[i]+". "+MYSTERIES[i][4]]

def journal(g):
    import pygame
    from .settings import W,H
    a=archive(g.meta);s=g.screen
    g.overlay(235);pygame.draw.rect(s,(19,26,34),(28,22,W-56,H-44),border_radius=9)
    pygame.draw.rect(s,(108,96,79),(28,22,W-56,H-44),1,border_radius=9)
    gold=(226,185,111);ink=(221,213,193);muted=(156,174,183)
    g.draw_text("CRÒNICA · RECORDS RECUPERATS",g.f_mid,gold,W//2,40,center=True)
    g.draw_text("Testimonis i connexions descoberts durant les expedicions",g.f_small,muted,W//2,76,center=True)
    records=[i for i in a["records"] if type(i) is int and 0<=i<len(MYSTERIES)]
    if not records:g.draw_text("Encara no has recuperat cap record secret.",g.f,muted,W//2,210,center=True)
    for j,i in enumerate(records[:8]):
        y=101+j*41
        pygame.draw.rect(s,(26,34,43),(43,y,540,38),border_radius=3)
        pygame.draw.rect(s,MYSTERIES[i][-1],(43,y,3,38))
        g.draw_text(MYSTERIES[i][0],g.f,gold,53,y+1)
        g.draw_text(MYSTERIES[i][5],g.f_small,ink,53,y+19)
    pygame.draw.line(s,(108,96,79),(596,101),(596,436))
    g.draw_text("CONNEXIONS",g.f,gold,617,104)
    links=[i for i in a["links"] if type(i) is int and 0<=i<len(LINK_TEXT)]
    if not links:
        g.draw_text("Cap connexió recuperada.",g.f_small,muted,617,145)
    for j,i in enumerate(links[:3]):
        y=137+j*94
        pygame.draw.rect(s,(31,39,47),(612,y,292,81),border_radius=4)
        g.draw_text("Testimoni relacionat",g.f_small,gold,624,y+8)
        for k,line in enumerate(g.wrap(LINK_TEXT[i],32)[:3]):
            g.draw_text(line,g.f_small,ink,624,y+30+k*14)
    if a["guardians"]:g.draw_text("Custodis superats: "+str(len(a["guardians"])),g.f_small,gold,48,453)
    g.draw_text("A / D Canviar pestanya · Esc Tornar",g.f_small,muted,W//2,H-52,center=True)
