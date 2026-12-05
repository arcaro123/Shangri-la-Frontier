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
def read(path):
    current=valid(path)
    if current is not None:return current
    old=valid(backup(path))
    if old is not None:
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
        if previous is not None and (path.name!="savegame_arquitectura.json" or previous.get("run_id")==data.get("run_id")):
            old_write(backup(path),previous)
        elif previous is not None and path.name=="savegame_arquitectura.json":
            old_remove(backup(path))
        old_write(path,data)
        if sys.platform=="emscripten":
            store(path.name,json.dumps(data,ensure_ascii=False,separators=(",",":"),allow_nan=False))
    def remove(path):
        old_remove(path);old_remove(backup(path))
    def restore(directory):
        if sys.platform!="emscripten":return
        import platform
        # Each key is independent: a malformed meta file cannot prevent a run
        # or settings from being recovered.
        for name in ("meta.json","settings.json","savegame_arquitectura.json"):
            for key in (name,name+".previous"):
                try:
                    raw=platform.window.localStorage.getItem("slf-v12:"+key)
                    if raw is not None:
                        raw=str(raw);decode(raw)
                        (directory/key).write_text(raw,encoding="utf-8")
                except Exception as e:LOG.warning("No s’ha restaurat %s: %s",key,e)
    P.write_json=write;P.remove_save=remove;P.restore_browser_files=restore;P.read_json=read
