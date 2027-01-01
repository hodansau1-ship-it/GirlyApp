# Eigene, frei verwendbare Melodien. Jede läuft nahtlos im Kreis (der Nachhall am Ende klingt am Anfang weiter).
import numpy as np,wave,subprocess,sys,os
from concurrent.futures import ProcessPoolExecutor as X
SR=44100;out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../musik')
hz=lambda m:440*2**((m-69)/12)
class Mix:
    def __init__(s,sec): s.n=int(sec*SR);s.b=np.zeros((s.n,2));s.w=np.zeros((s.n,2))
    def add(s,t,x,g,pan=.5,wet=.3):
        i=(int(t*SR)+np.arange(len(x)))%s.n;st=np.stack([x*np.cos(pan*np.pi/2),x*np.sin(pan*np.pi/2)],1)*g
        np.add.at(s.b,i,st);np.add.at(s.w,i,st*wet)
    def save(s,name,rt=2.4):
        r=np.random.default_rng(3);n=int(rt*SR);e=np.exp(-np.arange(n)/SR*4.5/rt)
        L=s.n;res=s.b.copy()
        for c in(0,1):
            h=r.standard_normal(n)*e;h=np.convolve(h,np.ones(12)/12,'same');h/=np.sqrt((h**2).sum());H=np.zeros(L);H[:n]=h
            res[:,c]+=np.fft.irfft(np.fft.rfft(s.w[:,c])*np.fft.rfft(H),L)
        res*=.75/np.abs(res).max();f=f'/tmp/{name}.wav';w=wave.open(f,'wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR);w.writeframes((res*32767).astype('<i2').tobytes());w.close()
        subprocess.run(['ffmpeg','-v','error','-y','-i',f,'-af','loudnorm=I=-18:TP=-2','-ar','44100','-b:a','112k',f'{out}/{name}.mp3'],check=True)
def T(d): return np.arange(int(d*SR))/SR
def piano(m,d=3.,v=1.):
    t=T(d);f=hz(m);x=sum(a*np.sin(2*np.pi*f*k*(1+.0003*k*k)*t)*np.exp(-t*(1.1+.55*k)) for k,a in enumerate([1,.45*v,.2*v,.09*v,.04*v],1))
    return x*np.minimum(1,t/.006)*np.minimum(1,(d-t)/.15)
def bell(m,d=4.):
    t=T(d);f=hz(m);x=sum(a*np.sin(2*np.pi*f*k*t)*np.exp(-t*q) for k,a,q in((1,1,1.3),(2.76,.35,2.6),(5.4,.12,5)));return x*np.minimum(1,t/.003)*np.minimum(1,(d-t)/.2)
def box(m,d=2.2):
    t=T(d);f=hz(m);x=np.sin(2*np.pi*f*t)*np.exp(-t*2.4)+.3*np.sin(2*np.pi*f*4*t)*np.exp(-t*9)+.12*np.sin(2*np.pi*f*6.3*t)*np.exp(-t*16);return x*np.minimum(1,t/.002)*np.minimum(1,(d-t)/.1)
def pluck(m,d=3.,seed=1):
    f=hz(m);p=int(round(SR/f));r=np.random.default_rng(seed+m);b=np.convolve(np.r_[r.uniform(-1,1,p)]*1.,[.25,.5,.25],'same');n=int(d*SR);y=np.empty(n+p);y[:p]=b
    for k in range(1,(n+p)//p+1):
        a=y[(k-1)*p:k*p];nx=.996*(.5*a+.5*np.roll(a,1));e=min(n+p,(k+1)*p);y[k*p:e]=nx[:e-k*p]
    t=T(d);return y[:n]*np.minimum(1,(d-t)/.2)
def pad(ms,d):
    t=T(d);x=sum(np.sin(2*np.pi*hz(m)*q*t+m)+.25*np.sin(4*np.pi*hz(m)*q*t) for m in ms for q in(.998,1.002))/len(ms)/2;return x*np.sin(np.pi*np.clip(t/d,0,1))**.7*(1+.12*np.sin(2*np.pi*.23*t))
def morgenlicht():
    b=.52;ch=[(36,[60,64,67,71]),(33,[60,64,67,69]),(29,[60,65,69,72]),(31,[59,62,67,69]),(36,[60,64,67,74]),(40,[59,64,67,71]),(29,[57,60,65,69]),(31,[59,62,65,67])]
    mel=[[(0,76),(1.5,74),(2,72)],[(0,74),(2,76),(3,79)],[(0,77),(1.5,76),(2,72)],[(0,71),(2,74)],[(0,79),(1.5,76),(3,74)],[(0,76),(2,71)],[(0,72),(1,69),(2,77),(3,76)],[(0,74),(2,71)]]
    m=Mix(16*8*b)
    for bar in range(16):
        t=bar*8*b;bs,c=ch[bar%8];m.add(t,piano(bs+12,4.2),.42,.42);m.add(t+4*b,piano(bs+19,3),.2,.45)
        for i,k in enumerate([0,1,2,3,2,1,2,3]): m.add(t+i*b,piano(c[k],2.4,.6),.2+.03*(i%4==0),.38+.05*k)
        if 2<=bar<15:
            for p,n in mel[bar%8]: m.add(t+p*2*b,piano(n,3.4),.34,.62,.45)
    m.save('morgenlicht')
def sommerabend():
    b=.36;ch=[[43,50,55,59,62,67],[40,47,52,55,59,64],[36,48,52,55,60,64],[38,50,57,62,66,69]];m=Mix(16*8*b)
    top=[[71,69,67],[67,71,74],[72,71,67],[69,66,69],[74,71,67],[76,74,71],[72,76,74],[69,74,78-4]]
    for bar in range(16):
        t=bar*8*b;c=ch[bar%4];m.add(t,pluck(c[0],3.5),.55,.45)
        for i,k in enumerate([0,2,3,4,1,3,4,3]):
            if i: m.add(t+i*b,pluck(c[k],2.6,i),.34,.4+.04*k,.3)
        if bar%8>=1 and bar<15:
            for i,n in enumerate(top[bar%8]): m.add(t+[0,3,6][i]*b,pluck(n,2.8,7),.42,.64,.4)
    m.save('sommerabend',1.8)
def spieluhr():
    b=.42;ch=[[60,64,67],[57,60,64],[65,69,72],[67,71,74],[64,67,71],[57,60,64],[62,65,69],[67,71,74]];me=[[84,83,79],[76,79,81],[81,84,77],[79,None,74],[83,79,76],[81,79,76],[77,81,86],[83,None,79]];m=Mix(24*3*b)
    for bar in range(24):
        t=bar*3*b;c=ch[bar%8]
        for i in range(3): m.add(t+i*b,box(c[i]+12),.22,.35+.1*i,.4)
        m.add(t,box(c[0]),.25,.45)
        if bar>=2:
            for i,n in enumerate(me[bar%8]):
                if n: m.add(t+i*b,box(n),.38,.6,.5)
            if bar%4==1: m.add(t+2.5*b,box(me[bar%8][0]+3 if False else 88),.16,.7,.6)
    m.save('spieluhr')
def wellen():
    L=7.;ch=[[48,55,60,64,71],[45,52,60,64,67],[41,53,57,60,67],[43,50,59,62,69]];no=[[79,76],[72,76,74],[77,72],[74,71,67]];m=Mix(8*L)
    for i in range(8):
        t=i*L;m.add(t-1.2 if i else 8*L-1.2,pad(ch[i%4],L+2.8),.5,.5,.6)
        for k,n in enumerate(no[i%4]): m.add(t+.9+k*1.9,piano(n,4.5,.5),.3,.35+.15*k,.8)
        if i%2: m.add(t+5.6,piano(no[i%4][0]+12,4,.3),.12,.7,.9)
    r=np.random.default_rng(8);n=m.n;z=r.standard_normal(n);F=np.fft.rfft(z);f=np.fft.rfftfreq(n,1/SR);F*=1/(1+(f/500)**2)*(f>60);z=np.fft.irfft(F,n);z/=np.abs(z).max();e=(.5-.5*np.cos(2*np.pi*np.arange(n)/n*8))**2;m.b+=(z*e*.09)[:,None]
    m.save('wellen',3.5)
def schneeflocken():
    r=np.random.default_rng(12);L=6.;ch=[[57,64,69,72],[53,60,65,69],[48,60,64,67],[55,62,67,71]];sc=[[81,84,88,93],[81,84,89,77],[79,84,88,91],[79,83,86,91]];m=Mix(10*L)
    for i in range(10):
        t=i*L;m.add((t-1)%(10*L),pad(ch[i%4],L+2),.26,.5,.5);t0=.2
        for k in range(5): m.add(t+t0,bell(int(r.choice(sc[i%4])),4),.2+.1*r.random(),.25+.5*r.random(),.8);t0+=float(r.choice([.75,1.,1.5]))
        m.add(t,bell(ch[i%4][1]+12,5),.24,.5,.6)
    m.save('schneeflocken',3.2)
if __name__=='__main__':
    with X(4) as p: [f.result() for f in [p.submit(f) for f in(morgenlicht,sommerabend,spieluhr,wellen,schneeflocken)]]
