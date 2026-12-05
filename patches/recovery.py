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
    if path.name!="savegame_arquitectura.json":return True
    if "seed" not in data:return False
    required=("seed","weapons","skills","max_hp","max_flasks","cells","cur","dmg_lvl","collected","killed","bosses","bench","playtime")
    return all(k in data for k in required) and type(data["seed"]) is int and isinstance(data["weapons"],list) and len(data["weapons"])>=2 and isinstance(data["skills"],list) and len(data["skills"])>=2 and isinstance(data["bench"],(tuple,list)) and len(data["bench"])==3 and type(data["bench"][0]) is int and 0<=data["bench"][0]<8 and isinstance(data["max_hp"],(int,float)) and 0<data["max_hp"]<1e10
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
