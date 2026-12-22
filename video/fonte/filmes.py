"""Os três filmes. Uso: python3 filmes.py [nome]. Reescreve as pastas."""
import sys
from mundo import *
from gerar import filme
BAT=json.load(open(AQUI+'/batidas.json'))
def faz(nome,titulo,musica,f,fim,mus):
    html=monta(f,fim)
    filme(nome,titulo,musica,f.dur,[('filme',lambda i,B,seg:(html,f.sons),f.dur,{'B':1})],vol=.62,mus=mus)
def full_moon():
    f=Filme(BAT['full-moon'],64.66)
    a=degraus(f,0);b=busca(f,8,*a);E,LX,LY,LW,P=manda(f,16,*b);q=treino(f,24,E,LX,LY,LW,P);e=q.e
    c=ficha(f,32,*q.g(2475,30),e);d=trilha(f,40,*c,e);D=duvidas(f,52,d[0]+3300*e,d[1]-300*e,e);M_=mcp(f,60,*D.g(2300,500),e)
    S=simulado(f,76,*M_.g(7800,-500),e);C=cor(f,84,*S.g(2900,2100),e)
    faz('full-moon','Kai: Full Moon','musica.mp3',f,final(f,92,2100,250,.024),64.66)
def escreve_ai():
    f=Filme(BAT['escreve-ai'],56.4,True)
    saudade(f,0,3.63);c=ficha(f,12,1100,-190,1,2,do_painel=False,pousos=(0,2,4,6),fim=9.95,abre=False,luz=3.63,com_mao=True)
    b=busca(f,28,c[0]+100,c[1]-100);E,LX,LY,LW,P=manda(f,36,*b);q=treino(f,44,E,LX,LY,LW,P,2);e=q.e
    D=duvidas(f,60,*q.g(5700,-300),e);C=cor(f,68,*D.g(2300,1500),e,trocas=(5,8,10),abs0=28.9,com_mao=True,total=12);C.som('estalo',0,1.4,t=28.85)
    M_=mcp(f,80,*C.g(2700,-400),e,2,liga=3,pop0=6,pp=.5,tit0=9,total=12,msg=(3.5,5));d=trilha(f,104,*M_.g(7800,300),e)
    simulado(f,116,*d,e,vira=6,total=12)
    faz('escreve-ai','Kai: Escreve Aí','musica-escreve-ai.mp3',f,final(f,128,4600,300,.0105,chega=7,kanji=None,tp=54.18),55.3)
def pray_for_me():
    """duas vibes: até a 60 a parte cantada (câmera corrida, noite); a 64 abre o rap (cortes secos nos golpes, preto, branco e vermelho)"""
    f=Filme(BAT['pray-for-me'],62.0);T=f.T
    BUMBO=(0,.78,2,2.78)
    f.bat=[[T(c+b),1 if b in (0,2) else .75] for c in range(0,60,4) if c!=24 for b in BUMBO]+[[T(c+b),1 if b in BUMBO else .8] for c in range(64,100,4) if c!=76 for b in (0,.78,1,2,2.78,3)]+[[T(76+b),1] for b in (.5,1,1.5,1.77,2)]
    f.bat.sort();f.forca=[[0,.75,.26],[T(63.9),2.1,.1]];f.inv=[round(T(b),3) for b in (64,69,73,80,85,89,93)]
    pai,LX,LY,LW,P=monte(f)
    q=no_telefone(f,36,*pai.dentro(LX+LW+260,LY+46,PE),1,4,ink='#fff',fundo='#1c1440',desenho='#281d57');e=q.e
    c=ficha(f,44,*q.g(2475,30),e,pousos=(.78,2.78,4.78,6.78));d=trilha(f,52,*c,e,n=4,total=8,fundo='#3d0c18',desenho='#4d1220')
    M_=mcp(f,60,d[0],d[1],e,tit0=12,rap=True);S=simulado(f,76,*M_.g(7800,-500),e,total=8,rap=True)
    n=len(f.cams);D=duvidas(f,84,*S.g(5900,1400),e,mapa=[(0,84),(1,84.78),(3,86),(4,86.78),(5,88),(8,90)],ink='#0c0c0e',fundo='#f1eff2',desenho='#e2dee4',resp='#e0294f',tr='#fff')
    C=cor(f,90,*D.g(2300,-300),e,trocas=(.78,2,2.78),total=4)
    for x in f.cams[n:]: x['d']=0
    # cada cena some quando começa a segunda depois dela: menos coisa fora do quadro, prévia lisa
    for i,k in zip(('monte','fone','ficha','trilha','mcp','simulado','duvidas'),(44,52,60,64,84,90,94)): f.ests[i]['janelas'][0][1]=T(k)
    f.pcor+=[dict(t=round(T(84),3),c='#e0294f'),dict(t=round(T(90),3),c='#fff')]
    for c0 in range(64,94,4):
        if c0!=76: f.golpes+=[[round(T(c0+b),3),g] for b,g in ((0,16),(.78,10),(1,18),(2,16),(2.78,10),(3,18)) if c0+b<94]
    # no silêncio a tela se fecha; no golpe ela abre de uma vez
    f.fora=''.join(f'<div class="a" id="faixa{q}" data-layout-ignore style="left:0;{l}:0;width:1920px;height:540px;background:#000;z-index:62;transform-origin:50% {o}"></div>' for q,l,o in ((0,'top','0%'),(1,'bottom','100%')))
    f.js+='tl.set("#faixa0,#faixa1",{scaleY:0},0);'
    for a,b,q in ((60,64,.66),(78.2,80,.96)): f.js+=f'tl.fromTo("#faixa0,#faixa1",{{scaleY:0}},{{scaleY:{q},duration:{T(b)-T(a)-.05:.3f},ease:"power2.in",immediateRender:false}},{T(a):.3f});tl.set("#faixa0,#faixa1",{{scaleY:0}},{T(b)-.01:.3f});'
    faz('pray-for-me','Kai: Pray For Me','musica-pray-for-me.mp3',f,final(f,94,1700,450,.0165,chega=4,pingo=5,kanji=(6,7),trancos=((.78,60,5),(2,16,-5),(2.78,4.5,3),(4,1,0))),60.85)
TODOS={'full-moon':full_moon,'escreve-ai':escreve_ai,'pray-for-me':pray_for_me}
if __name__=='__main__':
    for n in sys.argv[1:] or TODOS: TODOS[n]()
