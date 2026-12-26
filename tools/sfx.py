# Film-style sound design, rendered offline: every sound is several layers through saturation and a large space.
import numpy as np, subprocess, base64, os, json
from scipy.signal import butter, sosfilt, fftconvolve, sosfiltfilt
SR=44100; rng=np.random.default_rng(7)
n_=lambda s:int(s*SR); T=lambda s:np.arange(n_(s))/SR
def flt(x,lo=None,hi=None,o=2):
    if lo: x=sosfilt(butter(o,min(lo,SR*.49),'hp',fs=SR,output='sos'),x,axis=0)
    if hi: x=sosfilt(butter(o,min(hi,SR*.49),'lp',fs=SR,output='sos'),x,axis=0)
    return x
def noise(s,color=0):
    x=rng.standard_normal(n_(s))
    if color: X=np.fft.rfft(x); f=np.maximum(np.fft.rfftfreq(len(x),1/SR),20); x=np.fft.irfft(X*(f/200)**(-color/2),len(x)); x/=np.abs(x).max()+1e-9; x*=2
    return x
def env(s,a,d,p=1.0):                       # quick attack, exponential fall
    t=T(s); e=np.minimum(1,t/max(a,1e-4))*np.exp(-np.maximum(0,t-a)/d)**p; e[-n_(.01):]*=np.linspace(1,0,n_(.01)); return e
def sweep(f0,f1,s,k=None):                  # exponential glide with time constant k
    t=T(s); k=k or s/4; f=f1+(f0-f1)*np.exp(-t/k); return np.sin(2*np.pi*np.cumsum(f)/SR)
def movelp(x,f0,f1,k,q=1):                  # low-pass whose cutoff falls or rises, two poles
    t=np.arange(len(x))/SR; f=f1+(f0-f1)*np.exp(-t/k); a=1-np.exp(-2*np.pi*f/SR); y=np.empty_like(x); l1=l2=0.
    for i in range(len(x)): l1+=a[i]*(x[i]-l1); l2+=a[i]*(l1-l2); y[i]=l2
    return y
def sat(x,g): return np.tanh(x*g)/np.tanh(g)
def add(b,x,at=0,g=1.):
    i=n_(at); m=min(len(x),len(b)-i)
    if m>0: b[i:i+m]+=x[:m]*g
    return b
def ir(s,dark,seed):
    r=np.random.default_rng(seed); t=T(s); o=[]
    for c in range(2):
        x=r.standard_normal(len(t))*np.exp(-t/(s/5.5)); x=flt(x,90,dark); x[:n_(.012)]*=.2; o.append(x/np.sqrt((x**2).sum()))
    return np.stack(o,1)
HALL=ir(3.2,3800,3); ROOM=ir(1.1,6000,4); DEEP=ir(5.,1500,5)
def space(x,wet,h=HALL,tail=1.6,width=.0):
    x=np.concatenate([x,np.zeros(n_(tail))]); w=np.stack([fftconvolve(x,h[:,c])[:len(x)] for c in (0,1)],1); d=np.stack([x,x],1); y=d*(1-wet*.4)+w*wet; k=n_(min(tail*.5,.5)); y[-k:]*=np.linspace(1,0,k)[:,None]**1.5; return y
def fin(y,peak=.92,g=1.4): y=y-y.mean(0); y=y/np.abs(y).max(); y=sat(y,g); return y/np.abs(y).max()*peak
def crackle(s,rate,lo,hi,d):
    b=np.zeros(n_(s)); 
    for _ in range(int(rate*s)):
        at=s*rng.random()**1.7; l=.006+rng.random()*.05; g=noise(l)*np.exp(-T(l)/(l/4)); c=lo*(hi/lo)**rng.random(); add(b,flt(g,c*.6,c*1.6),at,(rng.random()**2)*np.exp(-at/d))
    return b
