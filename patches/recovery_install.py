from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("recovery.py"),root/"recovery.py")
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def game(s):
    for name in ("META_FILE","SAVE_FILE","SETTINGS_FILE"):
        anchor='json.loads('+name+'.read_text(encoding="utf-8"))'
        assert anchor in s,anchor
        s=s.replace(anchor,"persistence.read_json("+name+")")
    s=s.replace('("auto","high","low")','("auto","high","medium","low")')
    s=s.replace('or SAVE_FILE.exists()','or SAVE_FILE.exists() or SAVE_FILE.with_name(SAVE_FILE.name+".previous").exists()')
    s+="\nfrom .recovery import install as _install_recovery\n_install_recovery()\n"
    return s
def rp(s):
    s=s.replace('{"high":0,"low":2}','{"high":0,"medium":1,"low":2}')
    s=s.replace('seq=("auto","high","low")','seq=("auto","high","medium","low")').replace('+step)%3];g.save_settings()','+step)%len(seq)];g.save_settings()',1)
    s=s.replace('"high":"Qualitat alta","low"','"high":"Qualitat alta","medium":"Qualitat mitjana","low"')
    return s
def sprites(s):
    anchor="        if len(_xf) > 900:\n            _xf.clear()\n"
    assert anchor in s
    s=s.replace(anchor,"")
    s+="\n_xf=ByteCache(16*1024*1024,900)\n"
    return s
edit("game",game);edit("release_polish",rp);edit("sprites",sprites)
