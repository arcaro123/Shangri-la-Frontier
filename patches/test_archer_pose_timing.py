"""Pure phase selector regression: no Pygame required."""
from archer_pose_timing import *
for rate in (30,60,120):
    assert set(archer_pose('windup',i/rate/.55,None,13) for i in range(int(.55*rate)+1))==set(AIM)
    assert set(archer_pose('idle',0,i/rate,13) for i in range(int(.42*rate)+1))==set(RELEASE)
    assert archer_pose('idle',0,None,13) is None
    assert archer_pose('idle',0,.43,13) is None
    assert archer_pose('idle',0,0,13)==4
print("M0 archer: 13 frames reachable at 30, 60 and 120 Hz; cancelled shot never animates release.")
