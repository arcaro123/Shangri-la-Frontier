"""Patch extracted game sources, preserving save format and interaction positions."""
from pathlib import Path
import ast,sys,shutil
root=Path(sys.argv[1])/"deepcells"
shutil.copyfile(Path(__file__).with_name("ui_polish.py"),root/"ui_polish.py")
def edit(name,fn):
    p=root/(name+".py");s=p.read_text(encoding="utf-8");s=fn(s);ast.parse(s);p.write_text(s,encoding="utf-8")
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a))
    return s.replace(a,b,1)
def method(s,name,code,cls=None):
    a=ast.parse(s)
    scope=a.body if cls is None else next(n.body for n in a.body if isinstance(n,ast.ClassDef) and n.name==cls)
    n=next(n for n in scope if isinstance(n,ast.FunctionDef) and n.name==name)
    lines=s.splitlines(keepends=True)
    return "".join(lines[:n.lineno-1])+code.rstrip()+"\n"+"".join(lines[n.end_lineno:])
def body(s):
    a=ast.parse(s);cls=next(n.name for n in a.body if isinstance(n,ast.ClassDef) and any(isinstance(m,ast.FunctionDef) and m.name=="move" for m in n.body))
    s=method(s,"move",MOVE,cls)
    return rep(s,'super().__init__(x, yb, key, 54, 74, 150)','super().__init__(x, yb, key, 78, 106, 150)')
MOVE="    def move(self, dt, room, drop=False):\n        # Sweep in small increments, so even a late frame cannot cross a tile.\n        # Resolve against the closest face, not the first tile in iteration order.\n        eps=0.01\n        def cells(x,y):\n            return ((tx,ty) for ty in range(math.floor(y/TILE),math.floor((y+self.h-eps)/TILE)+1)\n                    for tx in range(math.floor(x/TILE),math.floor((x+self.w-eps)/TILE)+1))\n        def solids(x,y):\n            return [(tx,ty) for tx,ty in cells(x,y) if room.is_solid(tx,ty)]\n        def clear(x,y):\n            return not any(room.is_solid(tx,ty) for tx,ty in cells(x,y))\n        # Recover an already embedded actor from an old save or closing door.\n        if not clear(self.x,self.y):\n            old=getattr(self,\"_safe_body_position\",None)\n            if old and old[0] is room and abs(old[1]-self.x)+abs(old[2]-self.y)<TILE*3 and clear(old[1],old[2]):\n                self.x,self.y=old[1],old[2]\n            else:\n                found=False\n                for d in range(1,TILE*2+1):\n                    for xx,yy in ((self.x,self.y-d),(self.x-d,self.y),(self.x+d,self.y),(self.x,self.y+d)):\n                        if clear(xx,yy):\n                            self.x,self.y=xx,yy;found=True;break\n                    if found:break\n            self.vx=self.vy=0\n        self.hit_wall=0\n        self.hit_ceiling=False\n        grounded=self.on_ground\n        self.on_ground=False\n        steps=max(1,int(math.ceil(max(abs(self.vx*dt),abs(self.vy*dt))/(TILE/4))))\n        step=dt/steps\n        for _ in range(steps):\n            dx=self.vx*step\n            if dx and not self.hit_wall:\n                nx=self.x+dx\n                hit=solids(nx,self.y)\n                if hit and grounded and getattr(self,\"step_up\",False):\n                    ny=min(ty for tx,ty in hit)*TILE-self.h\n                    if 0<self.y-ny<=TILE+.5 and clear(nx,ny):\n                        self.y=ny\n                        hit=[]\n                if hit:\n                    self.x=min(tx*TILE-self.w for tx,ty in hit) if dx>0 else max((tx+1)*TILE for tx,ty in hit)\n                    self.hit_wall=1 if dx>0 else -1\n                else:self.x=nx\n            dy=self.vy*step\n            if dy:\n                ny=self.y+dy\n                hit=solids(self.x,ny)\n                if dy>0:\n                    tops=[ty*TILE for tx,ty in hit]\n                    if not drop and not getattr(self,\"flying\",False):\n                        for tx,ty in cells(self.x,ny):\n                            if room.tile(tx,ty)==\"=\" and self.y+self.h<=ty*TILE+2 and ny+self.h>=ty*TILE:\n                                tops.append(ty*TILE)\n                    if tops:\n                        self.y=min(tops)-self.h\n                        self.vy=0\n                        self.on_ground=grounded=True\n                    else:\n                        self.y=ny\n                        grounded=False\n                        self.on_ground=False\n                elif hit:\n                    self.y=max((ty+1)*TILE for tx,ty in hit)\n                    self.vy=0\n                    self.hit_ceiling=True\n                else:\n                    self.y=ny\n                    grounded=False\n                    self.on_ground=False\n        if self.vy>=0 and not self.hit_ceiling:\n            # Touching an edge is allowed; a one-pixel support probe keeps\n            # standing actors grounded without allowing upward platform hits.\n            below=self.y+self.h\n            ty=math.floor((below+eps)/TILE)\n            if abs(below-ty*TILE)<.05:\n                self.on_ground=any(room.is_solid(tx,ty) or (not drop and not getattr(self,\"flying\",False) and room.tile(tx,ty)==\"=\")\n                    for tx in range(math.floor(self.x/TILE),math.floor((self.x+self.w-eps)/TILE)+1))\n        if clear(self.x,self.y):\n            self._safe_body_position=(room,self.x,self.y)\n        else:\n            old=getattr(self,\"_safe_body_position\",None)\n            if old and old[0] is room and clear(old[1],old[2]):\n                self.x,self.y=old[1],old[2];self.vx=self.vy=0\n"
edit("entities",body)
def scale_profiles(s):
    s=rep(s,"'Golem':(92,105,120)","'Golem':(100,114,132)")
    # Small goblins, with a visibly heavier charger; giants remain unchanged.
    s=rep(s,"'Walker':(68,78,88)","'Walker':(64,68,74)")
    s=rep(s,"'Archer':(70,80,92)","'Archer':(64,69,75)")
    s=rep(s,"'Charger':(85,99,112)","'Charger':(74,80,86)")
    return s