S={}
def put(k,y,loop=False): S.setdefault(k,[]).append((y,loop))
def boom(size):                              # 0 small .. 1 huge
    s=1.0+2.4*size; b=np.zeros(n_(s)); p=rng.uniform(.9,1.12)
    add(b,sweep((150+60*size)*p,(36-9*size)*p,s,.07+.1*size)*env(s,.002,.16+.55*size),0,1.25)                         # sub drop
    add(b,sat(movelp(noise(s,1)*env(s,.003,.14+.5*size),5200*p,110,.09+.16*size),3),0,1.15)                            # fireball body
    add(b,flt(noise(.05),900)*env(.05,.0004,.008),0,.9)                                                                # crack
    if size>.3: add(b,sat(movelp(noise(s*.8,1)*env(s*.8,.03,.3+.4*size),1800,70,.3),3),.09+.05*size,.9)                # second blast
    add(b,crackle(s,34+50*size,500,5200,.35+.5*size),.03,.55)                                                          # debris
    if size>.6: add(b,sweep(52,24,s,.9)*env(s,.05,1.0),.05,.9)
    return fin(space(b,.34+.2*size,DEEP if size>.6 else HALL,.9+1.6*size),.94,1.9)
for i in range(3): put('boomS',boom(.08+i*.05))
for i in range(3): put('boomM',boom(.4+i*.08))
for i in range(2): put('boomL',boom(.9+i*.1))
for i in range(4):                           # blaster: a struck steel cable, the way film blasters were made
    s=.42; t=T(s); b=np.zeros(n_(s)); p=[1,1.12,.9,1.05][i]
    for h,g in ((1,1),(1.52,.55),(2.3,.35),(3.1,.2)): f=(210+3300*np.exp(-t/.032)+500*np.exp(-t/.12))*p*h; add(b,np.sin(2*np.pi*np.cumsum(f)/SR+.6*np.sin(2*np.pi*61*t))*np.exp(-t/(.085/h**.4)),0,g)
    b=sat(b,2.4); add(b,flt(noise(.03),1500)*env(.03,.0003,.006),0,.6); add(b,sweep(170,55,.25,.03)*env(.25,.001,.06),0,.9); put('blaster',fin(space(flt(b,70,9000),.22,HALL,.5),.8,1.2))
for i in range(2):                           # light drone gun
    s=.2; t=T(s); f=(420+4200*np.exp(-t/.018))*(1+.1*i); b=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.04)+.5*np.sin(2*np.pi*np.cumsum(f*1.49)/SR)*np.exp(-t/.03); put('zap',fin(space(sat(b,2),.2,HALL,.35),.6,1.1))
def whoosh(s,peak,c0,c1,low=.5):
    t=T(s); g=np.exp(-((t-peak)/(.28*s*np.where(t<peak,.8,1.25)))**2); x=noise(s,.6); f=c1+(c0-c1)*(1/(1+np.exp((t-peak)/(.05*s)))); a=np.exp(-2*np.pi*f/SR); l=0.;y=np.empty_like(x)
    for i in range(len(x)): l=a[i]*l+(1-a[i])*x[i]; y[i]=l
    return y/np.abs(y).max()*g
for i in range(2):                           # missile leaves the rail
    s=1.3; b=whoosh(s,.22,900,3000)*1.0; add(b,sat(flt(noise(s,1),50,700)*env(s,.03,.45),3),0,.8); add(b,flt(noise(.06),700)*env(.06,.0005,.012),0,.8); add(b,sweep(130,45,.5,.06)*env(.5,.002,.12),0,.9); put('missile',fin(space(b,.3,HALL,.7),.85,1.5))
