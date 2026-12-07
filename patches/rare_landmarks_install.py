"""Install the rare landmarks after the established encounter context layer."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("rare_landmarks.py"),root/"rare_landmarks.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def game(s):
    # At module completion, all circular imports and previous installers have resolved.
    return s+"\nfrom . import rare_landmarks as _rare_landmarks\n_rare_landmarks.install()\n"
def journal(s):
    s=rep(s,'g.journal_tab=(g.journal_tab+(-1 if inp.pressed("m_left") else 1))%3','g.journal_tab=(g.journal_tab+(-1 if inp.pressed("m_left") else 1))%4')
    return rep(s,"def draw(g):\n    if g.journal_tab==2:","def draw(g):\n    if g.journal_tab==3:\n        from . import rare_landmarks\n        rare_landmarks.journal(g);return\n    if g.journal_tab==2:")
edit("game",game);edit("chronicle_ui",journal)
print("M4: four rare landmarks, full clearance, one potential per expedition, restored records and discovery journal.")
