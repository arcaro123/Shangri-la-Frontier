"""Install the second act after the current release patches; fail on mismatched anchors."""
from pathlib import Path
import ast,shutil,sys
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("ascension.py"),root/"ascension.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def progression(s):
    s=rep(s,"def state(meta, book, index):",'''def effective_cost(meta,book,index):
    books=meta.get("longquest",{}).get("ascension_training_books",[])
    return 0 if book in books else nodes(book)[index].cost

def state(meta, book, index):''')
    s=rep(s,"if meta['fragments'] < node.cost:","if meta['fragments'] < effective_cost(meta,book,index):")
    s=rep(s,"game.meta['fragments'] -= node.cost","game.meta['fragments'] -= effective_cost(game.meta,book,index)")
    return s
edit("progression",progression)
def tree(s):
    s=rep(s,'        for i,label in enumerate((\'Vitalitat · +20 de vida\',\'Força · +15% de dany\',\'Reserva · +1 flascó\')):', '''        from .ascension import rite_label
        for i,label in enumerate(('Vitalitat · +20 de vida','Força · +15% de dany','Reserva · +1 flascó')):''')
    s=rep(s,'f"{i+1}. {label}  /  {max(20,g.upgrade_cost(i+1))} cèl·lules"','f"{i+1}. {label}  /  {rite_label(g,i+1)}"')
    s=rep(s,"Escull un camí per a l’expedició actual.","Completa els tres camins durant l’expedició.")
    s=rep(s,"{node.cost} fragments","{pg.effective_cost(g.meta,book,i)} fragments")
    return s
edit("tree_ui",tree)
edit("game",lambda s:s+"\n# Second act extension installed last, after all existing systems.\nfrom .ascension import install as _install_ascension\n_install_ascension(Game)\n")
print("Ascension installed: browser-safe saves, two-act ending, training, difficulty and variants.")
