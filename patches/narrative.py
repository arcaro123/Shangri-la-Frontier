"""Narrative consequences. Existing saves, services and Ascension remain authoritative."""
from . import chronicle, longquest, memories as MEM
from . import exploration as EX

def encounter_memory(meta):
    from . import encounter_context
    return encounter_context.memory(meta)

# A resolution is a deliberate decision, not a reward granted by simply opening a menu.
MISSIONS={
 "iora":("mapes","El mapa compartit", "Ara coneixem camins que no surten als mapes. Què en fem?",
         ("Compartir els camins amb els viatgers","Custodiar les rutes a l’arxiu"),
         ("Els viatgers tindran camins segurs.","L’arxiu protegirà els camins delicats.")),
 "bram":("refugi","Les portes del refugi","Hem restaurat les sales. A qui les dedicarem?",
         ("Obrir les sales als nous habitants","Conservar les sales per als testimonis"),
         ("Hi haurà lloc per a qui arribi.","Les sales conservaran els records.")),
 "orun":("arxiu","Els noms oblidats","Els testimonis ens expliquen qui vivia aquí. Com els conservem?",
         ("Compartir les històries amb el refugi","Preservar els originals a l’arxiu"),
         ("Els noms tornaran a les converses.","Els testimonis quedaran protegits.")),
 "luma":("fonts","Les fonts del regne","La xarxa de fonts torna a respirar. Quina feina ens queda?",
         ("Fer arribar l’aigua als caminants","Protegir els brolladors antics"),
         ("Les fonts donaran vida als viatgers.","Conservarem l’aigua i els seus records.")),
 "neri":("jurament","Un nou jurament","Els testimonis dels guardians ens han fet pensar en el futur del refugi.",
         ("Dedicar el jurament als habitants","Dedicar el jurament a la memòria"),
         ("La prioritat serà la gent del refugi.","La prioritat serà conservar la veritat.")),
}
ENDINGS={
 "main":("VICTÒRIA · LA SEGONA ALBA",("El Rei Podrit ha perdut el seu darrer poder.","La sortida és oberta. El refugi i nous reptes t’esperen.")),
 "alternative":("EL REFUGI OBERT",("Les portes del santuari s’obren als caminants.","Els habitants construeixen un futur a partir dels camins compartits.")),
 "secret":("LA MEMÒRIA DEL REGNE",("Els testimonis preservats expliquen la caiguda del regne.","Els noms oblidats tornen a ocupar les pàgines de l’arxiu.")),
 "complete":("EL LLEGAT DELS CAMINANTS",("Els vuit records i els tres custodis han revelat la història.","El refugi conserva la memòria i obre un futur als seus habitants.")),
}
def state(meta):
    data=longquest.state(meta).setdefault("narrative_v3",{})
    if not isinstance(data,dict):
        data={};longquest.state(meta)["narrative_v3"]=data
    for k,v in (("choices",{}),("heard",{}),("endings",[]),("runs",{}),("revisions",{})):
        if not isinstance(data.get(k),type(v)):data[k]=v
    return data

def eligible(meta,key):
    if key not in MISSIONS:return False
    a=EX.archive(meta);e=encounter_memory(meta)
    return {
        "iora":len(set(a["records"]))>=2,
        "bram":meta.get("restoration",0)>=2,
        "orun":len(a["links"])>=2 and meta.get("restoration",0)>=2,
        "luma":bool(e.get("spring_restored")) and meta.get("restoration",0)>=1,
        "neri":len(set(a["guardians"]))>=2,
    }[key]

def available(g,key):
    if not g.in_hub or not eligible(g.meta,key) or MEM.record(g,key).get("trust",0)<0:return False
    s=state(g.meta);id=MISSIONS[key][0]
    return id not in s["choices"] or (bool(s["endings"]) and s["revisions"].get(id)!=len(s["runs"]))

def decide(meta,key,choice):
    if key not in MISSIONS or choice not in ("share","preserve") or not eligible(meta,key):return False
    id=MISSIONS[key][0];s=state(meta)
    previous=s["choices"].get(id)
    if previous==choice or (previous is not None and (not s["endings"] or s["revisions"].get(id)==len(s["runs"]))):return False
    s["choices"][id]=choice
    s["revisions"][id]=len(s["runs"])
    r=meta.setdefault("npc_memory",{}).setdefault(key,{"visits":0,"choice":"","migrated":True})
    if previous is None:r["trust"]=min(10,r.get("trust",0)+2)
    chronicle.note(meta,"narrative",id+":"+choice)
    return True

def consequence(meta,key):
    if key not in MISSIONS:return None
    mission=MISSIONS[key];choice=state(meta)["choices"].get(mission[0])
    if choice not in ("share","preserve"):return None
    return mission[4][0 if choice=="share" else 1]

