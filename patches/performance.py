"""Phase 1: bounded rendering caches, stable frame telemetry and adaptive detail."""
from collections import OrderedDict, deque
import time, math

class ByteCache:
    """LRU with both memory and entry limits; never flush an entire hot cache."""
    def __init__(self, budget, limit=1024):
        self.budget=budget
        self.limit=limit
        self.data=OrderedDict()
        self.bytes=0
        self.hits=self.misses=0

    def get(self,key,default=None):
        item=self.data.get(key)
        if item is None:
            self.misses+=1
            return default
        self.data.move_to_end(key)
        self.hits+=1
        return item[0]

    def __setitem__(self,key,value):
        size=value.get_pitch()*value.get_height()
        if size>self.budget:return
        old=self.data.pop(key,None)
        if old is not None:self.bytes-=old[1]
        while self.data and (self.bytes+size>self.budget or len(self.data)>=self.limit):
            _,(_,n)=self.data.popitem(last=False)
            self.bytes-=n
        self.data[key]=(value,size)
        self.bytes+=size

    def __len__(self):return len(self.data)
    def clear(self):
        self.data.clear()
        self.bytes=0

class FrameMonitor:
    def __init__(self):
        self.samples=deque(maxlen=120)
        self.cpu=0.0
        self.interval=1/60
        self.level=0
        self.bad=0.
        self.good=0.
        self.late=0.
    def record(self,elapsed,cost):
        if elapsed<=0:return
        # Ignore tab suspension when choosing graphical quality.
        if elapsed>.25:
            self.bad=self.good=self.late=0.
            return
        self.samples.append((elapsed,cost))
        self.interval=.93*self.interval+.07*elapsed
        self.cpu=.93*self.cpu+.07*cost
        # Sustained expensive frames should lower decorative quality sooner
        # than the former slow EMA-only threshold. A single stall is ignored.
        self.late=max(0.,min(.6,self.late+(elapsed if cost>.018 and elapsed>.024 else -elapsed*.75)))
        if self.cpu>.017 or self.interval>.026:
            self.bad+=elapsed;self.good=0.
        elif self.cpu<.011 and self.interval<.020:
            self.good+=elapsed;self.bad=0.
        else:
            self.bad=max(0.,self.bad-elapsed);self.good=0.
        if (self.bad>.45 or self.late>.28) and self.level<2:
            self.level+=1;self.bad=self.late=0.
        if self.good>3.0 and self.level>0:
            self.level-=1;self.good=0.
    @property
    def fps(self):return 1/max(.001,self.interval)
    @property
    def p95(self):
        if not self.samples:return 0.
        x=sorted(v[0] for v in self.samples)
        return 1000*x[math.ceil(.95*len(x))-1]

def overlay(g):
    import pygame
    m=getattr(g,"_frame_monitor",None)
    if m is None:return
    g.screen.fill((13,20,29),(12,101,244,48))
    g.draw_text("FPS %d  ·  CPU %.1f ms"%(round(m.fps),m.cpu*1000),g.f_small,(220,239,215),18,107,shadow=False)
    g.draw_text("P95 %.1f ms  ·  Qualitat %s"%(m.p95,("Alta","Adaptativa","Baixa")[m.level]),g.f_small,(212,200,163),18,128,shadow=False)

def present_world(g,target):
    """Use the actual display as scale destination when formats match.
    Fall back to the original reusable buffer for unusual SDL formats.
    No extra display-sized copy in the ordinary browser frame.
    """
    import pygame
    src=g.world;size=target.get_size()
    if (src.get_bitsize()==target.get_bitsize() and src.get_masks()==target.get_masks()
            and src.get_alpha() is None and src.get_colorkey() is None):
        pygame.transform.scale(src,size,target)
        return True
    buf=getattr(g,"_scaled_world",None)
    if buf is None or buf.get_size()!=size or buf.get_masks()!=src.get_masks():
        g._scaled_world=buf=pygame.Surface(size,0,src)
    pygame.transform.scale(src,size,buf)
    target.blit(buf,(0,0))
    return False
