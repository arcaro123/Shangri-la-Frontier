"""Browser pointer with scalar bridge and native SDL fallback."""
import sys
import time
import pygame
import platform

_active=False
_xy=(-1,-1)
_held=0
_pressed=0
_last_click={}
_native_pos=pygame.mouse.get_pos
_native_held=pygame.mouse.get_pressed

def active():
    return _active

def position():
    return _xy if _active else _native_pos()

def buttons(num_buttons=3):
    native=_native_held(num_buttons)
    if not _active:return native
    return tuple(bool(_held & (1<<i)) or native[i] for i in range(num_buttons))

def poll():
    global _active,_xy,_held,_pressed
    if sys.platform!="emscripten":return
    _pressed=0
    try:
        bridge=platform.window.shangriPointer
        if not bridge.available() or not bridge.take():
            _active=False;_held=0
            return
        _xy=(int(bridge.getX()),int(bridge.getY()))
        _held=int(bridge.getHeld());_pressed=int(bridge.getPressed())
        _active=True
    except Exception as exc:
        _active=False;_held=0;_pressed=0
        if not getattr(poll,"reported",False):
            print("Pointer bridge unavailable, using SDL:",exc)
            poll.reported=True

def native_event(event):
    """Retain SDL clicks if the browser did not deliver the corresponding click."""
    global _xy
    if not _active:return True
    mask={1:1,3:4}.get(event.button,0)
    if not mask:return True
    if _pressed&mask:return False
    if time.monotonic()-_last_click.get(mask,-100)<.10:return False
    # Prefer the last browser position; it is already scaled to logical pixels.
    if not (0<=_xy[0]<960 and 0<=_xy[1]<540):
        _xy=tuple(event.pos)
    _last_click[mask]=time.monotonic()
    return True

def feed(inp):
    if not _active:return
    for bit,action in ((1,"attack"),(4,"attack2")):
        if _pressed&bit:
            inp.pressed_set.add(action)
            _last_click[bit]=time.monotonic()

def install():
    if sys.platform!="emscripten":return
    pygame.mouse.get_pos=position
    pygame.mouse.get_pressed=buttons