edit("enemy_scale",scale_profiles)
def sprite_cache(s):
    s=rep(s,"    r = int(radius // 4 * 4)\n    c = tuple(min(255, round(v * strength / 4) * 4) for v in color)",
      """    low=getattr(__import__(__name__,fromlist=["_web_low_detail"]),"_web_low_detail",False)
    quantum=8 if low else 4
    cq=16 if low else 8
    r=max(4,int(radius//quantum*quantum))
    c=tuple(max(0,min(255,round(v*strength/cq)*cq)) for v in color)""")
    # Avoid a costly module lookup in the per-light hot path.
    s=s.replace('getattr(__import__(__name__,fromlist=["_web_low_detail"]),"_web_low_detail",False)','globals().get("_web_low_detail",False)')
    s=rep(s,"        if len(_glow_cache) > 400:\n            _glow_cache.clear()",
        """        if len(_glow_cache) >= 160:
            _glow_cache.pop(next(iter(_glow_cache)))""")
    s=rep(s,"    if surf is _light_target and len(_lights) < 500:",
        "    if surf is _light_target and radius >= (28 if low else 12) and len(_lights) < (48 if low else 100):")
    s=rep(s,"        _wrot[key] = rot","        if len(_wrot)>=640:_wrot.pop(next(iter(_wrot)))\n        _wrot[key] = rot")
    return s
edit("sprites",sprite_cache)
def game(s):
    # Rendering optimisations do not modify game speed, timers or hitboxes.
    s=rep(s,"        SPR.set_light_target(self.world)","        SPR._web_low_detail=getattr(self,\"_web_low_detail\",False)\n        SPR.set_light_target(self.world)")
    s=rep(s,"        for i in range(3):\n            px = ((i * 280 + t * (6 + 3 * i) - cam[0] * .22)","        for i in range(1 if getattr(self,\"_web_low_detail\",False) else 3):\n            px = ((i * 280 + t * (6 + 3 * i) - cam[0] * .22)")
    s=rep(s,"        for a in self.amb:\n            x, y = a[0], a[1]","        for a in self.amb[::2] if getattr(self,\"_web_low_detail\",False) else self.amb:\n            x, y = a[0], a[1]")
    s=rep(s,'        if self.opts["bloom"]:\n            b = self.bloom_src','        if self.opts["bloom"] and not getattr(self,"_web_low_detail",False):\n            b = self.bloom_src')
    s=rep(s,"            for (x, y, col, rad, st) in lights:\n                SPR.glow(lm, x, y, col, rad * 1.15, min(1.0, st * 1.8))\n            s.blit(lm, (0, 0), special_flags=pygame.BLEND_RGB_MULT)",
       """            if getattr(self,"_web_low_detail",False):
                small=getattr(self,"_small_lightmap",None)
                if small is None:
                    small=self._small_lightmap=pygame.Surface((VW//2,VH//2),0,lm)
                small.fill(tuple(int(v) for v in self.amb_cur))
                for x,y,col,rad,st in lights:
                    SPR.glow(small,x/2,y/2,col,rad*.575,min(1.,st*1.8))
                pygame.transform.scale(small,(VW,VH),lm)
            else:
                for x,y,col,rad,st in lights:
                    SPR.glow(lm,x,y,col,rad*1.15,min(1.,st*1.8))
            s.blit(lm,(0,0),special_flags=pygame.BLEND_RGB_MULT)""")
    # Keep HUD spacing and all existing game rules / buttons.
    start=s.index('        s.blit(SPR.load("ui_portrait.png"), (10, 6))',s.index("    def draw_hud("))
    end=s.index('        fl, fe =',start)
    s=s[:start]+'''        from . import ui_polish
        bx,by,bw,bh=76,14,270,22
        ui_polish.health(self,bx,by,bw,bh)
'''+s[end:]
    s=method(s,"draw_scrolls",'''    def draw_scrolls(self):
        from . import ui_polish
        ui_polish.scrolls(self)''',"Game")
    return s
edit("game",game)
def sanctuary(s):
    return rep(s,"        if key in STATIONS:\n            if abs(g.player.cx-x)<130:",
        '''        if key in STATIONS:
            if key in ("forge","paths"):
                from . import ui_polish
                ui_polish.station(g,key,px,py)
            if abs(g.player.cx-x)<130:''')
edit("sanctuary",sanctuary)
def tree(s):
    s=rep(s,"from . import memories","from . import memories, ui_polish")
    s=method(s,"background",'''def background():
    return ui_polish.tree_background()''')
    s=method(s,"medallion",'''def medallion(s, node, pos, state, selected):
    x,y=pos
    col=TEAL if state=='Gravat' else GOLD if state=='Disponible' else IRON
    ui_polish.node(s,x,y,col,selected,state=='Gravat')
    glyph(s,node.effect,x,y,col,3)''')
    s=method(s,"button",'''def button(g, rect, label, enabled=True):
    ui_polish.button(g.screen,rect,enabled)
    text(g,label,(rect.centerx,rect.centery-7),IVORY if enabled else MIST,center=True)''')
    s=rep(s,"        hero = sprites.goblin('goblin_player',100).get(0,0)","        hero = ui_polish.hero_frame(132)")
    return s
edit("tree_ui",tree)
print("Swept collision, equal golem scale, adaptive lights, forge and altar, scroll UI, portrait and health applied.")
