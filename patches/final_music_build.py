"""Original synthesized 24-second looping guardian theme, no third-party music."""
from pathlib import Path
import sys,math,wave,struct,subprocess
root=Path(sys.argv[1]);p=root/"assets/music/final_guardian.wav"
rate=22050;beat=.5;length=24;N=rate*length
chords=((45,48,52,57),(41,45,48,53),(43,46,50,55),(40,43,47,52))
def freq(note):return 440*2**((note-69)/12)
frames=bytearray()
for i in range(N):
    t=i/rate; b=int(t/beat);ch=chords[(b//4)%4];u=(t%beat)/beat
    env=min(1.,u*12)*max(0.,1-u)**1.5
    # Deep string-like arpeggios and a slow bell motif, with a seamless fade.
    bass=freq(ch[0]-12);arp=freq(ch[b%4]+12)
    z=.20*math.sin(2*math.pi*bass*t)+.06*math.sin(4*math.pi*bass*t)
    z+=env*(.16*math.sin(2*math.pi*arp*t)+.045*math.sin(2*math.pi*arp*2.01*t))
    for n in ch[1:]:
        f=freq(n);z+=.035*math.sin(2*math.pi*f*t+.22*math.sin(t*2))
    if b%4==0:z+=.14*math.exp(-u*12)*math.sin(2*math.pi*(53*t+3*math.sin(u*math.pi)))
    z*=min(1.,t/.15,(length-t)/.15)
    frames.extend(struct.pack("<h",int(max(-.85,min(.85,z))*32767)))
with wave.open(str(p),"wb") as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(rate);w.writeframes(frames)
subprocess.run(["ffmpeg","-v","error","-y","-i",str(p),"-c:a","libvorbis","-q:a","5",str(p.with_suffix(".ogg"))],check=True)
p.unlink()
print("Original final guardian theme generated.")
