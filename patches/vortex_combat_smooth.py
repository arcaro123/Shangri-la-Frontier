"""Combat responsiveness: pre-decode immutable art before the run.
No artificial hit pause, bounded path jobs, no change to authored poses,
collisions, hitboxes, damage, loot or cooldown definitions.
"""
from pathlib import Path
from . import sprites as SPR

WARM_BUDGET=32*1024*1024

def warm_plan():
    from . import pixel_enemies as PX, player_attack_art as PA
    from .weapons import WEAPONS
    paths=[]
    # Prioritize the player's action clips and the first appearance of
    # attack, hurt, special and death states for the approved roster.
    for name in sorted({PA.clip_name(w) for w in WEAPONS if PA.clip_name(w)}):
        path="pixel/player_atac_"+name+".png"
        if (SPR.ASSETS/path).is_file():paths.append(path)
    for role in ("attack","hurt","special","death","roll","heal","light","heavy"):
        for name in sorted(set(PX.SPECIES.values())|{"player"}):
            if role in PX.INDEX.get(name,{}):
                path="pixel/%s_%s.png"%(name,role)
                if (SPR.ASSETS/path).is_file():paths.append(path)
    return tuple(dict.fromkeys(paths))

def png_bytes(path):
    # PNG IHDR provides dimensions before decoding; bound decoded memory.
    with path.open("rb") as f:header=f.read(24)
    if len(header)!=24 or header[:8]!=b"\x89PNG\r\n\x1a\n":return 0
    w=int.from_bytes(header[16:20],"big");h=int.from_bytes(header[20:24],"big")
    return w*h*4

def warm_jobs(budget=WARM_BUDGET):
    """One bounded atlas per yield. Loading screen drives this cooperatively.
    Reuses the native load/strip caches rather than a second sprite store.
    Oversize or absent optional clips are left to their native fallback.
    """
    used=0
    for name in warm_plan():
        size=png_bytes(SPR.ASSETS/name)
        if not size or used+size>budget:continue
        SPR.strip(name,128)
        used+=size
        yield name,used

def impact_zoom(g,real,w,h):
    """Reuse a few fixed-size scratch surfaces for zoom feedback.
    In adaptive medium/low detail keep native camera shake but omit
    the costly extra full-screen zoom. Full-quality keeps visual punch."""
    from .performance import present_world,ByteCache
    import pygame
    if getattr(g,"_perf_level",0)>0:
        present_world(g,real)
        return
    q=max(1,min(5,round(g.punch*100)))
    size=(int(w*(1+q*.01)),int(h*(1+q*.01)))
    cache=getattr(g,"_combat_zoom_cache",None)
    if cache is None:
        cache=g._combat_zoom_cache=ByteCache(12*1024*1024,5)
    key=(size,g.world.get_masks(),g.world.get_bitsize())
    target=cache.get(key)
    if target is None:
        target=pygame.Surface(size,0,g.world);cache[key]=target
    pygame.transform.scale(g.world,size,target)
    real.blit(target,(-(size[0]-w)//2,-(size[1]-h)//2))