for i in range(4):                           # ship passes the camera, with the pitch falling as it goes by
    s=1.5+.2*i; pk=s*.45; t=T(s); dop=1.0+.32*-np.tanh((t-pk)/.13); ph=2*np.pi*np.cumsum([78,95,118,66][i]*dop)/SR; eng=sum(np.sin(ph*h+rng.random()*6)/h**.75 for h in range(1,26)); eng=eng*(1+.35*np.sin(2*np.pi*(23+4*i)*t)); g=1/(1+((t-pk)/.17)**2); scream=sum(np.sin(2*np.pi*np.cumsum(f0*dop)/SR) for f0 in (910,1207,1530)) if i%2 else 0
    b=sat(flt(eng,60,2600),1.2)*g*.8+flt(noise(s,.5),200,6000)*g**1.4*.9+scream*g**1.6*.16; ed=n_(.08); b[:ed]*=np.linspace(0,1,ed); b[-ed:]*=np.linspace(1,0,ed); y=space(b,.28,HALL,.7); m=len(y); pan=np.clip((np.arange(m)/SR-pk)/.5,-1,1)*(1 if i%2 else -1); y[:,0]*=np.sqrt(.5-.38*pan); y[:,1]*=np.sqrt(.5+.38*pan); put('flyby',fin(y,.8,1.3))
def glass(s,base,n,d): 
    b=np.zeros(n_(s))
    for _ in range(n): f=base*2**(rng.random()*2.2); at=rng.random()**2*s*.4; l=s-at; add(b,np.sin(2*np.pi*f*T(l)*(1+.0008*rng.standard_normal()))*np.exp(-T(l)/(d*(.4+rng.random()))),at,rng.random()*.5)
    return b
