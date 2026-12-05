"""Attach narrative choices to the existing conversation and ending flow."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("narrative.py"),root/"narrative.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def mem(s):
    # Keep original exploration hints, NPC memory, and services.
    s=rep(s,"    return exploration.npc_hint(g,key,lines)","    from . import narrative\n    return narrative.intro(g,key,exploration.npc_hint(g,key,lines))")
    return s
def fracture(s):
    s=rep(s,"from . import npc_life","from . import npc_life\nfrom . import narrative as N")
    s=rep(s,"    response=getattr(g,'dialog_response',False)\n    if i+1<len(lines):","    response=getattr(g,'dialog_response',False)\n    if response=='narrative':\n        N.respond(g,key);return\n    if i+1<len(lines):")
    s=rep(s,"    for n in range(1,len(MEM.options(g,key))+1):\n        if inp.pressed('buy'+str(n)):\n            g.dialog_choice=MEM.options(g,key)[n-1]","    opts=N.options(g,key,MEM.options(g,key))\n    for n in range(1,len(opts)+1):\n        if inp.pressed('buy'+str(n)):\n            if n==5 and N.start(g,key):return\n            g.dialog_choice=opts[n-1]")
    s=rep(s,"    HOME.render_people(g,cam,NPC)","    N.draw_hub(g,cam)\n    HOME.render_people(g,cam,NPC)")
    s=rep(s,"    elif response=='reply':\n        options=[(1,","    elif response=='narrative':\n        options=N.response_options(g,key);hint='1–3: respondre / Esc: sortir'\n    elif response=='reply':\n        options=[(1,")
    s=rep(s,"options=list(enumerate(MEM.options(g,key),1));hint='1–4: respondre / G o Esc: sortir'","options=list(enumerate(N.options(g,key,MEM.options(g,key)),1));hint='1–%d: respondre / G o Esc: sortir'%len(options)")
    s=rep(s,"yy=panel.y+154+(j//2)*32","yy=panel.y+144+(j//2)*27")
    s=rep(s,"(xx-5,yy-3,420,28)","(xx-5,yy-3,420,24)") if s.count("(xx-5,yy-3,420,28)")==1 else s.replace("(xx-5,yy-3,420,28)","(xx-5,yy-3,420,24)")
    return s
def game(s):
    return rep(s,"_install_ascension(Game)","_install_ascension(Game)\nfrom .narrative import install as _install_narrative\n_install_narrative(Game)")
def settings(s):
    return rep(s,'    "buy4": [pygame.K_4],','    "buy4": [pygame.K_4],\n    "buy5": [pygame.K_5],')
edit("memories",mem);edit("fracture",fracture);edit("game",game);edit("settings",settings)
print("Narrative: five linked sanctuary missions, persistent decisions, four epilogues and visual consequences.")
