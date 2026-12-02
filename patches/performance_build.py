"""Apply phase-one performance changes after existing game patches."""
from pathlib import Path
import sys,ast,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("performance.py"),root/"performance.py")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def edit(name,fn):
    p=root/(name+".py");s=fn(p.read_text(encoding="utf-8"));ast.parse(s);p.write_text(s,encoding="utf-8")
def sprites(s):
    # The source surface itself is part of the key (not its recyclable id).
    # Bounded transformed surfaces retain their source only while cached.
    s=s.replace("key = (id(surf),","key = (surf,").replace("key = (id(img),","key = (img,")
    s=rep(s,'        if len(_fit) > 200:\n            _fit.clear()\n','')
    s=rep(s,'        if len(_glow_cache) >= 160:\n            _glow_cache.pop(next(iter(_glow_cache)))\n','')
    s=rep(s,'        if len(_wrot)>=640:_wrot.pop(next(iter(_wrot)))\n','')
    s=rep(s,'        img = pygame.transform.smoothscale(_glow_base, (r * 2, r * 2))\n        img.fill(c, special_flags=pygame.BLEND_RGB_MULT)',
      '''        base = _glow_shapes.get(r)
        if base is None:
            base=pygame.transform.smoothscale(_glow_base,(r*2,r*2))
            _glow_shapes[r]=base
        img=base.copy()
        img.fill(c,special_flags=pygame.BLEND_RGB_MULT)''')
    s += '''
# Override the legacy unbounded dicts after module definitions, before first use.
from .performance import ByteCache
_glow_shapes=ByteCache(5*1024*1024,24)
_glow_cache=ByteCache(18*1024*1024,192)
_fit=ByteCache(24*1024*1024,180)
_scaled=ByteCache(20*1024*1024,900)
_fade=ByteCache(8*1024*1024,500)
_var=ByteCache(10*1024*1024,500)
_wrot=ByteCache(12*1024*1024,640)
'''
    return s
edit("sprites",sprites)
def game(s):
    # Cache only decorative support lengths, not collision or level state.
    s=rep(s,"        r=self.room; s=self.screen\n        th=THEMES[theme]; base=",
      """        r=self.room; s=self.screen
        support_cache=getattr(self,"_support_cache",None)
        if getattr(self,"_support_room",None) is not r or support_cache is None:
            self._support_room=r
            support_cache=self._support_cache={}
        th=THEMES[theme]; base=""")
    s=rep(s,"                    x=int(tx*TILE+16-cam[0]); y=int(ty*TILE-cam[1]); end=ty+1\n                    while end<r.h-1 and r.tile(tx,end)=='.': end+=1\n                    h=(end-ty)*TILE",
      """                    x=int(tx*TILE+16-cam[0]); y=int(ty*TILE-cam[1])
                    key=(tx,ty)
                    h=support_cache.get(key)
                    if h is None:
                        end=ty+1
                        while end<r.h-1 and r.grid[end][tx]=='.': end+=1
                        h=(end-ty)*TILE
                        support_cache[key]=h""")
    # Full quality still has bloom, but reuse the down/upscale buffers.
    s=rep(s,"            small = pygame.transform.smoothscale(b, (VW // 4, VH // 4))\n            s.blit(pygame.transform.smoothscale(small, (VW, VH)), (0, 0), special_flags=pygame.BLEND_RGB_ADD)",
      """            small=getattr(self,"_bloom_small",None)
            if small is None:
                self._bloom_small=small=pygame.Surface((VW//4,VH//4),0,b)
                self._bloom_large=pygame.Surface((VW,VH),0,b)
            pygame.transform.smoothscale(b,(VW//4,VH//4),small)
            pygame.transform.smoothscale(small,(VW,VH),self._bloom_large)
            s.blit(self._bloom_large,(0,0),special_flags=pygame.BLEND_RGB_ADD)""")
    # Only skip cosmetic animation at the lowest adaptive tier.
    s=rep(s,"            if ambient_detail.draw_prop(self, name, x, y, where, cam, theme):",
      '            if getattr(self,"_perf_level",0)<2 and ambient_detail.draw_prop(self, name, x, y, where, cam, theme):')
    s=rep(s,"            ang = math.sin(t * 1.3 + x * 0.013) * amp",
      '            ang = 0 if getattr(self,"_perf_level",0)>=2 else math.sin(t * 1.3 + x * 0.013) * amp')
    # Hide debug telemetry by default. F3 toggles it, without consuming gameplay input.
    a=ast.parse(s);cl=next(n for n in a.body if isinstance(n,ast.ClassDef) and n.name=="Game")
    fn=next(n for n in cl.body if isinstance(n,ast.FunctionDef) and n.name=="step")
    lines=s.splitlines(keepends=True)
    part="".join(lines[fn.lineno-1:fn.end_lineno])
    part=rep(part,"        for ev in pygame.event.get():","        for ev in pygame.event.get():\n            if ev.type==pygame.KEYDOWN and ev.key==pygame.K_F3:\n                self._show_perf=not getattr(self,\"_show_perf\",False)")
    part=rep(part,"        self.draw()\n        pygame.display.flip()",
      """        self.draw()
        if getattr(self,"_show_perf",False):
            from .performance import overlay
            overlay(self)
        pygame.display.flip()""")
    return "".join(lines[:fn.lineno-1])+part+"".join(lines[fn.end_lineno:])
edit("game",game)
print("Phase 1: bounded LRU surface caches, reusable bloom buffers, cached supports, adaptive decoration and F3 diagnostics.")
