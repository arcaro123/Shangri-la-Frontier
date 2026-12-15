"""V9/V10: frame-scoped enemy proximity index, preserving native update order.
Only queries inside the existing AI loop use the index. Position changes
are recorded after each native update; outside the loop use the old list.
"""
from math import floor
CELL=192
class Neighbors:
    def __init__(self,source):
        self.source=source
        self.bins={};self.positions={};self.order={}
        self.examined=0
        for i,e in enumerate(source):
            self.order[id(e)]=i;self.move(e)
    def move(self,e):
        key=id(e);cell=(floor(e.cx/CELL),floor(e.cy/CELL))
        old=self.positions.get(key)
        if old==cell:return
        if old is not None:
            bucket=self.bins[old];bucket.pop(key,None)
            if not bucket:del self.bins[old]
        self.bins.setdefault(cell,{})[key]=e
        self.positions[key]=cell
    def nearby(self,x,y,rx,ry):
        found=[]
        for xx in range(floor((x-rx)/CELL),floor((x+rx)/CELL)+1):
            for yy in range(floor((y-ry)/CELL),floor((y+ry)/CELL)+1):
                found.extend(self.bins.get((xx,yy),{}).values())
        self.examined+=len(found)
        # Match the original enumeration order and exact coordinate test.
        return sorted((e for e in found if abs(e.cx-x)<=rx and abs(e.cy-y)<=ry),
                      key=lambda e:self.order[id(e)])

def candidates(g,e,rx,ry,default):
    index=getattr(g,"_vortex_ai_index",None)
    if index is None or index.source is not getattr(g,"_enemy_ai_active",None):
        return default
    return index.nearby(e.cx,e.cy,rx,ry)

def ordered(g,active):
    # For very small active sets, a scan is cheaper than an index.
    source=g._enemy_ai_active
    if len(source)<12:
        yield from active;return
    index=Neighbors(source)
    g._vortex_ai_index=index
    try:
        for e in active:
            yield e
            index.move(e)
    finally:
        g._vortex_ai_index=None
