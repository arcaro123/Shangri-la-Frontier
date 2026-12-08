"""Keep the last valid save generation. Preserve the existing save keys and layout."""
import json,logging,os,sys
from pathlib import Path
from . import persistence as P
LOG=logging.getLogger("shangri.persistence")
def backup(path):return path.with_name(path.name+".previous")
def decode(raw):
    value=json.loads(raw)
    if not isinstance(value,dict):raise ValueError("El desament no és un objecte")
    return value
def valid(path):
    try:return decode(path.read_text(encoding="utf-8"))
    except (OSError,ValueError,TypeError):return None
def usable(path,data):
    if data is None:return False
    # Reject NaN/Infinity, even in otherwise syntactically valid legacy JSON.
    try:json.dumps(data,allow_nan=False)
    except (ValueError,TypeError):return False
    if path.name!="savegame_arquitectura.json":return True
    import math
    from .weapons import WEAPONS,SKILLS
    required=("seed","weapons","skills","max_hp","max_flasks","cells","cur","dmg_lvl","collected","killed","bosses","bench","playtime")
    if not all(k in data for k in required) or type(data["seed"]) is not int:return False
    for key,table in (("weapons",WEAPONS),("skills",SKILLS)):
        vals=data[key]
        if not isinstance(vals,list) or len([v for v in vals if isinstance(v,str) and v in table])<2:return False
    def number(v):return type(v) in (int,float) and math.isfinite(v)
    bench=data["bench"]
    if not isinstance(bench,(list,tuple)) or len(bench)!=3 or type(bench[0]) is not int or not 0<=bench[0]<8 or not all(number(v) for v in bench[1:]):return False
    if not number(data["max_hp"]) or not 0<data["max_hp"]<1e10:return False
    for key in ("max_flasks","cells","playtime"):
        if not number(data[key]) or data[key]<0:return False
    if type(data["max_flasks"]) is not int:return False
    try:int(data["cur"])
    except (ValueError,TypeError,OverflowError):return False
    for key in ("collected","killed","cursed_opened","growth_used"):
        vals=data.get(key,[])
        if not isinstance(vals,list) or any(not isinstance(v,(list,tuple)) or any(not isinstance(a,(str,int,float,bool,type(None))) for a in v) for v in vals):return False
    for key in ("bosses","blessings"):
        vals=data.get(key,[])
        if not isinstance(vals,list) or any(not isinstance(v,(str,int)) for v in vals):return False
    if "scrolls" in data and (not isinstance(data["scrolls"],list) or not all(number(v) for v in data["scrolls"])):return False
    if "talent_timers" in data and (not isinstance(data["talent_timers"],list) or len(data["talent_timers"])!=3 or not all(number(v) for v in data["talent_timers"])):return False
    for key in ("hp","flasks","run_time","run_kills","deaths"):
        if key in data and not number(data[key]):return False
    if "ammo" in data and (not isinstance(data["ammo"],dict) or not all(number(v) for v in data["ammo"].values())):return False
    if "skill_timers" in data and (not isinstance(data["skill_timers"],list) or not all(number(v) for v in data["skill_timers"])):return False
    for key,size in (("drops",4),("loot",4)):
        vals=data.get(key,[])
        if not isinstance(vals,list) or any(not isinstance(v,list) or len(v)!=size for v in vals):return False
    explored=data.get("explored",[])
    if not isinstance(explored,list) or any(not isinstance(v,str) or not v or any(c not in "0123456789abcdefABCDEF" for c in v) for v in explored):return False
    return True
def read(path):
    current=valid(path)
    if usable(path,current):return current
    old=valid(backup(path))
    if usable(path,old):
        LOG.warning("Recuperada la còpia anterior de %s",path.name)
        return old
    raise ValueError("No hi ha cap còpia vàlida de "+path.name)
def store(key,raw):
    if sys.platform!="emscripten":return True
    try:
        import platform
        platform.window.localStorage.setItem("slf-v12:"+key,raw)
        return True
    except Exception as e:
        LOG.warning("Desament web no persistent (%s): %s",key,e)
        return False

def install():
    old_write=P.write_json;old_remove=P.remove_save
    def write(path,data):
        # Validate before touching either generation.
        json.dumps(data,ensure_ascii=False,allow_nan=False)
        previous=valid(path)
        # Keep previous generation only if valid. Never replace a good backup
        # with damaged data. A new expedition must not recover an older run.
        if usable(path,previous) and (path.name!="savegame_arquitectura.json" or previous.get("run_id")==data.get("run_id")):
            old_write(backup(path),previous)
        elif path.name=="savegame_arquitectura.json":
            old=valid(backup(path))
            if old is not None and old.get("run_id")!=data.get("run_id"):old_remove(backup(path))
        old_write(path,data)
        if sys.platform=="emscripten":
            if store(path.name,json.dumps(data,ensure_ascii=False,separators=(",",":"),allow_nan=False)):
                store(path.name+".deleted","false")
    def remove(path):
        old_remove(path);old_remove(backup(path))
        if sys.platform=="emscripten":store(path.name+".deleted","true")
    def restore(directory):
        if sys.platform!="emscripten":return
        import platform
        # Each key is independent: a malformed meta file cannot prevent a run
        # or settings from being recovered.
        for name in ("meta.json","settings.json","savegame_arquitectura.json"):
            try:
                if str(platform.window.localStorage.getItem("slf-v12:"+name+".deleted"))=="true":
                    (directory/name).unlink(missing_ok=True);backup(directory/name).unlink(missing_ok=True);continue
            except Exception as e:LOG.warning("No s’ha pogut comprovar %s: %s",name,e)
            for key in (name,name+".previous"):
                try:
                    raw=platform.window.localStorage.getItem("slf-v12:"+key)
                    if raw is not None:
                        raw=str(raw);decode(raw)
                        (directory/key).write_text(raw,encoding="utf-8")
                except Exception as e:LOG.warning("No s’ha restaurat %s: %s",key,e)
    P.write_json=write;P.remove_save=remove;P.restore_browser_files=restore;P.read_json=read