def ending(meta):
    s=state(meta);choices=s["choices"];a=EX.archive(meta);e=encounter_memory(meta)
    share=sum(v=="share" for v in choices.values());preserve=sum(v=="preserve" for v in choices.values())
    if (set(range(8))<=set(a["records"]) and set(range(3))<=set(a["links"]) and {1,4,7}<=set(a["guardians"])
        and meta.get("restoration",0)>=3 and e.get("spring_restored") and len(e["memorials"])>=2
        and len(choices)==len(MISSIONS) and share>=2 and preserve>=2):return "complete"
    if preserve>=2 and len(a["links"])>=2 and len(e["memorials"])>=1:return "secret"
    if share>=2 and meta.get("restoration",0)>=2 and e["deliveries"]:return "alternative"
    return "main"

def record_win(meta,run_id):
    s=state(meta);rid=str(run_id)
    if rid in s["runs"]:return s["runs"][rid]
    result=ending(meta);s["runs"][rid]=result
    if len(s["runs"])>40:del s["runs"][next(iter(s["runs"]))]
    if result not in s["endings"]:s["endings"].append(result)
    chronicle.note(meta,"ending",result)
    return result

def options(g,key,old):
    opts=list(old)
    # Option 4 stays the original personal dialogue; option 5 is separate.
    if available(g,key) and len(opts)==4:opts.append("Parlar: "+MISSIONS[key][1])
    return opts

def intro(g,key,lines):
    if key in ("guide","paths","forge"):return lines
    r=MEM.record(g,key);heard=state(g.meta)["heard"].setdefault(key,[])
    if not isinstance(heard,list):heard=[];state(g.meta)["heard"][key]=heard
    # Keep the greeting and fresh advice, suppress repeated long expositions.
    result=list(lines[:1])
    for line in lines[1:]:
        if line not in heard:
            result.append(line);heard.append(line)
    response=consequence(g.meta,key)
    if response and response not in heard:
        result.append(response);heard.append(response)
    if available(g,key):
        hint="Quan tinguis un moment, hem de parlar de "+MISSIONS[key][1].lower()+"."
        if hint not in heard:result.append(hint);heard.append(hint)
    del heard[:-48]
    g.save_meta()
    return result

def start(g,key):
    if not available(g,key):return False
    g.dialog_choice=MISSIONS[key][1]
    g.dialog=[key,0,[MISSIONS[key][2]]];g.dialog_response="narrative";g.mode="dialog"
    return True

def response_options(g,key):
    return [(1,MISSIONS[key][3][0]),(2,"Parlar-ne més endavant"),(3,MISSIONS[key][3][1])]

def respond(g,key):
    inp=g.inp
    if inp.pressed("buy2") or inp.pressed("interact") or inp.pressed("pause"):
        g.mode="play";g.dialog=None;return
    for number,choice in ((1,"share"),(3,"preserve")):
        if inp.pressed("buy"+str(number)):
            if available(g,key) and decide(g.meta,key,choice):
                g.save_meta();g.dialog_choice=MISSIONS[key][3][0 if choice=="share" else 1]
                g.dialog=[key,0,[consequence(g.meta,key)]];g.dialog_response="final"
            else:g.mode="play";g.dialog=None
            return

def draw_hub(g,cam):
    # Physical emblems near the associated residents, no new collision geometry.
    if not g.in_hub:return
    import pygame as p
    s=g.screen;choices=state(g.meta)["choices"]
    for key,x,y in g.npcs:
        if key not in MISSIONS:continue
        choice=choices.get(MISSIONS[key][0])
        if not choice:continue
        sx,sy=int(x-cam[0]),int(y-cam[1])
        if not -40<sx<s.get_width()+40:continue
        c=(132,187,154) if choice=="share" else (196,169,112)
        p.draw.rect(s,(48,39,35),(sx-37,sy-62,19,43))
        p.draw.rect(s,c,(sx-35,sy-60,15,37),1)
        if choice=="share":
            p.draw.line(s,c,(sx-32,sy-43),(sx-23,sy-43),2)
            p.draw.line(s,c,(sx-28,sy-48),(sx-28,sy-38),2)
        else:
            p.draw.rect(s,c,(sx-32,sy-48,9,12),1)
            p.draw.line(s,c,(sx-28,sy-48),(sx-28,sy-36))
        p.draw.rect(s,(108,81,56),(sx-39,sy-64,23,3))

def install(Game):
    # Install after Ascension: preserve its one-time fall scene and original main epilogue.
    old_finish=Game.record_expedition;old_win=Game.draw_win
    def finish(g,result):
        value=old_finish(g,result)
        if result=="win" and g.level_no>=0:
            record_win(g.meta,g.run_id);g.save_meta()
        return value
    def win(g):
        result=state(g.meta)["runs"].get(str(g.run_id),"main")
        if result=="main" or result not in ENDINGS:return old_win(g)
        from . import release_polish as RP
        RP.epilogue(g,*ENDINGS[result])
    Game.record_expedition=finish;Game.draw_win=win
