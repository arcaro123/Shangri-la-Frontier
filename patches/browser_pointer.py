"""Browser pointer bridge. Use one snapshot per logical game frame."""
import json
import sys
import pygame
import platform

_active=False
_xy=(-1,-1)
_held=0
_pressed=0
_native_pos=pygame.mouse.get_pos
_native_held=pygame.mouse.get_pressed

def active():
    return _active

def position():
    return _xy if _active else _native_pos()

def buttons(num_buttons=3):
    if not _active:return _native_held(num_buttons)
    return tuple(bool(_held & (1<<i)) for i in range(num_buttons))

def poll():
    global _active,_xy,_held,_pressed
    if sys.platform!="emscripten":return
    try:
        if not platform.window.shangriPointer.available():
            _active=False
            return
        a=json.loads(str(platform.window.shangriPointer.read()))
        _xy=(int(a[0]),int(a[1]))
        _held=int(a[2]);_pressed=int(a[3])
        _active=True
    except Exception:
        _active=False;_held=0;_pressed=0

def feed(inp):
    if not _active:return
    if _pressed&1:inp.pressed_set.add("attack")
    if _pressed&4:inp.pressed_set.add("attack2")

def install():
    if sys.platform!="emscripten":return
    # All menu modules share pygame.mouse, including bestiary and skill tree.
    pygame.mouse.get_pos=position
    pygame.mouse.get_pressed=buttons
