"""M0: pure timing for the authored archer attack strip (frames 0–12)."""
AIM=(0,1,2,3)
RELEASE=(4,5,6,7,8,9,10,11,12)
RELEASE_TIME=.42

def phase_frame(sequence, fraction, count):
    if count<=0:raise ValueError('empty clip')
    i=min(len(sequence)-1,max(0,int(fraction*len(sequence))))
    return min(count-1,sequence[i])

def archer_pose(state, progress, shot_age, count):
    if state=='windup':return phase_frame(AIM,progress,count)
    if state=='idle' and shot_age is not None and 0<=shot_age<RELEASE_TIME:
        return phase_frame(RELEASE,shot_age/RELEASE_TIME,count)
    return None
