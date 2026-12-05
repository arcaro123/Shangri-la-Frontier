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

def archive(meta):
    data=longquest.state(meta).setdefault("exploration_v2",{})
    if not isinstance(data,dict):
        data={};longquest.state(meta)["exploration_v2"]=data
    for key in ("records","hints","links"):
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
    key="%s:%s"%(g.seed,g.level_no)
    return all_states.setdefault(key,{"steps":[],"done":False})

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
    return [o for o in placements(g.room) if o["kind"]!="return" or st["done"]]

def candidates(g):
    if not active(g) or g.player.dead or g.amb_active is not None or g.room.active_doors:return []
    p=g.player;out=[]
    for o in available(g):
        if abs(p.cx-o["x"])<=38 and abs(p.cy-o["y"]+24)<=48:
            out.append((abs(p.cx-o["x"])+2,"mystery",o))
    return out

def label(g,o):
    name,symbols,rule,*_=MYSTERIES[g.level_no]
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

def activate(g,o):
    if not active(g) or o not in available(g) or g.room.active_doors or g.amb_active is not None:return
    st=state(g);name,symbols,rule,answer,clue,lore,npc,color=MYSTERIES[g.level_no]
    if o["kind"]=="clue":
        g.show_msg(lore if st["done"] else clue,6)
        return
    if o["kind"]=="return":
        spot=return_spot(g.room,g.player)
        if spot is None:g.show_msg("Segueix el passadís fins a l’entrada.",3);return
        p=g.player;p.x,p.y=spot;p.vx=p.vy=0;p.last_safe=spot
        g.update_camera(0,snap=True);g.show_msg("Has tornat al passadís secret.",3)
        return
    if st["done"]:g.show_msg(lore,5);return
    st["steps"],solved,wrong=advance(rule,answer,st["steps"],o["number"])
    if solved:
        st["done"]=True
        new,links=complete(g.meta,g.level_no)
        g.save_meta();g.sfx.play("pickup")
        g.show_msg("Record recuperat"+(" · +1 fragment" if new else "")+(" · Connexió a la crònica" if links else ""),5)
    else:
        g.show_msg("El segell es reinicia. Torna a llegir la pista." if wrong else "El mecanisme respon.",3)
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

def draw(g,cam):
    if not active(g):return
    import pygame
    s=g.screen;color=MYSTERIES[g.level_no][-1];st=state(g)
    # A few carved pixels in the original cracked wall, not a floating waypoint.
    for secret in g.room.secrets:
        if not secret["found"]:
            tx,ty=secret["mouth"];x=int(tx*TILE+TILE/2-cam[0]);y=int((ty-1)*TILE-cam[1])
            if s.get_rect().collidepoint(x,y):
                pygame.draw.rect(s,tuple(c//2 for c in color),(x-3,y-3,6,6),1)
    for o in available(g):
        x=int(o["x"]-cam[0]);y=int(o["y"]-cam[1])
        if not -32<x<s.get_width()+32 or not -64<y<s.get_height()+64:continue
        kind=o["kind"];i=o["number"]
        light=color if st["done"] or i in st["steps"] else tuple(int(c*.65) for c in color)
        # Pixel-aligned stone plinths, palette keyed to the existing biome.
        if kind=="clue":
            pygame.draw.rect(s,(36,34,42),(x-14,y-54,28,54))
            pygame.draw.rect(s,light,(x-12,y-52,24,46),2)
            for k in range(3):glyph(s,x,y-42+k*13,k,light)
        elif kind=="stone":
            pygame.draw.rect(s,(38,36,45),(x-14,y-29,28,29))
            pygame.draw.rect(s,(75,70,78),(x-17,y-5,34,5))
            pygame.draw.rect(s,light,(x-12,y-27,24,22),2)
            glyph(s,x,y-16,i,light)
        else:
            pygame.draw.rect(s,(45,41,49),(x-15,y-40,30,40),2)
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
    records=[i for i in a["records"] if type(i) is int and 0<=i<len(MYSTERIES)]
    if not records:g.draw_text("Encara no has recuperat cap record secret.",g.f,muted,W//2,210,center=True)
    for j,i in enumerate(records[:8]):
        y=105+j*42
        g.draw_text(MYSTERIES[i][0],g.f,gold,48,y)
        g.draw_text(MYSTERIES[i][5],g.f_small,ink,48,y+21)
    links=[LINK_TEXT[i] for i in a["links"] if type(i) is int and 0<=i<len(LINK_TEXT)]
    if links:g.draw_text(links[-1],g.f_small,gold,W//2,452,center=True)
    g.draw_text("← / → Canviar pestanya · Esc Tornar",g.f_small,muted,W//2,H-52,center=True)
