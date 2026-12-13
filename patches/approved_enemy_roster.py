"""Approved enemy roster: ten authored normal species, no unrelated sprite substitutions.
The old spawn tags remain compatibility IDs, not playable enemy types. Map geometry,
checkpoint keys and generation RNG remain unchanged. Actual new instances are the
approved species, with their own AI, movement, collision and animation sheets.
"""
from . import entities as E, bestiary as B, levels, achievements

NORMAL=frozenset(("Skeleton","Archer","Knight","Mage","Golem","Slime","Spider","Flyer","Minotaur","Ogre"))
# Keep the same distribution of ground, ranged, airborne and heavy slots.
# The historical ground slots use medium/small creatures, not huge new bodies.
ALIASES={"Walker":"Skeleton","Charger":"Minotaur","Orc":"Skeleton","Lizard":"Spider",
         "Wolf":"Spider","Myconid":"Slime","Ghost":"Mage","Imp":"Mage",
         "Eye":"Flyer","DarkElf":"Archer"}
BOSSES=frozenset(("CapitaBoss","GolemBoss","SpiderQueen","GhostBoss","BlackKnight","ArchMage","DragonBoss","KingBoss"))
APPROVED=NORMAL|BOSSES

def resolve(cls):
    target=ALIASES.get(cls.__name__)
    return getattr(E,target) if target else cls

def install(Game,cls_table):
    # The geometry generator retains historical slot tags. Changing its pool
    # or RNG sequence would move checkpoints, chests and already defeated IDs.
    for tag,cls in list(cls_table.items()):
        cls_table[tag]=resolve(cls)
    old_spawn=Game.spawn_enemy
    def spawn(g,cls,*a,**kw):
        return old_spawn(g,resolve(cls),*a,**kw)
    Game.spawn_enemy=spawn
    # Preserve retired entries in saves and the historical INDEX for old
    # statistics/tests. The active bestiary contains only the approved roster.
    rows=[]
    for row in B.DATA:
        key=row[0]
        if key not in APPROVED:continue
        if key=="GhostBoss":
            row=(key,"Mag espectral","pixel/mage_idle","Guardians",
                 "Una manifestació arcana de la Fractura.",
                 "Flota, desapareix i reapareix en una altra posició.",
                 "Observa la seva canalització abans que es desplaci.")
        elif key in ("CapitaBoss","GolemBoss","SpiderQueen","BlackKnight","ArchMage"):
            from .full_enemy_animation import BOSS_SHEETS
            row=(*row[:2],"pixel/"+BOSS_SHEETS[key]+"_idle",*row[3:])
        rows.append(row);B.INDEX[key]=row
    B.DATA[:]=rows
    # Retired discoveries never count toward the new completion target.
    # Preserve lifetime kills, earned achievements and guardian records.
    old_values=achievements.values
    def values(meta):
        result=old_values(meta);book=meta.get("bestiary",{})
        result["species"]=sum(bool(book.get(k,{}).get("seen")) for k in APPROVED)
        return result
    achievements.values=values
    achievements.GOALS=tuple((key,title,desc,len(B.DATA) if key=="book" else target,metric)
                             for key,title,desc,target,metric in achievements.GOALS)
    descriptions={
        1:"Esquelets, aranyes i gòlems. Trampes de foc.",
        2:"Llimacs i aranyes. Boira i humitat.",
        3:"Esquelets, aranyes i gòlems glacials.",
        4:"Mags, arquers i gòlems. Emboscades i dards.",
    }
    for n,desc in descriptions.items():
        title,_,color=levels.ROUTE_INFO[n]
        levels.ROUTE_INFO[n]=(title,desc,color)
