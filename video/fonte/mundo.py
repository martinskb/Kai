"""Um mundo só, com câmera livre. Cada lugar (função) tem coordenadas próprias e fala em batidas; Filme converte para o tempo real da música."""
import json,random
from kit import *
from cenas import mini,CORES4,MATS
from extras import mao,PILHA
from aparelhos import *
import math
CHATGPT=open(AQUI+'/chatgpt.txt').read()
INF=9e9
FORMAS_2=dict(trilha='<path fill="#fff" d="M30 140h35v30H30zM65 105h35v65H65zM100 70h35v100h-35zM135 35h35v135h-35z"/>',
 semana='<path fill="#fff" d="M30 40h140v28H30z"/><path fill="#ffffff90" d="M30 80h40v40H30zM80 80h40v40H80zM130 80h40v40h-40zM30 130h40v40H30z"/><path fill="#fff" d="M80 130h40v40H80z"/>')
class Filme:
    def __init__(s,bat,dur,meia=False):
        s.meia=meia  # batidas.json em meia batida: só as fortes ganham pulinho
        s.b=bat['b'];s.f=bat['f'];s.dur=dur;s.html=s.js='';s.saltos=[];s.cams=[];s.ceus=[];s.golpes=[];s.sons=[];s.ests={};s.pcor=[];s.forca=None;s.inv=[];s.bat=None;s.fora=''
    def T(s,k):
        b=s.b;n=len(b);i=max(0,min(n-2,int(k//1)));return b[i]+(k-i)*(b[i+1]-b[i])
class Lugar:
    def __init__(s,f,i,ox,oy,e,k0,m=1,fica=8,zmax=INF,antes=3,mapa=None):
        s.mapa=mapa  # [(batida da cena, batida da música)] quando a cena segue os golpes e não o tempo
        s.f,s.i,s.ox,s.oy,s.e,s.k0,s.m=f,i,ox,oy,e,k0,m;s.h='';f.ests[i]=dict(janelas=[[max(0,s.t(-antes)) if s.t(-antes)>.3 else 0,s.t(fica)]],zmax=zmax,e=e)
    def t(s,b):
        M=s.mapa
        if not M: return s.f.T(s.k0+s.m*b)
        i=max(0,min(len(M)-2,sum(b>=p for p,_ in M)-1));(a,x),(c,y)=M[i],M[i+1]
        return s.f.T(y+b-c if b>c else x+b-a if b<a else x+(b-a)*(y-x)/(c-a))
    def g(s,x,y): return s.ox+s.e*x,s.oy+s.e*y
    def dentro(s,x,y,e): X,Y=s.g(x,y);return X,Y,s.e*e
    def cam(s,b,x,y,z=1,r=0,d=1,v=(0,0,0,0),arco=0,t=None,seg=None,solta=False):
        t=s.t(b) if t is None else t;X,Y=s.g(x,y)
        s.f.cams.append(dict(t=round(t,3),d=round(seg if seg is not None else (t-s.t(b-d) if d else 0),3),x=X,y=Y,z=z/s.e,r=r,v=[v[0]*s.e,v[1]*s.e,v[2],v[3]],arco=arco,solta=solta))
    def salta(s,b,x,y,alt=130,d=None,t=None,quieto=False):
        X,Y=s.g(x,y);q=dict(t=round(s.t(b) if t is None else t,3),x=X,y=Y,k=s.e,alt=alt)
        if d:q['d']=d
        if quieto:q['quieto']=1
        s.f.saltos.append(q)
    def ceu(s,b,cor,x=960,y=540,d=.5,t=None): X,Y=s.g(x,y);s.f.ceus.append(dict(t=round(s.t(b) if t is None else t,3),c=cor,x=X,y=Y,d=d))
    def golpe(s,b,f=16,som='impact-bass-2',v=.4,t=None):
        t=s.t(b) if t is None else t;s.f.golpes.append([round(t,3),f])
        if som:s.f.sons.append((som,t,v))
    def som(s,n,b,v=.25,t=None): s.f.sons.append((n,s.t(b) if t is None else t,v))
    def diz(s,n,x,y,tam,linhas,b,passo=.5,cor='#fff'):
        """cada palavra entra numa meia batida"""
        i=f'{s.i}-{n}';s.h+=tit(i,x,y,tam,linhas,cor)
        k=sum(len(l.split()) for l,_ in linhas)
        s.js(f'document.querySelectorAll("#{i} .w").forEach((e,q)=>tl.fromTo(e,{{opacity:0,y:{tam*.35:.0f},filter:"blur(8px)"}},{{opacity:1,y:0,filter:"blur(0px)",duration:.2,ease:"power3.out"}},{json.dumps([round(s.t(b+passo*q)-.03,3) for q in range(k)])}[q]));')
    def js(s,x): s.f.js+=x+'\n'
    def surge(s,el,b,de,d=.38,ease='back.out(1.6)',t=None): s.js(f'K.surge(tl,"#{s.i}-{el}",{(s.t(b) if t is None else t)-.06:.3f},{{{de}}},{d},"{ease}");')
    def fecha(s): s.f.html+=f'<div class="est" id="{s.i}" style="transform:translate({s.ox}px,{s.oy}px) scale({s.e})">{s.h}</div>'

def degraus(f,k0):
    """8 batidas: cai e sobe um degrau por batida"""
    E=Lugar(f,'degraus',0,0,1,k0,fica=11,zmax=12);L,A=300,130
    tons=['#6b1529','#741830','#7d1b34','#861d38','#90203d','#9a2341','#a42646']
    for k in range(7):
        E.h+=caixa(k*L,900-k*A,L+2,2600,f'background:{tons[k]}',f'degraus-d{k}')
        E.js(f'tl.fromTo("#degraus-d{k}",{{y:1300}},{{y:0,duration:.34,ease:"power4.out"}},{E.t(k+.35):.3f});')
    E.diz('t1',360,20,150,[('Sua próxima versão',1)],1.5);E.diz('t2',1500,-420,150,[('começa aqui.',0)],4.5)
    E.js(f'K.some(tl,"#degraus-t1",{E.t(7):.3f},.3);K.some(tl,"#degraus-t2",{E.t(8):.3f},.25);');E.salta(-1,104,-900,10,t=-1,quieto=True);E.salta(1,104,808,10,d=.55)
    for k in range(1,7): E.salta(k+1,104+k*L,808-k*A,150)
    E.f.ceus.append(dict(t=-1,c='#0c0c0e',x=0,y=0,d=.1));E.f.pcor.append(dict(t=-1,c='#fff'))
    E.cam(0,150,420,.9,-3,0,t=0,seg=0);E.cam(1,190,720,1.55,-3,.45);E.golpe(1,26,'impact-bass-1',.55)
    E.cam(2,560,560,1,2,.9,(1500,-640,-.05,-4));E.fecha();return 2010,-780
def busca(f,k0,ox,oy,m=1):
    """8 batidas; a última mergulha na terceira capa"""
    E=Lugar(f,'busca',ox,oy,1,k0,m,fica=8.6,zmax=12);xs=[150,720,1290]
    P=[('um concurso','templo','azul'),('inglês','baloes','roxo'),('uma certificação','globo','verde')]
    E.diz('t',150,130,122,[('O que você quer estudar?',1)],0,.5)
    for k,(w,d,c) in enumerate(P):
        E.h+=capa(f'busca-c{k}',d,c,f'left:{xs[k]}px;top:390px;width:480px;height:500px;z-index:3')
        E.js(f'tl.fromTo("#busca-c{k}",{{scaleY:0,opacity:0}},{{scaleY:1,opacity:1,duration:.32,ease:"back.out(1.5)",transformOrigin:"50% 100%"}},{E.t(2*k+2)-.12:.3f});')
        E.h+=f'<div class="a" id="busca-w{k}" style="left:180px;top:812px;font-size:92px;font-weight:650;color:#1a0c0f;z-index:11;white-space:nowrap">{letras(w)}</div>'
        E.js(f'K.escreve(tl,"#busca-w{k}",{E.t(2*k+.5):.3f},{(E.t(2*k+1.6)-E.t(2*k+.5)):.3f});'+(f'tl.set("#busca-w{k}",{{opacity:0}},{E.t(2*k+2.4):.3f});' if k<2 else ''))
        E.salta(2*k+2,xs[k]+194,298,170);E.som('pop',2*k+2,.22)
    E.h+=caixa(110,770,1700,190,'background:#fff;border-radius:56px;z-index:10','busca-campo')
    E.js(f'tl.fromTo("#busca-campo",{{scaleX:.1}},{{scaleX:1,duration:.4,ease:"expo.out",transformOrigin:"14% 50%"}},{E.t(0)-.1:.3f});')
    E.f.saltos.insert(len(E.f.saltos)-3,dict(t=round(E.t(0),3),x=ox+344,y=oy+678,k=1,alt=170))
    E.ceu(-.4,'#3d0c18',344,770);E.cam(0,960,560,.98,0,1.1,(0,-20,.05,-1.2),.12)
    E.cam(4,970,545,.97,-2,.9,(20,-10,.03,1));E.fecha()
    bx,by=E.g(1290+206,390+199);return bx-.045*960,by-.045*540,.045
def blocos_para_linhas(E,X0,Y0,W,H,lx,ly,lw,lh,passo,b,chegam,cores):
    n=0
    for r in range(4):
        for c in range(5):
            i=f'{E.i}-b{n}';x=X0+(n*7%20%5)*W/5;y=Y0+(n*7%20//5)*H/4
            E.h+=caixa(x,y,W/5+1,H/4+1,f'background:{cores[n%len(cores)]};z-index:5;opacity:0',i)
            t0=E.t(b);t1=E.t(chegam[r]);q=min(t1-t0-.02,.5);tx=lx+c*lw/5-x;ty=ly+r*passo-y
            E.js(f'tl.set("#{i}",{{opacity:1}},{t0:.3f});tl.fromTo("#{i}",{{x:0,y:0,rotation:0}},{{x:{(-1)**n*(60+n*14)},y:{-120-37*(n%6)},rotation:{(-1)**n*50},duration:{t1-t0-q+.02:.3f},ease:"power2.out",immediateRender:false}},{t0:.3f});tl.fromTo("#{i}",{{x:{(-1)**n*(60+n*14)},y:{-120-37*(n%6)},rotation:{(-1)**n*50},scale:1}},{{x:{tx:.0f},y:{ty:.0f},rotation:0,scale:1.02,duration:{q:.3f},ease:"power3.in",immediateRender:false}},{t1-q:.3f});tl.set("#{i}",{{opacity:0}},{t1+.03:.3f});')
            n+=1
# as questões moram dentro das matérias
QS=[('CPF é um dado pessoal.',1),('Lei não se revoga.',0),('A mediana é o valor do meio.',1),('Vai crase antes de verbo.',0)]
def linhas(E,lx,ly,lw,lh,passo,chegam):
    for k,(d,c,n,s) in enumerate(MATS):
        E.h+=linha(f'{E.i}-l{k}',d,c,n,s,lx,ly+k*passo,lw,lh);E.surge(f'l{k}',chegam[k],'scale:.94',.25);E.som('pop',chegam[k],.2)
def manda(f,k0,ox,oy,e,m=1):
    """8 batidas: caem os três, o quadradinho quebra tudo e vira matéria"""
    E=Lugar(f,'manda',ox,oy,e,k0,m,fica=16.4,zmax=8/e,antes=1.2);chegam=(5,5.5,6,6.5)
    E.h+=caixa(-900,930,6000,6,'background:#ffffff30')
    doc=caixa(44,50,120,54,'background:#d3303b;border-radius:12px;font-size:32px;font-weight:800;display:grid;place-items:center','','PDF')+'<div class="a" style="left:44px;top:130px;font-size:50px;font-weight:800;color:#1c1c20">Edital</div>'+''.join(caixa(44,215+38*q,[330,310,330,270,330,320,200,330][q],14,'background:#c9c9cf;border-radius:7px') for q in range(8))
    obj=[(990,350,420,580,f'background:#fff;border-radius:18px',doc),(1460,430,360,500,'background:#f2b705;border-radius:14px 30px 30px 14px;border-left:26px solid #574100',f'<svg class="a" style="left:32px;top:120px" width="270" height="270" viewBox="0 0 200 200">{FORMAS["livro"]("#fff0b8","#574100")}</svg>'),
         (1870,610,570,320,'background:#0c0c0e;border-radius:40px;display:grid;place-items:center','<svg width="130" height="130" viewBox="0 0 100 100"><path fill="#fff" d="M22 10h14v10h14v10h14v10h14v20H64v10H50v10H36v10H22z"/></svg>')]
    for k,(x,y,w,h,est,d) in enumerate(obj):
        E.h+=caixa(x,y,w,h,est+';z-index:4;opacity:0',f'manda-o{k}',d);t=E.t(k+1)
        E.js(f'tl.set("#manda-o{k}",{{opacity:1}},{t-.4:.3f});tl.fromTo("#manda-o{k}",{{y:-1200,rotation:{[-9,7,-6][k]}}},{{y:0,rotation:0,duration:.4,ease:"power2.in"}},{t-.4:.3f});tl.fromTo("#manda-o{k}",{{scaleY:1}},{{scaleY:.93,duration:.05,yoyo:true,repeat:1,transformOrigin:"50% 100%",immediateRender:false}},{t:.3f});tl.set("#manda-o{k}",{{opacity:0}},{E.t(4):.3f});')
        E.golpe(k+1,9,'impact-bass-2' if not k else 'pop',.3)
    E.h+=tit('manda-t',90,250,150,[('Manda PDF,',1),('livro,',1),('vídeo.',1)])
    E.js(f'document.querySelectorAll("#manda-t .w").forEach((e,q)=>tl.fromTo(e,{{opacity:0,y:50}},{{opacity:1,y:0,duration:.18,ease:"power3.out"}},{json.dumps([round(E.t(q)-.03+(.12 if not q else 0),3) for q in range(4)])}[q]));')
    LX,LY,LW,LH,P=2650,110,1560,190,215
    blocos_para_linhas(E,990,380,1450,550,LX,LY,LW,LH,P,4,chegam,['#fff','#f2b705','#e9e9ee','#26262b'])
    linhas(E,LX,LY,LW,LH,P,chegam)
    E.salta(0,640,838,200,d=.6);E.salta(3,1000,258,220);E.salta(4,1500,838,330,d=min(.55,E.t(4)-E.t(3.1)));E.golpe(4,30,'impact-bass-1',.5);E.salta(5,2700,LY-92,420,d=.55);E.salta(6,3300,LY-92,90);E.salta(7,3900,LY-92,90)
    E.ceu(-1.1,'#0b4637',960,540,.5);E.cam(0,1205,590,.75,0,1.6,(20,0,.03,1.5));E.cam(4,1560,600,1.05,2.5,.5);E.cam(5.5,3380,520,.98,-2,1.25,(80,20,.07,1.5));E.fecha()
    return E,LX,LY,LW,P
PE=.09
def treino(f,k0,pai,LX,LY,LW,P,m=1,passo=2):
    """2 batidas por questão: chega, responde"""
    for k,(txt,ok) in enumerate(QS):
        d,cor,nome,_=MATS[k];c,fu,cl=TONS[cor];i=f'q{k}'
        ox,oy,e=pai.dentro(LX+LW-PE*1920-26,LY+k*P+46,PE);E=Lugar(f,i,ox,oy,e,k0+m*passo*k,m,fica=99,antes=m*passo*k+3)
        o=f'<svg class="a" style="left:1240px;top:120px;opacity:.55" width="640" height="640" viewBox="0 0 200 200">{FORMAS[d](c,fu)}</svg>'
        o+=''.join(caixa(120+170*q,92,154,16,f'background:{"#fff" if q<=k else "#ffffff40"};border-radius:8px') for q in range(10))
        o+=f'<div class="a" style="left:120px;top:160px;font-size:48px;font-weight:650;color:{cl}">{nome}</div><div class="a" style="left:120px;top:255px;width:1240px;font-size:140px;line-height:1.06;font-weight:650;letter-spacing:-.03em">{txt}</div>'
        o+=f'<div class="bt" id="{i}-sim" style="left:120px;top:760px;width:720px;height:210px;background:#2f6bff">{sinal(1,96)}Certo</div><div class="bt" style="left:880px;top:760px;width:720px;height:210px;background:#d3303b">{sinal(0,96)}Errado</div>'
        # clicou certo quando era errado: vermelho
        o+=caixa(480-1900,865-1900,3800,3800,f'background:{"#2f6bff" if ok else "#d3303b"};border-radius:50%',f'{i}-f')+f'<div class="t" id="{i}-s" style="display:grid;place-items:center">{sinal(ok,680)}</div>'
        E.h=f'<div class="a" data-layout-allow-overlap data-layout-allow-occlusion style="left:0;top:0;width:1920px;height:1080px;overflow:hidden;border-radius:90px;background:{fu}">{o}</div>'
        if k>1: E.fecha();continue
        t=E.t(passo/2)
        E.js(f'tl.fromTo("#{i}-f",{{scale:0}},{{scale:1,duration:.26,ease:"power2.in"}},{t:.3f});tl.fromTo("#{i}-s",{{scale:.3,opacity:0}},{{scale:1,opacity:1,duration:.26,ease:"back.out(1.7)"}},{t+.16:.3f});')
        E.salta(0,1194,668,60 if not k else 300,d=.5);E.salta(passo/2,434,668,230)
        E.cam(0,960,540,.94,[2,-3,3,-2][k],1.5 if not k else .8,(0,0,.1,[-2,2,-2,2][k]));E.golpe(passo/2,12 if ok else 24,'click-soft' if ok else 'impact-bass-2',.5 if ok else .4)
        if k==0:E.ceu(-1,'#1d1214')
        E.fecha()
    return no_telefone(f,k0+m*passo*2,*pai.dentro(LX+LW+260,LY+46,PE),m,passo)
def no_telefone(f,k0,ox,oy,e,m,passo,ink='#2b1d00',fundo='#f2b705',desenho='#dba400'):
    """a câmera se afasta: a questão está num telefone, e o placar anda do lado"""
    E=Lugar(f,'fone',ox,oy,e,k0,m,fica=99,antes=2);X,Y,H=1140,140,860;q=H/844
    E.h+=espiral('fone-e',980,-160,1300,desenho);E.js(f'tl.fromTo("#fone-e",{{rotation:-14}},{{rotation:10,duration:{E.t(2*passo)-E.t(-1):.3f},ease:"none"}},{E.t(-1):.3f});')
    E.diz('t',120,170,166,[('Cabe na',1),('fila do pão.',0)],0,passo/4,ink)
    for n,(ok,x,de) in enumerate(((1,120,7),(0,520,2))):
        E.h+=caixa(x,650,360,190,f'background:{"#2f6bff" if ok else "#d3303b"};border-radius:56px;z-index:4',f'fone-p{n}',f'<div class="a" style="left:40px;top:40px">{sinal(ok,110)}</div>'+''.join(f'<div class="a" id="fone-n{n}{z}" style="left:190px;top:22px;font-size:128px;font-weight:850;line-height:1.1;opacity:{1-z}">{de+z}</div>' for z in (0,1)))
        E.surge(f'p{n}',.25+.25*n,'scale:.6,y:80',.3);t=E.t(passo*(.5+n))
        E.js(f'tl.set("#fone-n{n}0",{{opacity:0}},{t+.1:.3f});tl.set("#fone-n{n}1",{{opacity:1}},{t+.1:.3f});tl.fromTo("#fone-p{n}",{{scale:1}},{{scale:1.14,duration:.09,yoyo:true,repeat:1,ease:"power2.out",immediateRender:false}},{t+.1:.3f});')
    E.h+=celular('fone-c',X,Y,H,questao('fone-q0',2,*QS[2])+questao('fone-q1',3,*QS[3]),onda('fone-d-o')+dedo('fone-d'))
    gira(E,'fone-c',-1,2*passo,(-26,8,5),(9,2,-2))
    E.js(f'tl.fromTo("#fone-q1",{{x:392}},{{x:0,duration:.3,ease:"power3.inOut"}},{E.t(passo)-.16:.3f});')
    p=passo/2;anda(E,'fone-d',[(-1,330,1060),(p,104,712,.8),(2*p,190,880,.6),(3*p,104,712,.6),(4*p,240,1080,.7)])
    for n in (0,1): b=p*(1+2*n);toca(E,'fone-d',b,104,712,1.3);responde(E,f'fone-q{n}',b);E.golpe(b,24 if n else 12,'impact-bass-2' if n else None,.4)
    top=Y-15*q-92;E.salta(0,X+150,top,320,d=.6)
    for z in range(1,int(2*passo*m)): E.salta(z/m,X+150,top,150 if z/m in (p,3*p) else 90)
    E.ceu(-.45,fundo,X+200,570);E.cam(0,960,540,.93,-2.5,.95,(60,0,.06,1.5),.3);E.cam(passo,925,565,1.0,2,.7 if passo<4 else 2.2,(25,0,.03,-1.5));E.fecha();return E
def voa(E,el,t,d,x0,x1,y0,y1,alt,r=0):
    topo=min(y0,y1)-alt
    E.js(f'tl.fromTo("#{el}",{{x:{x0}}},{{x:{x1},duration:{d:.3f},ease:"none",immediateRender:false}},{t-d:.3f});tl.fromTo("#{el}-y",{{y:{y0},rotation:0}},{{y:{topo},rotation:{r},duration:{d/2:.3f},ease:"power1.out",immediateRender:false}},{t-d:.3f});tl.fromTo("#{el}-y",{{y:{topo},rotation:{r}}},{{y:{y1},rotation:0,duration:{d/2:.3f},ease:"power1.in",immediateRender:false}},{t-d/2:.3f});')
def ficha(f,k0,ox,oy,e,m=1,do_painel=True,pousos=(1,3,5,7),fim=None,titulo=(('Errou?',1),('Ela volta.',0)),abre=True,luz=None,com_mao=False,esc=.5):
    """8 batidas: a questão errada vira ficha e volta em 1, 3 e 9 dias"""
    E=Lugar(f,'ficha',ox,oy,e,k0,m,fica=99,antes=1 if do_painel else 3);W,H=680,440;y=930-H
    face='position:absolute;inset:0;border-radius:44px;backface-visibility:hidden;display:grid;place-items:center;';xs=[300,2060,3660,5260]
    E.h+=caixa(-500,930,7400,8,'background:#ffffff38')+f'<div class="a" id="ficha-c" style="left:0;top:0;width:{W}px;height:{H}px;z-index:10;opacity:0"><div id="ficha-c-y" style="position:absolute;inset:0"><div id="ficha-v" style="position:absolute;inset:0;transform-style:preserve-3d"><div style="{face}background:#d3303b">{sinal(0,270)}</div><div style="{face}background:#d3dfff;color:#152c6e;transform:rotateY(180deg);padding:44px;font-size:72px;font-weight:700;line-height:1.1"><span>O que a lei chama de titular?</span></div><div id="ficha-ok" style="{face}background:#2f6bff;transform:rotateY(180deg);opacity:0">{sinal(1,280)}</div></div></div></div>'
    ts=[E.t(b) for b in pousos]
    if fim: ts[3]=fim
    x0=-1480 if do_painel else 300
    E.js(f'tl.set("#ficha-c",{{x:{x0},opacity:0}},0);tl.set("#ficha-c-y",{{y:{320 if do_painel else y}}},0);tl.set("#ficha-c",{{opacity:1}},{E.t(0) if do_painel else max(0,E.t(-2)):.3f});tl.set("#ficha-v",{{transformPerspective:1800}},0);')
    if do_painel:
        E.js(f'tl.fromTo("#ficha-v",{{scale:{esc}}},{{scale:1,duration:.3,ease:"power2.out"}},{E.t(0):.3f});');voa(E,'ficha-c',ts[0],min(.5,ts[0]-E.t(0)),x0,xs[0],320,y,260,-12)
    tv=E.t(pousos[0]+1);E.js(f'tl.fromTo("#ficha-v",{{rotationY:0}},{{rotationY:180,duration:.32,ease:"power2.inOut",immediateRender:false}},{tv-.16:.3f});')
    E.salta(pousos[0],xs[0]+294,y-92,300,t=ts[0],d=.5)
    for k in (1,2,3):
        d=min(.62,(ts[k]-ts[k-1])*.7);voa(E,'ficha-c',ts[k],d,xs[k-1],xs[k],y,y,280,10 if k%2 else -8);E.salta(0,xs[k]+294,y-92,330,d=d,t=ts[k]);E.golpe(0,13,'impact-bass-2',.3,t=ts[k])
        E.h+=f'<div class="a" id="ficha-m{k}" style="left:{xs[k]}px;top:965px;width:{W}px;text-align:center;font-size:130px;font-weight:800;letter-spacing:-.03em">{["","1 dia","3 dias","9 dias"][k]}</div>'+caixa(xs[k]+W/2-24,910,48,48,'background:#fff;border-radius:12px')
        E.js(f'tl.fromTo("#ficha-m{k}",{{opacity:.25,scale:.8}},{{opacity:1,scale:1,duration:.24,ease:"back.out(2)"}},{ts[k]-.03:.3f});')
        E.cam(0,xs[k]+[0,300,330,340][k],660,[0,.9,.95,1.08][k],[0,2.5,-2.5,0][k],0,(110,0,.05,-1),.1,t=ts[k],seg=d+.12)
    E.js(f'tl.set("#ficha-ok",{{opacity:1}},{ts[3]-.18:.3f});tl.fromTo("#ficha-v",{{rotationY:180,scale:1}},{{rotationY:540,scale:1.06,duration:.42,ease:"power2.inOut",immediateRender:false}},{ts[3]-.3:.3f});');E.som('click-soft',0,.5,t=ts[3])
    if luz: E.js(f'tl.fromTo("#ficha-c",{{opacity:.16}},{{opacity:1,duration:.1,immediateRender:false}},{luz:.3f});tl.set("#ficha-c",{{opacity:.16}},.01);');E.f.ests['ficha']['janelas'][0][0]=0;E.ceu(pousos[1],'#152c6e',xs[1]+340,700)
    if com_mao: E.h+=mao('ficha',4850,560,230);estalar(E,'ficha',ts[3]);E.som('estalo',0,.9,t=ts[3]-.05)
    E.diz('t',1100,60,180,list(titulo),pousos[0]+.5);E.h=E.h.replace('letter-spacing:-.035em;z-index:20','');E.js('document.querySelector("#ficha-t").style.zIndex=1;')
    if abre:
        E.cam(pousos[0],960,510,.86,-1.5,.95,(140,0,.04,1),.15)
        E.ceu(0 if do_painel else -.5,'#152c6e',x0+300,540)
    E.fecha();return E.g(6400,0)
AULAS=[('Dados sensíveis','40 min','#0b4637'),('Mediana','25 min','#641c38'),('Phrasal verbs','30 min','#33206f'),('JOIN sem medo','35 min','#152c6e'),('Crase','25 min','#6e2810')]
def trilha(f,k0,ox,oy,e,m=1,n=6,total=12,fundo='#8f1d33',desenho='#a42646'):
    """n batidas subindo, depois os degraus viram a semana"""
    E=Lugar(f,'trilha',ox,oy,e,k0,m,fica=99,antes=2);L,A=370,130;nomes=['LGPD','Média','Phrasal verbs','JOIN','Crase','Revisão'][:n];dias=['Seg','Ter','Qua','Qui','Sex','Sáb']
    E.diz('t',60,-30 if n>4 else 90,165,[('Um passo',1),('de cada vez.',0)],.5)
    tf=E.t(n);w=n*L-16;pad,ty,th=(70,-190,1280) if n>4 else (130,-60,1080);sw=w+2*pad;bd=total-2
    E.h=espiral('trilha-e',w/2-1300,-800,2600,desenho)+f'<div class="a" id="trilha-pc" data-layout-allow-overlap data-layout-allow-occlusion style="left:0;top:0;width:{w}px;height:900px;opacity:0">{moldura(-pad,ty,sw,th)}{caixa(-pad,ty,sw,th,"background:radial-gradient(90% 70% at 20% 0%,#54131f,#160a0c);border-radius:24px")}</div>'+E.h
    E.js(f'tl.fromTo("#trilha-pc",{{opacity:0,scale:1.35}},{{opacity:1,scale:1,duration:.34,ease:"power3.out"}},{tf-.12:.3f});tl.fromTo("#trilha-e",{{opacity:0,rotation:-12}},{{opacity:1,rotation:8,duration:{E.t(total)-tf:.3f},ease:"power1.out"}},{tf-.05:.3f});')
    for k in range(n):
        y=930-(k+1)*A;x=k*L
        E.h+=caixa(x,y,L-16,1500,'background:#3a1a20;border-radius:26px;box-shadow:inset 0 3px 0 #ffffff26',f'trilha-d{k}',caixa(0,0,L-16,1500,'background:#b3263f;border-radius:26px;box-shadow:inset 0 3px 0 #ffffff50;opacity:0',f'trilha-on{k}')+f'<div class="a" id="trilha-n{k}" style="left:28px;top:26px;font-size:46px;font-weight:700;white-space:nowrap">{nomes[k]}</div><div class="a" id="trilha-s{k}" style="left:28px;top:18px;font-size:60px;font-weight:800;opacity:0">{dias[k]}</div>'
          +''.join(caixa(18,114+q*176,L-52,160,f'background:{AULAS[(k+q*2)%5][2]};border-radius:22px;font-size:36px;font-weight:650;padding:28px 22px;white-space:nowrap;opacity:0',f'trilha-a{k}{q}',f'{AULAS[(k+q*2)%5][0]}<div style="font-size:32px;font-weight:450;opacity:.8;margin-top:6px">{AULAS[(k+q*2)%5][1]}</div>') for q in range(2)))
        E.js(f'tl.fromTo("#trilha-d{k}",{{y:1200}},{{y:0,duration:.34,ease:"power4.out"}},{E.t(k-.6):.3f});tl.fromTo("#trilha-on{k}",{{opacity:0}},{{opacity:1,duration:.08}},{E.t(k):.3f});')
        E.salta(k,x+131,y-92,150 if k else 420,d=None if k else .55)
        E.js(f'tl.fromTo("#trilha-d{k}",{{y:0}},{{y:{440-y},duration:.4,ease:"power4.inOut",immediateRender:false}},{tf-.22:.3f});tl.set("#trilha-d{k},#trilha-on{k}",{{height:500}},{tf-.03:.3f});K.some(tl,"#trilha-n{k}",{tf-.1:.3f},.1);tl.fromTo("#trilha-on{k}",{{opacity:1}},{{opacity:0,duration:.2,immediateRender:false}},{tf-.05:.3f});tl.fromTo("#trilha-s{k}",{{opacity:0}},{{opacity:1,duration:.15}},{tf+.05:.3f});')
    for q in range(2):
        for k in range(n): E.surge(f'a{k}{q}',n+1+(total-n-3)/(2*n)*(q*n+k),'scale:.6',.24)
    E.som('pop',n+1,.2)
    # a seta pega uma aula e troca de dia; a outra vem para o lugar dela
    c1=n//2;c0=c1-1;gx=c1*L+190;gy=440+114+176+80;E.h+=onda('trilha-s-o').replace('z-index:8','z-index:29')+seta('trilha-s',110).replace('z-index:9','z-index:30')
    anda(E,'trilha-s',[(n+.6,w-60,ty+th-120),(bd,gx,gy,1),(bd+1,gx-L,gy,.8),(total+.6,gx-L-160,gy+120,1)]);toca(E,'trilha-s',bd,gx,gy,1.6);toca(E,'trilha-s',bd+1,gx-L,gy,1.6);ta,tb=E.t(bd),E.t(bd+1);dd=E.t(bd+1)-E.t(bd+.2)
    E.js(f'tl.fromTo("#trilha-a{c1}1",{{scale:1,rotation:0}},{{scale:1.1,rotation:-4,duration:.12,immediateRender:false}},{ta:.3f});tl.fromTo("#trilha-a{c1}1",{{x:0}},{{x:{-L},duration:{dd:.3f},ease:"power3.inOut",immediateRender:false}},{tb-dd:.3f});tl.fromTo("#trilha-a{c1}1",{{scale:1.1,rotation:-4}},{{scale:1,rotation:0,duration:.14,ease:"back.out(2)",immediateRender:false}},{tb:.3f});tl.fromTo("#trilha-a{c0}1",{{x:0}},{{x:{L},duration:{dd*.8:.3f},ease:"power3.inOut",immediateRender:false}},{tb-dd*.8:.3f});')
    for p in range(n,total): E.salta(p,w/2+[-46,200,-300][(p-n)%3],ty-sw*.016-92,240 if p==n else 110,d=.5)
    E.golpe(n,18,'impact-bass-2',.35);E.ceu(-.3,'#120809',200,900);E.ceu(n-.1,fundo,w/2,500,.45);cy=ty+th/2
    E.cam(0,520,700,1.02,-4,1,(L*(n-1)*.72,-A*(n-1)*.8,.03,5));z=min(1920/(sw*1.22),1080/(th*1.17));E.cam(n,w/2,cy-10,z,2,.7,(0,0,.05,-2),.1);E.cam(bd,gx-L/2-70,cy+90,z*1.26,-1.5,.9,(-60,10,.04,1));E.fecha();w+=pad;return E.g(w+900,-300)
def mcp(f,k0,ox,oy,e,m=1,liga=4,pop0=8,pp=1,tit0=13.5,total=16,msg=(4.5,6.2),rap=False):
    """o diferencial: liga o assistente e ele monta tudo dentro do Kai"""
    E=Lugar(f,'mcp',ox,oy,e,k0,m,fica=99,antes=2);ink='#fff' if rap else '#3a1002';pl,plt=('#fff','#0c0c0e') if rap else ('#0c0c0e','#fff')
    pops=[8,8.78,9.5,10,10.78,11.5] if rap else [pop0+pp*q for q in range(6)]
    E.diz('t',200,60,150,[('Conecta o seu assistente.',1)],0,.5,ink)
    for q,(x,bg,cor,p,n) in enumerate([(200,'#fff','#d97757',CLAUDE,'Claude'),(720,'#fff','#0c0c0e',CHATGPT,'ChatGPT')]):
        E.h+=caixa(x,300,460,560,f'background:{bg};border-radius:90px;z-index:6;color:#1a0c0f;text-align:center;font-size:72px;font-weight:750;padding-top:400px',f'mcp-a{q}',f'<svg class="a" style="left:95px;top:85px" width="270" height="270" viewBox="0 0 24 24"><path fill="{cor}" fill-rule="evenodd" d="{p}"/></svg>{n}');E.surge(f'a{q}',.5+q*.5 if m*liga>3 else .5,'scale:.5',.3)
    # cabo: vai de quina em quina, e a câmera vai junto do plugue
    KX=4300;pts=[(1180,580),(1750,580),(1750,800),(2600,800),(2600,330),(3400,330),(3400,560),(KX-330,560)];seg=[abs(a[0]-b[0])+abs(a[1]-b[1]) for a,b in zip(pts,pts[1:])];tot=sum(seg)
    a,b=E.t(1.6),E.t(liga)-.13
    dp='M'+' L'.join(f'{x} {y}' for x,y in pts);E.h+=f'<svg class="a" style="left:0;top:0;overflow:visible;z-index:3" width="10" height="10"><path d="{dp}" fill="none" stroke="{ink}" stroke-width="44" pathLength="100" stroke-dasharray="100 100" id="mcp-cabo"/><path d="{dp}" fill="none" stroke="{"#e0294f" if rap else "#fff"}" stroke-width="20" pathLength="100" stroke-dasharray="0 100" id="mcp-luz" opacity="0"/></svg>'
    E.js(f'tl.fromTo("#mcp-cabo",{{strokeDashoffset:100}},{{strokeDashoffset:0,duration:{b-a:.3f},ease:"none"}},{a:.3f});')
    E.h+=caixa(0,-130,330,260,'z-index:7;opacity:0','mcp-pl',caixa(-120,108,130,44,f'background:{ink}')+caixa(230,50,130,44,'background:#c9c9cf')+caixa(230,166,130,44,'background:#c9c9cf')+caixa(0,0,250,260,f'background:{pl};color:{plt};border-radius:44px;display:grid;place-items:center;font-size:92px;font-weight:850;letter-spacing:-.04em','','MCP'))
    t=a;E.js(f'tl.set("#mcp-pl",{{opacity:1}},{a:.3f});')
    for q,(p0,p1) in enumerate(zip(pts,pts[1:])):
        d=(b-a)*seg[q]/tot;E.js(f'tl.fromTo("#mcp-pl",{{x:{p0[0]-20},y:{p0[1]}}},{{x:{p1[0]-20},y:{p1[1]},duration:{d:.3f},ease:"none"{"" if q==0 else ",immediateRender:false"}}},{t:.3f});')
        t+=d
    tl_=E.t(liga);E.js(f'tl.fromTo("#mcp-pl",{{x:{pts[-1][0]-20}}},{{x:{pts[-1][0]+68},duration:.1,ease:"power3.in",immediateRender:false}},{tl_-.1:.3f});tl.fromTo("#mcp-kai",{{x:0}},{{x:34,duration:.05,yoyo:true,repeat:1,immediateRender:false}},{tl_:.3f});tl.fromTo("#mcp-kai",{{backgroundColor:"#2a1a1d"}},{{backgroundColor:"#8f1d33",duration:.12,immediateRender:false}},{tl_:.3f});')
    itens=[('Resumos',capa,'livro','amarelo'),('Questões',None,sinal(1,150),'#2f6bff'),('Fichas',capa,'baloes','roxo'),('Trilha',None,f'<svg width="190" height="190" viewBox="0 0 200 200">{FORMAS_2["trilha"]}</svg>','#0b7a5a'),('Cronograma',None,f'<svg width="190" height="190" viewBox="0 0 200 200">{FORMAS_2["semana"]}</svg>','#d8571f'),('Simulado',capa,'grafico','rosa')]
    g=f'<svg class="a" style="left:70px;top:50px" width="270" height="162" viewBox="0 10 184 110">{LOGO}<path fill="#fff" d="M168 20h16v16h-16zM105 73h24v24h-24z"/></svg><div class="a" style="right:80px;top:78px;font-size:80px;font-weight:750">Estatística</div>'
    for q,(n,cp,d,c) in enumerate(itens):
        x,y=60+(q%3)*540,260+(q//3)*380
        ic=capa('',d,c,'left:135px;top:30px;width:230px;height:210px;border-radius:44px') if cp else caixa(135,30,230,210,f'background:{c};border-radius:44px;display:grid;place-items:center','',d)
        g+=caixa(x,y,500,350,'background:#1d0a0e;border-radius:50px;text-align:center;font-size:62px;font-weight:750;padding-top:254px;opacity:0',f'mcp-i{q}',ic)[:-6]+n+'</div>'
        t=E.t(pops[q]);E.surge(f'i{q}',0,'y:-160,scale:.6',.26,t=t);E.som('pop',0,.26,t=t)
        E.js(f'tl.set("#mcp-luz",{{opacity:1}},{t-.24:.3f});tl.fromTo("#mcp-luz",{{attr:{{"stroke-dasharray":"8 100"}},strokeDashoffset:-55}},{{attr:{{"stroke-dasharray":"8 100"}},strokeDashoffset:-100,duration:.24,ease:"power1.in"}},{t-.24:.3f});')
        if pp>=1 or q%2==0:E.salta(0,KX+x+204,y-92+30,190 if q!=3 else 260,t=t)
    E.h+=caixa(KX,0,1700,1030,'background:#2a1a1d;border-radius:80px;z-index:5;box-shadow:inset 0 4px 0 #ffffff30','mcp-kai',g+caixa(-2,440,40,240,'background:#0c0c0e;border-radius:0 24px 24px 0'))
    E.h+=caixa(2420,-420,1640,430,'background:#fff;color:#1a0c0f;border-radius:90px 90px 24px 90px;font-size:108px;font-weight:700;line-height:1.14;padding:88px 84px;z-index:8;opacity:0','mcp-msg',' '.join(f'<span id="mcp-w{q}">{w}</span>' for q,w in enumerate('Monta meu estudo de Estatística, é dia 12.'.split())))
    if rap: E.js(''.join(f'tl.set("#mcp-w{q}",{{opacity:0}},0);tl.set("#mcp-w{q}",{{opacity:1}},{E.t(b):.3f});' for q,b in enumerate((5,5.33,5.5,5.77,6,6.5,6.77,7))))
    E.surge('msg',msg[0],'scale:.7,y:120',.32);E.som('pop',msg[0],.3)
    E.diz('fim',KX-160,-250,176,[('Ele monta, você estuda.',1)],tit0,.5,ink)
    E.h+=celular('mcp-c',KX+1890,40,960,TELA('cel-estudo',390)+questao('mcp-q',2,*QS[2]),onda('mcp-d-o')+dedo('mcp-d'));b=math.ceil(tit0+.6);E.js(f'tl.fromTo("#mcp-q",{{x:392}},{{x:0,duration:.28,ease:"power3.out"}},{E.t(b)+.08:.3f});tl.fromTo("#mcp-c",{{y:1500}},{{y:0,duration:.5,ease:"back.out(1.2)"}},{E.t(tit0)-.3:.3f});')
    gira(E,'mcp-c',tit0-.6,total,(-30,6,8),(6,1,-3));anda(E,'mcp-d',[(tit0-.4,330,1080),(b,72,180,.8),(b+1,104,712,.7),(total+1,260,1000,.8)]);toca(E,'mcp-d',b,72,180,1.2);
    if b+1<total: toca(E,'mcp-d',b+1,104,712,1.3);responde(E,'mcp-q',b+1)
    E.js(f'K.some(tl,"#mcp-msg",{E.t(tit0)-.25:.3f},.2);')
    E.salta(0,404,208,300,d=.55);E.salta(1,924,208,160);E.salta(liga,KX+800,-92,420,d=min(.7,(E.t(liga)-E.t(1))*.5));E.salta(msg[1]+.0,KX+500,-92,120)
    for p in range(math.floor(pops[-1])+1,total): E.salta(p,KX+800+((p%2)*260-130) if p<tit0 else KX+2066,-92 if p<tit0 else -69,120 if p<tit0 else 170)
    E.ceu(-.6,'#0c0c0e' if rap else '#ff7a45',500,600)
    if rap: E.ceu(liga,'#e0294f',KX,560,.12)
    E.golpe(liga,34,'impact-bass-1',.65)
    E.cam(0,1020,500,.88,0,1.2,(50,20,.05,-1.5),.25);cd=E.t(liga)-E.t(1.7)
    E.cam(liga,KX-60,560,1.15,2,0,(20,0,.05,0),.18,seg=cd,solta=True)
    if rap:
        E.cam(liga,KX+330,520,1.0,-5,0,(60,0,.12,4));E.cam(5,3240,-190,1.02,3,0,(0,0,.08,-2));E.cam(7,3240,-190,1.3,-4,0,(0,0,-.2,3))
        for q,b in enumerate(pops): E.cam(b,KX+60+(q%3)*540+250,260+(q//3)*380+165,[1.9,1.6][q%2],[-5,4,-3,6,-4,3][q],0,(0,0,.12,[3,-3][q%2]))
        E.cam(12,KX+1110,400,.63,-2,0,(20,0,.03,2));E.cam(14,KX+2060,520,1.05,4,0,(0,0,.06,-2));E.fecha();return E
    E.cam(msg[0],4080,260,.49,-1.5,.6,(60,20,.05,1));E.cam(pop0-.1,KX+850,520,.98,1.5,1,(0,20,.06,-3));E.cam(tit0+.4,KX+1110,400,.63,-1,.9,(20,0,.03,2));E.fecha();return E
def duvidas(f,k0,ox,oy,e,m=1,mapa=None,ink='#fff',fundo='#0b4637',desenho='#0f5a47',resp='#c9f5e6',tr='#0b3a2d'):
    """8 batidas: a câmera desce a página até o trecho"""
    E=Lugar(f,'duvidas',ox,oy,e,k0,m,fica=99,antes=2,mapa=mapa);R=random.Random(3)
    SX,SY,SW=-1980,110,1500;q=SW/1920;p_=lambda x,y:(x*q,y*q)
    E.diz('t',-2900,250,170,[('Pergunta',1),('pro seu',0),('material.',0)],-.4,.35,ink)
    tela=TELA('duvidas-vazia',1920)+f'<div class="a" id="duvidas-i" style="inset:0;clip-path:inset(28% 0 72% 0)">{TELA("duvidas",1920)}</div>'+caixa(395,255,446,54,'overflow:hidden','',f'<div class="a" id="duvidas-q" data-layout-ignore style="left:14px;top:9px;font-size:26px;font-weight:500;white-space:nowrap">{letras("Qual a diferença entre controlador e operador?")}</div>')
    E.h+=espiral('duvidas-e',-2500,-560,2300,desenho)+f'<div class="a" id="duvidas-pc" data-layout-allow-overlap data-layout-allow-occlusion style="left:{SX}px;top:{SY}px;width:{SW}px;height:{SW/1.6}px;z-index:3">{moldura(0,0,SW,SW/1.6)}<div class="a" style="inset:0;overflow:hidden;border-radius:18px"><div class="a" style="left:0;top:0;width:1920px;height:1200px;transform:scale({q});transform-origin:0 0">{tela}</div></div>{onda("duvidas-s-o")}{seta("duvidas-s",70)}</div>'
    gira(E,'duvidas-pc',-1,8,(16,4,0),(-5,1,0));E.js(f'tl.fromTo("#duvidas-e",{{rotation:-10}},{{rotation:12,duration:{E.t(8)-E.t(-1):.3f},ease:"none"}},{E.t(-1):.3f});K.escreve(tl,"#duvidas-q",{E.t(1.1):.3f},{E.t(2.6)-E.t(1.1):.3f});tl.fromTo("#duvidas-q",{{x:0}},{{x:-190,duration:{E.t(2.6)-E.t(2):.3f},ease:"none",immediateRender:false}},{E.t(2):.3f});tl.set("#duvidas-q",{{opacity:0}},{E.t(4.5):.3f});tl.fromTo("#duvidas-i",{{clipPath:"inset(28% 0 72% 0)"}},{{clipPath:"inset(28% 0 0% 0)",duration:.5,ease:"power3.out"}},{E.t(5)-.04:.3f});')
    F1,F2=p_(600,285),p_(950,290);anda(E,'duvidas-s',[(-.8,1100,800),(1,*F1,.9),(3,*F2,.8),(5,F2[0]-60,F2[1]+290,.8)]);toca(E,'duvidas-s',1,*F1,1.2);toca(E,'duvidas-s',3,*F2,1.2)
    pg='<div class="a" style="left:110px;top:110px;font-size:84px;font-weight:800;color:#1c1c20">Lei 13.709</div>'
    for q in range(34):
        y=260+q*58
        if not 1180<y<1480: pg+=caixa(110,y,R.choice([1240,1180,1220,860,1240]),20,'background:#cfcfd4;border-radius:10px')
    pg+=caixa(80,1200,1330,250,'background:#8f1d33;border-radius:24px','duvidas-m')+f'<div class="a" id="duvidas-mt" style="left:120px;top:1232px;width:1270px;font-size:72px;font-weight:700;line-height:1.28;color:#1a1a1e">Controlador: a quem competem as decisões sobre os dados</div>'
    E.h+=caixa(0,0,1500,2300,'background:#fff;border-radius:30px;z-index:2;box-shadow:0 30px 80px #00000040','duvidas-pg',pg)
    t=E.t(4);E.js(f'tl.fromTo("#duvidas-m",{{scaleX:0}},{{scaleX:1,duration:.2,ease:"power3.out",transformOrigin:"0% 50%"}},{t-.04:.3f});tl.fromTo("#duvidas-mt",{{color:"#1a1a1e"}},{{color:"#ffffff",duration:.12}},{t:.3f});');E.golpe(4,16,'impact-bass-2',.35)
    E.h+=caixa(-960,660,1000,400,f'background:{resp};color:{tr};border-radius:18px 70px 70px 70px;font-size:92px;font-weight:750;line-height:1.12;padding:60px 64px;opacity:0;z-index:12','duvidas-r','Um decide, o outro executa.<div style="font-size:52px;font-weight:500;opacity:.75;margin-top:22px">Lei 13.709, página 3</div>');E.surge('r',5,'x:200,scale:.8',.3);E.som('pop',5,.3)
    top=SY-SW*.016-92;E.salta(0,-1300,top,350,d=.6);E.salta(1,-1300,top,110);E.salta(2,-1300,top,110);E.salta(3,150,-92,300);E.salta(4,1300,1108,500,d=min(.6,E.t(4)-E.t(3.1)));E.salta(5,-500,568,330);E.salta(7,-300,568,120)
    E.ceu(-.5 if not mapa else 0,fundo,-1600,400,.5 if not mapa else .1);E.cam(0,-1740,560,.73,1.5,1.2,(30,0,.03,-1.5),.2);E.cam(2.05,-1390,340,1.85,-2,.85,(110,0,.04,1.5));E.cam(4,745,1330,1.3,-3,.85,(0,0,.05,1));E.cam(5,-930,560,.86,1,.7,(-40,10,.06,-1));E.fecha();return E
def simulado(f,k0,ox,oy,e,m=1,vira=4,total=8,nota=78.3,rap=False):
    E=Lugar(f,'simulado',ox,oy,e,k0,m,fica=99,antes=2);R=random.Random(7)
    E.diz('t',110,70,150,[('Simulado com nota.',1)],0,.25 if rap else .5,'#fff' if rap else '#3b0716')
    E.h+=f'<div class="a" style="left:110px;top:330px;font-size:360px;font-weight:800;letter-spacing:-.05em;font-variant-numeric:tabular-nums;display:flex;align-items:baseline;gap:26px" data-layout-allow-overlap><span id="simulado-h">120</span><span style="font-size:110px;font-weight:600;letter-spacing:0">min</span></div>'
    E.js(f'K.conta(tl,"#simulado-h",{E.t(0):.3f},{E.t(2 if rap else vira-.3)-E.t(0):.3f},120,0,0,"none");')
    n=int(round((vira-.5)*4));por=30/n
    for k in range(30):
        x,y=1060+(k%6)*150,290+(k//6)*142;ok=R.random()<.8;t=E.t([.5,1,1.5,1.77,2][k//6]) if rap else E.t(.25+.25*int(k/por))
        E.h+=caixa(x,y,126,118,f'background:{"#2b2b30" if rap else "#641c38"};border-radius:30px','',caixa(0,0,126,118,f'background:{"#2f6bff" if ok else "#d3303b"};border-radius:30px;display:grid;place-items:center',f'simulado-h{k}',sinal(ok,76)));E.js(f'tl.fromTo("#simulado-h{k}",{{opacity:0,scale:.3}},{{opacity:1,scale:1,duration:.16,ease:"back.out(2)"}},{t-.03:.3f});')
    E.salta(0,300,298,300,d=.55)
    for b in range(1,int(vira)): E.salta(b,1077+150*((b*2)%6),198,120)
    # outra câmera: a nota
    t=E.t(vira);NY=2600
    E.h+=f'<div class="a" id="simulado-n" style="left:-400px;width:2720px;top:{NY}px;text-align:center;font-size:760px;line-height:1;font-weight:850;letter-spacing:-.06em;font-variant-numeric:tabular-nums">0</div>'
    E.js(f'K.conta(tl,"#simulado-n",{t:.3f},{E.t(vira+1)-t:.3f},0,{nota},1);');E.diz('mais',330,NY+845,110,[('12,5 a mais que no último',1)],vira+(2 if rap else 1.5),.25)
    E.salta(vira,914,NY-20,500,d=.35)
    for b in range(int(vira)+1,total): E.salta(b,914+(b%2)*360-180*(b%2>0)*0,NY-20,160)
    E.golpe(vira,30,'impact-bass-1',.55);E.ceu(0 if rap else -.5,'#0c0c0e' if rap else '#f2648f',300,400,.1 if rap else .5);E.f.ceus.append(dict(t=round(t,3),c='#2f6bff',x=E.g(960,NY+400)[0],y=E.g(960,NY+400)[1],d=.35))
    if rap:
        for b in (.5,1,1.5,1.77,2): E.golpe(b,[14,22][b>=1],'impact-bass-2',.3)
        E.cam(0,1010,540,.92,-2,0,(0,0,.04,1));E.cam(1,1450,520,1.35,4,0,(0,0,.05,0));E.cam(1.5,1450,700,1.6,-5,0);E.cam(2,1010,540,.95,0,0,(20,20,.5,0))
        E.cam(vira,960,NY+400,1.06,-5,0,(0,0,-.05,3));E.cam(vira+.78,620,NY+380,1.7,6,0,(0,0,.1,0));E.cam(vira+1,1450,NY+420,1.7,-6,0,(0,0,.1,0));E.cam(vira+2,960,NY+460,.88,0,0,(0,0,.1,-2));E.fecha();return E
    E.cam(0,1010,540,.92,-1.5,1.2,(40,20,.06,2.5),.2);E.cam(vira,960,NY+400,1.06,-5,0,(0,0,-.05,3));E.cam(vira+1.5,960,NY+460,.9,0,.9,(0,0,.07,-1));E.fecha();return E
CEUS_COR=['#36101a','#12214f','#0a3b2a','#2b1550','#36101a']
def cor(f,k0,ox,oy,e,m=1,trocas=(2,4,6),abs0=None,com_mao=False,total=8):
    E=Lugar(f,'cor',ox,oy,e,k0,m,fica=99,antes=2);cx,cy=1660,770
    ts=[E.t(b) for b in trocas]
    if abs0:ts[0]=abs0
    E.diz('t',110,90,142,[('Do seu',1),('jeito.',0)],.5)
    E.h+=espiral('cor-e',300,-500,2100,'#ffffff12')+moldura(680,90,1210,900);E.js(f'tl.fromTo("#cor-e",{{rotation:-10}},{{rotation:14,duration:{E.t(total)-E.t(-1):.3f},ease:"none"}},{E.t(-1):.3f});')
    for k in range(len(ts)+1):
        n,l,c,h=CORES4[k];clip='' if k==0 else 'clip-path:circle(0px at 940px 640px);'
        E.h+=f'<div class="a" id="cor-k{k}" data-layout-allow-overlap data-layout-allow-occlusion style="left:720px;top:130px;width:1130px;height:820px;{clip}"><div class="a" style="inset:-40px;background:{CEUS_COR[k]};border-radius:18px"></div>{mini("cor",l,c,h)}</div>'
        if k: E.js(f'tl.fromTo("#cor-k{k}",{{clipPath:"circle(0px at 940px 640px)"}},{{clipPath:"circle(2100px at 940px 640px)",duration:.42,ease:"power2.inOut"}},{ts[k-1]-.02:.3f});');E.f.ceus.append(dict(t=round(ts[k-1],3),c=CEUS_COR[k],x=E.g(cx,cy)[0],y=E.g(cx,cy)[1],d=.42));E.golpe(0,14,'click-soft',.5,t=ts[k-1])
    E.h+=caixa(110,520,520,170,'background:#ffffff1a;border-radius:40px;font-size:46px;font-weight:700;padding:28px 36px','','Objetivo<span style="float:right">80%</span>'+caixa(36,104,448,30,'background:#ffffff26;border-radius:15px;overflow:hidden','',caixa(0,0,380,30,'background:#2f6bff','cor-ob')))
    E.js(f'tl.fromTo("#cor-ob",{{scaleX:0}},{{scaleX:1,duration:{E.t(4)-E.t(1):.3f},ease:"power2.inOut",transformOrigin:"0% 50%"}},{E.t(1):.3f});')
    if com_mao: E.h+=mao('cor',250,760,240);estalar(E,'cor',ts[0])
    E.h+=caixa(cx-190,cy-190,380,380,'background:#1d1214e8;border-radius:54px;box-shadow:inset 0 2px 0 #ffffff38,0 24px 60px #00000080;z-index:6','cor-r',caixa(45,45,290,290,'border-radius:50%;background:radial-gradient(circle,#1d1214 0 32%,transparent 33%),conic-gradient(from 0deg in oklch longer hue,oklch(.62 .2 0),oklch(.62 .2 360))'))+onda('cor-s-o')+seta('cor-s',84)
    pt=[(cx+105*math.sin(math.radians(CORES4[k+1][3])),cy-105*math.cos(math.radians(CORES4[k+1][3]))) for k in range(len(ts))];bs=list(trocas);q0=1 if com_mao else 0
    anda(E,'cor-s',[(0,1150,900)]+[(b,*p,.8) for b,p in list(zip(bs,pt))[q0:]])
    for b,p in list(zip(bs,pt))[q0:]: toca(E,'cor-s',b,*p,1.1,False)
    px_,py_=1200,90-1210*.016-92
    E.salta(0,px_,py_,400,d=.6)
    for t in ts:E.salta(0,px_,py_,200,t=t)
    E.ceu(-.5,CEUS_COR[0],cx,cy);E.cam(0,1000,545,.84,1.5,1.2,(20,0,.05,-1.5),.2)
    for q,t in enumerate(ts[1:]): E.cam(0,[1330,1000][q%2],[600,545][q%2],[1.2,.84][q%2],[-2.5,1.5][q%2],0,(0,0,.06,1),t=t,seg=.45)
    E.fecha();return E
def estalar(E,i,t):
    E.js(f'''tl.set("#{i}-md",{{opacity:0}},0);tl.fromTo("#{i}-mao",{{y:900,rotation:10}},{{y:0,rotation:0,duration:.42,ease:"power4.out"}},{t-.95:.3f});tl.fromTo("#{i}-mao",{{y:0}},{{y:30,duration:.2,ease:"power2.inOut",immediateRender:false}},{t-.24:.3f});
tl.set("#{i}-ma",{{opacity:0}},{t:.3f});tl.set("#{i}-md",{{opacity:1}},{t:.3f});tl.fromTo("#{i}-mao",{{y:30,rotation:0}},{{y:-20,rotation:-7,duration:.07,ease:"power3.out",immediateRender:false}},{t:.3f});tl.fromTo("#{i}-mao",{{y:-20,rotation:-7}},{{y:0,rotation:0,duration:.25,ease:"back.out(2)",immediateRender:false}},{t+.07:.3f});''')
def final(f,k0,cx,cy,zfim,chega=5,pingo=6,kanji=(8,9),tp=None,trancos=None):
    """a câmera se afasta de tudo; o mundo cabe dentro do logo"""
    s=4.6;ini=f.T(k0);tc=f.T(k0+chega);tp=tp or f.T(k0+pingo)
    for v in f.ests.values(): v['janelas']=[[a,min(b,ini)] for a,b in v['janelas'] if a<ini]+[[ini-.1,tp+.8]]
    E=Lugar(f,'fim',cx,cy,1,k0);del f.ests['fim']
    E.ceu(0,'#160a0c',0,0,.8);
    if trancos:
        for q,(b,z,ro) in enumerate(trancos): E.cam(b,0,0,zfim*z,ro,.35,(0,0,-.12 if z>1 else 0,0),solta=True);E.golpe(b,22,'impact-bass-2',.35)
    else: E.cam(chega,0,0,zfim,0,chega,(0,0,0,0),solta=True)
    ult=f.saltos[-1];f.saltos.append({**ult,'t':f.dur+5,'quieto':1});ult['quieto']=1
    w,h=184*s,110*s;L,Tp=960-117*s,540-75*s;ox,oy=25*s,20*s;q=16*s
    pre=f'<div class="a" id="furo" style="left:{960-12*s}px;top:{540-12*s}px;width:{24*s}px;height:{24*s}px;box-shadow:0 0 0 7000px #0c0c0e;visibility:hidden"></div><svg class="a" id="marca" style="left:{L}px;top:{Tp}px;overflow:visible;transform-origin:{117*s}px {75*s}px;visibility:hidden" width="{w}" height="{h}" viewBox="0 10 184 110">{LOGO}</svg>'
    fora=f'<div class="t" id="kj" style="background:#0c0c0e;opacity:0;z-index:70"><svg class="a" style="left:{960-290}px;top:{540-300}px" width="580" height="580" viewBox="0 -880 1000 1000"><g transform="scale(1 -1)"><path fill="#fff" d="{KANJI}"/></g></svg></div>'
    x,y=L+168*s+ox,Tp+10*s+oy
    fora+=f'<div class="a" id="pingo" style="left:{x}px;top:{y}px;width:{q}px;height:{q}px;z-index:65"><div id="pingo-i" style="width:100%;height:100%;background:#e0294f;transform-origin:50% 100%"></div></div>'
    f.js+=f'''tl.set("#pingo",{{y:-900}},0);tl.fromTo("#pingo",{{y:-900}},{{y:0,duration:.45,ease:"power2.in",immediateRender:false}},{tp-.45:.3f});K.quica(tl,"#pingo-i",{tp:.3f});'''
    if kanji: a,b=(f.T(k0+z) for z in kanji);f.js+=f'tl.set("#kj",{{opacity:1}},{a:.3f});tl.fromTo("#kj svg",{{scale:1.18}},{{scale:1,duration:.3,ease:"expo.out",transformOrigin:"50% 50%",immediateRender:false}},{a:.3f});tl.set("#kj",{{opacity:0}},{b:.3f});';f.golpes.append([round(a,3),14]);f.golpes.append([round(b,3),14])
    f.golpes.append([round(tp,3),30]);f.sons.append(('impact-bass-1',tp,.6))
    return pre,fora,dict(zfim=zfim,tlogo=round(ini,3),tchega=round(tc,3),olho=[ox,oy])
def saudade(f,k0,estalo):
    """a questão ficou lá no escuro; o estalo acende"""
    E=Lugar(f,'saudade',0,0,1,k0,fica=15,zmax=12);E.f.ests['saudade']['janelas'][0][0]=0
    for q,(x,y,w,c) in enumerate([(-1500,880,2400,'#8f1d33'),(1240,740,6600,'#a42646')]): E.h+=caixa(x,y,w,1600,f'background:#1a1a1e',f'saudade-c{q}');E.js(f'tl.fromTo("#saudade-c{q}",{{backgroundColor:"#1a1a1e"}},{{backgroundColor:"{c}",duration:.1}},{estalo:.3f});')
    E.diz('t',150,190,160,[('Faz tempo,',1),('né?',0)],4,2);E.h+=mao('saudade',930,470,270);estalar(E,'saudade',estalo)
    E.f.ceus.append(dict(t=-1,c='#0c0c0e',x=0,y=0,d=.1));E.f.pcor.append(dict(t=-1,c='#fff'));E.ceu(0,'#3d0c18',1060,560,t=estalo);E.golpe(0,20,'impact-bass-2',.35,t=estalo)
    E.salta(-1,200,788,10,t=-1);E.salta(4,330,788,110);E.salta(6,460,788,90);E.salta(8,560,788,90);E.salta(0,640,788,230,t=estalo)
    E.cam(0,300,760,2.1,-3,0,(120,-40,-.35,2),t=0,seg=0);E.cam(4,800,520,1.05,0,2.2,(60,0,.1,-1));E.cam(0,1100,500,.88,-3,0,(140,-10,.08,2),t=estalo);E.fecha()
def monte(f):
    """Pray For Me: 36 batidas. 90 dias, os editais caem, sozinho, estouro"""
    E=Lugar(f,'monte',0,0,1,0,fica=44.4,zmax=9);E.f.ests['monte']['janelas'][0][0]=0;T=E.t
    E.f.ceus.append(dict(t=-1,c='#0c0c0e',x=0,y=0,d=.1));E.f.pcor.append(dict(t=-1,c='#e0294f'));E.f.pcor.append(dict(t=round(T(28)+.1,3),c='#fff'))
    E.h+=caixa(-6000,1010,14000,6,'background:#ffffff33')
    E.h+='<div class="a" id="monte-n0" style="left:-1690px;top:190px;font-size:120px;font-weight:500">Faltam</div><div class="a" id="monte-n1" style="left:-1710px;top:270px;font-size:560px;line-height:1;font-weight:850;letter-spacing:-.06em">90</div><div class="a" id="monte-n2" style="left:-960px;top:640px;font-size:160px;font-weight:400">dias.</div>'
    E.surge('n0',1,'y:40',.25);E.surge('n1',2,'scale:1.5',.2,'power3.in',t=T(2)-.12);E.surge('n2',3,'x:-60',.25);E.golpe(2,18,'impact-bass-2',.35)
    E.salta(-1,-560,918,10,t=-1)
    for b,x in ((4,-460),(5,-340),(6,-230),(7,-120),(8,-150),(10,-190),(12,-240),(14,-290),(16,-300)): E.salta(b,x,918,90,quieto=b==16)
    E.cam(0,-420,860,2.1,-4,0,(60,-20,-.12,2),t=0,seg=0);E.cam(2,-1010,600,1.0,1.5,1,(160,0,.07,-1.5))
    E.js(''.join(f'K.some(tl,"#monte-n{q}",{T(8)-.1:.3f},.2);' for q in range(3)))
    for q,n in enumerate((90,60,30,12)):
        E.h+=f'<div class="a" id="monte-m{q}" style="left:-470px;top:-170px;font-size:440px;line-height:1;font-weight:850;letter-spacing:-.06em;z-index:40;opacity:0">{n}</div>';t=T(8+2*q)
        E.js(f'tl.fromTo("#monte-m{q}",{{opacity:1,scale:1.35}},{{opacity:1,scale:1,duration:.2,ease:"expo.out",transformOrigin:"0% 60%",immediateRender:false}},{t:.3f});tl.set("#monte-m{q}",{{opacity:0}},{T(10+2*q) if q<3 else T(16.5):.3f});');E.golpe(8+2*q,16+3*q,'impact-bass-2',.32)
    P=''
    for k,(x,u,r,w) in enumerate(PILHA):
        l=max(0,1-abs(x-960)/900);y=1010-u*860*l**1.2-w*1.28;tom=['#e9e7ea','#d9d6db','#c4c0c8','#f4f2f4'][k%4]
        P+=f'<div class="a" id="monte-f{k}" style="left:{x-w/2:.0f}px;top:{y:.0f}px;width:{w:.0f}px;height:{w*1.35:.0f}px;z-index:{2+k%20}"><div style="position:absolute;inset:0;background:{tom};border-radius:10px;transform:rotate({r:.0f}deg)">'+''.join(f'<div class="a" style="left:12%;top:{14+q*11}%;width:{[70,76,60,74,52,70][q]}%;height:4%;background:#00000026"></div>' for q in range(6))+'</div></div>'
        t=T(8.5+.5*(k//3));E.js(f'tl.fromTo("#monte-f{k}",{{y:-1700,rotation:{(-1)**k*20}}},{{y:0,rotation:0,duration:.34,ease:"power2.in"}},{t-.34-.03*(k%3):.3f});')
        dx=(x-960)*4+(-1)**k*700;dy=-1500-u*900;d=.6+.3*u
        E.js(f'tl.fromTo("#monte-f{k}",{{x:0,y:0,rotation:0}},{{x:{dx:.0f},y:{dy:.0f},rotation:{(-1)**k*(90+k*6)},duration:{d:.2f},ease:"power2.out",immediateRender:false}},{T(28):.3f});tl.fromTo("#monte-f{k}",{{opacity:1}},{{opacity:0,duration:.12,immediateRender:false}},{T(28)+d-.12:.3f});')
    E.h+=f'<div class="a" id="monte-p" style="left:0;top:0;width:1px;height:1px;z-index:2">{P}</div>'
    E.js(f'tl.fromTo("#monte-p",{{filter:"brightness(1)"}},{{filter:"brightness(.2)",duration:{T(21)-T(16.5):.3f},ease:"none",immediateRender:false}},{T(16.5):.3f});tl.set("#monte-p",{{filter:"brightness(1)"}},{T(28):.3f});')
    E.h+=tit('monte-s',-1330,-430,360,[('Sozinho?',1)]);E.js(f'tl.fromTo("#monte-s .w",{{opacity:0,filter:"blur(14px)"}},{{opacity:1,filter:"blur(0px)",duration:.35,ease:"power2.out"}},{T(22)-.08:.3f});K.some(tl,"#monte-s",{T(26):.3f},.4);')
    E.cam(8,800,450,.71,-1.5,1,(40,-30,-.02,2));E.cam(21,520,320,.42,-3,5,(-40,0,0,2),solta=True);E.cam(27.6,-250,960,2.6,5,4,(0,0,.05,0),solta=True)
    LX,LY,LW,LH,PP=1000,110,1560,190,215
    E.salta(28,914,560,10,d=.05);E.golpe(28,44,'impact-bass-1',.7);E.ceu(28,'#8f1d33',960,600,.4);E.cam(28,1290,520,.65,4,0,(0,0,.03,-4))
    E.diz('m',60,330,180,[('Manda',1),('o PDF.',0)],29,.5)
    linhas(E,LX,LY,LW,LH,PP,(30,30.78,32,32.78))
    for b,x in ((30,1150),(30.78,1500),(32,1850),(32.78,2200),(34,2200)): E.salta(b,x,LY-92,260 if b==30 else 120)
    E.fecha();return E,LX,LY,LW,PP
def monta(f,fim,nome='filme'):
    pre,fora,x=fim
    f.saltos.sort(key=lambda s:s['t']);f.cams.sort(key=lambda s:s['t']);f.ceus.sort(key=lambda s:s['t']);f.golpes.sort()
    dados=dict(dur=f.dur,forca=f.forca or [[0,1,.13]],inv=f.inv,batidas=f.bat or [[b,min(1,q if f.meia else max(.45,q))] for b,q in zip(f.b,f.f)],saltos=f.saltos,cams=f.cams,ceus=f.ceus,golpes=f.golpes,ests=f.ests,pcor=f.pcor,**x)
    css='''.est{position:absolute;transform-origin:0 0;width:0;height:0}
#mundo{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0}#p{position:absolute;left:0;top:0;width:92px;height:92px;transform-origin:0 0;z-index:500}#ps{width:100%;height:100%;transform-origin:50% 100%;background:#fff}
.bl{position:absolute;left:-30px;top:-30px;width:60px;height:60px;background:#fff}#ceuA,#ceuB,#brilho,#tudo{position:absolute;inset:0}#brilho{background:#fff;opacity:0}#inverte{position:absolute;inset:0;background:#000;mix-blend-mode:saturation;visibility:hidden}'''
    blocos=''.join('<div class="bl"></div>' for _ in range(46))
    html=f'<div id="ceuA"></div><div id="ceuB"></div><div id="fundo-bl" class="t" data-layout-ignore>{blocos}</div><div id="tudo"><div id="mundo" data-layout-allow-overflow>{f.html}<div id="p"><div id="ps"></div></div></div>{pre}</div><div id="brilho"></div><div id="inverte"></div>{f.fora}{fora}'
    return cena(nome,'#0c0c0e',html,f.js+f'M.roda(tl,{json.dumps(dados,ensure_ascii=False)})',css)
