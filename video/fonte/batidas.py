"""Acha as batidas reais de cada música (programação dinâmica sobre os ataques) e grava batidas.json."""
import numpy as np,subprocess,json,os
AQUI=os.path.dirname(os.path.abspath(__file__));SR=22050;H=256;N=1024
def ouvir(f):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(r,np.float32)
def ataques(y):
    y=np.pad(y,(N//2,N));n=(len(y)-N)//H;w=np.hanning(N)
    E=np.abs(np.fft.rfft(np.stack([y[i*H:i*H+N]*w for i in range(n)]),axis=1));f=np.fft.rfftfreq(N,1/SR)
    faixas=[(30,150),(150,400),(400,1000),(1000,2500),(2500,6000),(6000,11000)]
    L=np.log1p(80*np.stack([E[:,(f>=a)&(f<b)].mean(1) for a,b in faixas],1))
    D=np.maximum(0,L[2:]-L[:-2]);D=np.vstack([np.zeros((1,6)),D,np.zeros((1,6))])
    D/=D.std(0)+1e-9
    return D.sum(1),D[:,0],np.sqrt((E**2).mean(1))
def achar(o,B,t0):
    """melhor caminho com passo perto de B; começa livre perto de t0"""
    P=B*SR/H;s=(o-o.mean())/o.std();n=len(s);C=s.copy();A=np.full(n,-1)
    d=np.arange(int(P*.8),int(P*1.25)+1);pen=-300*np.log(d/P)**2
    for i in range(d[0],n):
        j=i-d;ok=j>=0;v=C[j[ok]]+pen[ok];k=v.argmax()
        if i>P*1.25 or v[k]>0: C[i]=s[i]+v[k];A[i]=j[ok][k]
    i=n-int(P)+C[n-int(P):].argmax();r=[]
    while i>=0: r.append(i);i=A[i]
    return np.array(r[::-1])*H/SR
if __name__=='__main__':
    fim={}
    for nome,arq,B,t0 in [('full-moon','musica.mp3',.62173,0),('escreve-ai','musica-escreve-ai.mp3',.79006/2,1.58),('pray-for-me','musica-pray-for-me.mp3',.5966,0)]:
        o,g,e=ataques(ouvir(f'{AQUI}/../assets/{arq}'));b=achar(o,B,t0)
        # encosta cada batida no ataque mais forte em volta (±45 ms)
        t=np.arange(len(o))*H/SR
        q=np.arange(len(b));a,c=np.polyfit(q,b,1)
        grade=t0+np.round((b-t0)/B)*B
        def forca(x,v): return np.array([v[max(0,int((z-.03)*SR/H)):int((z+.05)*SR/H)+1].max() for z in x])
        F=forca(b,o);G=forca(b,g);R=forca(np.random.default_rng(1).uniform(1,t[-1]-1,800),o)
        print(f'\n{nome}: {len(b)} batidas, passo {a:.5f} (usado {B:.5f}), primeira {b[0]:.3f}, desvio da reta {np.std(b-(a*q+c))*1000:.0f} ms')
        print(' força na batida %.1f | fora %.1f | na grade antiga %.1f'%(F.mean(),R.mean(),forca(grade,o).mean()))
        print(' erro da grade antiga (ms) a cada 8:',[int((x-y)*1000) for x,y in zip(b[::8],grade[::8])])
        en=[float(e[(t>=x)&(t<x+a)].mean()) if ((t>=x)&(t<x+a)).any() else 0 for x in b]
        m=max(en);print(' energia por 4:',[int(100*np.mean(en[k:k+4])/m) for k in range(0,len(en),4)])
        fim[nome]=dict(b=[round(float(x),3) for x in b],f=[round(float(x/np.percentile(F,95)),2) for x in F],g=[round(float(x/np.percentile(G,95)),2) for x in G],e=[round(x/m,2) for x in en])
    json.dump(fim,open(AQUI+'/batidas.json','w'))