for i in range(2): s=.5; b=whoosh(s,.06,2600,900)*.8; add(b,glass(s,1500,14,.07),0,.4); add(b,sweep(260,80,s,.05)*env(s,.002,.08),0,.7); put('cryo',fin(space(b,.35,HALL,.7),.6,1.1))
for i in range(2): s=1.2; b=crackle(s,60,1800,9000,.35)*1.1; add(b,glass(s,1300,30,.16),0,.35); add(b,sweep(120,42,s,.07)*env(s,.002,.16),0,1); add(b,movelp(noise(s)*env(s,.004,.2),7000,500,.12),0,.6); put('ice',fin(space(b,.45,HALL,1.2),.75,1.2))
s=2.2; b=crackle(s,90,900,8000,.9); add(b,glass(s,900,40,.35),0,.4); t=T(s); add(b,sat(sum(np.sin(2*np.pi*np.cumsum(f*(1-.35*t/s))/SR) for f in (196,233,294,415)),.6)*env(s,.25,.7),0,.35); add(b,sweep(75,34,s,.4)*env(s,.05,.6),0,.9); put('freeze',fin(space(b,.5,HALL,1.4),.8,1.3))
b=boom(.95)[:,0]; b=np.concatenate([b,np.zeros(n_(.6))]); t=np.arange(len(b))/SR; gr=sum(np.sin(2*np.pi*np.cumsum(f*(1+.05*np.sin(2*np.pi*(2.1+k)*t)+.12*np.exp(-t/.4)))/SR)/(1+k*.4) for k,f in enumerate((58,87,131,163,211,307))); b=b+sat(gr,.8)*np.exp(-t/.9)*np.minimum(1,t/.06)*.34; put('hit',fin(space(b,.35,DEEP,1.2),.98,2))       # the station is struck: blast plus groaning steel
def servo(s,f0,f1): t=T(s); f=f0+(f1-f0)*(t/s); return sat(sum(np.sin(2*np.pi*np.cumsum(f*h)/SR)/h for h in (1,2,3,5)),1)*np.hanning(len(t))**.5
def clank(f,s=.7): return sum(np.sin(2*np.pi*f*r*T(s))*np.exp(-T(s)/(.18/r**.6))/r**.4 for r in (1,1.47,2.09,2.56,3.4,4.2))
s=1.3; b=np.zeros(n_(s)); add(b,servo(.3,140,330),0,.22); add(b,clank(118),.27,.4); add(b,sweep(120,38,.6,.04)*env(.6,.001,.14),.27,1.2); add(b,flt(noise(.3,1),200,2600)*env(.3,.002,.05),.27,.8); add(b,flt(noise(.6),2500,9000)*env(.6,.05,.13),.36,.16); put('place',fin(space(b,.3,ROOM,.7),.85,1.5))
s=1.9; t=T(s); b=np.zeros(n_(s)); ph=2*np.pi*np.cumsum(55+165*(t/s)**2)/SR; r=sat(sum(np.sin(ph*h)/h for h in range(1,14)),1.3)*(t/s)**1.6; r[n_(1.0):]*=np.exp(-(t[n_(1.0):]-1.0)/.12); add(b,movelp(r,300,5200,.8),0,.6); add(b,sum(np.sin(2*np.pi*f*T(.9))*np.exp(-T(.9)/.3) for f in (293.7,440,587.3,880)),1.0,.17); add(b,sweep(140,44,.8,.05)*env(.8,.001,.2),1.0,1.1); add(b,flt(noise(.7),1200,8000)*env(.7,.002,.14),1.0,.4); put('upgrade',fin(space(b,.4,HALL,1.),.8,1.4))
s=1.6; b=whoosh(s,.5,500,2600)*.9; add(b,sat(flt(noise(s,1),40,500)*env(s,.12,.5),3),0,1.); add(b,servo(.6,90,210),0,.2); put('launch',fin(space(b,.35,HALL,1.),.85,1.6))
for i in range(2): s=.5; b=np.zeros(n_(s)); add(b,flt(noise(.16,1),300,3500)*env(.16,.001,.03),0,1); add(b,sweep(190,60,s,.03)*env(s,.001,.07),0,1); add(b,clank(330+60*i,.4),.02,.14); put('lay',fin(space(b,.25,ROOM,.4),.6,1.3))
for i in range(2): s=.5; b=np.zeros(n_(s)); add(b,clank(210+50*i,.5),0,.5); add(b,crackle(s,40,900,4000,.15),0,.6); add(b,sweep(110,50,s,.03)*env(s,.001,.09),0,.8); put('dig',fin(space(b,.25,ROOM,.5),.5,1.3))
s=1.4; b=glass(s,700,16,.3)*.5; add(b,whoosh(s,.35,700,3000),0,.4); put('mend',fin(space(b,.5,HALL,1.),.5,1.1))
for i in range(3): s=.22; b=np.zeros(n_(s)); add(b,flt(noise(.1),1200,7000)*env(.1,.0004,.018),0,1); add(b,sweep(320,90,s,.02)*env(s,.0008,.04),0,.8); add(b,clank(760+130*i,.2),0,.12); put('spark',fin(space(b,.18,ROOM,.25),.5,1.3))
def brass(notes,s,a,r,cut):
    t=T(s); y=np.zeros(len(t))
    for f in notes:
        for d in (-.006,-.002,.003,.007): ph=2*np.pi*np.cumsum(f*(1+d)*(1+.003*np.sin(2*np.pi*4.6*t+d*900)))/SR+rng.random()*6; y+=sum(np.sin(ph*h)/h for h in range(1,24) if f*h<7000)
    e=np.minimum(1,t/a)**1.4*np.where(t>s-r,np.maximum(0,(s-t)/r),1); return sat(flt(y/np.abs(y).max(),35,cut),1.6)*e
s=3.6; b=brass((36.7,55,73.4,110),s,.12,2.2,900); add(b,sweep(70,36.7,s,.1)*env(s,.01,1.1),0,.9); add(b,boom(.5)[:,0],0,.4); put('braam',fin(space(b,.5,DEEP,1.8),.92,2.2))
s=4.2; b=brass((73.4,146.8,220,293.7),s,.9,2.4,2200)*.7; add(b,brass((110,174.6,220,349.2),s-.0,1.2,2.2,2600),0,.5); put('clear',fin(space(b,.55,HALL,1.6),.62,1.2))
s=6.5; b=brass((73.4,110,146.8),1.9,.25,.7,2600); b=np.concatenate([b,np.zeros(n_(s)-len(b))]); add(b,brass((98,146.8,196,246.9),1.9,.2,.7,3000),1.5,.95); add(b,brass((73.4,146.8,220,293.7,370),3.5,.2,2.4,4200),3.0,1.15); 
for at in (0,1.5,3.0): add(b,boom(.45)[:,0],at,.55)
put('win',fin(space(b,.5,HALL,2.),.92,1.6))
s=5.; b=brass((73.4,87.3,110),s,.3,3.6,1100); t=T(s); add(b,sweep(98,30,s,1.4)*env(s,.05,1.8),0,.8); add(b,boom(1.)[:,0],0,.7); put('lose',fin(space(b,.5,DEEP,2.),.92,1.8))
def loop(x,f): k=n_(f); y=x[:-k].copy(); w=np.linspace(0,1,k)[:,None]; y[:k]=y[:k]*np.sqrt(w)+x[-k:]*np.sqrt(1-w); return y
s=3.4; t=T(s); b=sat(sum(np.sin(2*np.pi*f*t+2.*np.sin(2*np.pi*m*t))/(1+i*.5) for i,(f,m) in enumerate(((98,7),(147,11),(196.5,5),(392,13)))),1.6)*(.8+.2*np.sin(2*np.pi*15*t)); b=b+flt(noise(s),1800,7000)*.16*(1+.6*np.sin(2*np.pi*30*t)); put('beam',fin(loop(np.stack([b,np.roll(b,310)],1),.4),.6,1.2),True)
s=26.; t=T(s); L=[]
for c in (0,1):
    y=flt(noise(s,1.4),24,170)*.8+sum(np.sin(2*np.pi*f*t+rng.random()*6)*(.6+.4*np.sin(2*np.pi*t*k/24+rng.random()*6)) for f,k in ((36.7,1),(55,2),(73.4,1),(110.2,3),(146.6,2)))*.3+flt(noise(s,.6),500,2400)*.05*(1+np.sin(2*np.pi*t/12+c*2)); L.append(y)
put('space',fin(loop(np.stack(L,1),2.),.6,1.1),True)
for i in range(2):                           # shock wave: air drawn in, a deep hit, and a ring that runs away
    s=1.5; b=np.zeros(n_(s)); add(b,(noise(.13,.6)*(T(.13)/.13)**3),0,.35); add(b,sweep(240-20*i,31,1.1,.07)*env(1.1,.002,.3),.12,1.4); add(b,sat(movelp(noise(1.1,1)*env(1.1,.003,.22),4200,90,.1),3),.12,.8)
    add(b,whoosh(1.2,.2,3200,500)*np.exp(-T(1.2)/.4),.14,.6); add(b,glass(1.1,420,9,.3),.13,.16); put('pulse',fin(space(b,.4,DEEP,1.1),.9,1.6))
out={}; tot=0
for k,v in S.items():
    out[k]=[]
    for y,lp in v:
        p='/tmp/s.'+('mp3'); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-c:a','libmp3lame','-b:a','112k' if k in('boomL','hit','win','braam') else '96k',p],input=y.astype('f4').tobytes(),check=True); d=open(p,'rb').read(); tot+=len(d); out[k].append(base64.b64encode(d).decode())
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',f'/tmp/demo_{k}.wav'],input=S[k][0][0].astype('f4').tobytes())
open('/mnt/project-files/orbit-defense/sounds.js','w').write('// Sound effects (MP3, base64), several takes of each, rendered by sfx.py\nconst SOUNDS = {\n'+',\n'.join(f"{k}: [{', '.join(repr(x) for x in v)}]" for k,v in out.items())+'\n};\n')
print(tot,{k:[round(len(y)/SR,1) for y,_ in v] for k,v in S.items()})
