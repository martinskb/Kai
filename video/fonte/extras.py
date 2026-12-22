from cenas import *

# mão de blocos: dedos juntos, depois do estalo
def mao(i,x,y,tam,cor='#ffd9c7',som='#c98a6d'):
    base=f'<path fill="#8f1d33" d="M62 262h100v90H62z"/><path fill="{cor}" d="M80 220h64v46H80z M62 130h100v96H62z"/><path fill="{som}" d="M80 226h64v8H80z"/>'
    antes=f'<path fill="{cor}" fill-rule="evenodd" d="M12 64h84v70h20v36H12z M38 90v50h32V90z"/><path fill="{cor}" d="M108 14h25v122h-25z M137 34h25v102h-25z"/><path fill="{som}" d="M133 60h4v76h-4z M38 140h32v6H38z"/>'
    depois=f'<path fill="{cor}" d="M62 4h27v132H62z M-22 150h90v30h-90z M94 104h21v34H94z M118 108h21v30h-21z M142 114h20v24h-20z"/><path fill="{som}" d="M89 112h5v50h-5z M115 112h3v44h-3z M139 116h3v40h-3z M94 160h68v6H94z"/>'
    luz='<g fill="#fff"><path d="M-6 40h16v16H-6z M26 10h16v26H26z M-34 78h26v16h-26z"/></g>'
    return f'<div class="a" id="{i}-mao" style="left:{x}px;top:{y}px;z-index:18"><svg width="{tam}" height="{tam*1.6}" viewBox="0 0 200 320" style="overflow:visible">{base}<g id="{i}-ma">{antes}</g><g id="{i}-md">{depois}{luz}</g></svg></div>'
def estala(i,t,entra=.6,fica=.7):
    return f'''tl.set("#{i}-md",{{opacity:0}},0);tl.fromTo("#{i}-mao",{{y:1000,rotation:8}},{{y:0,rotation:0,duration:.5,ease:"expo.out"}},{max(0,t-entra-.4):.3f});tl.fromTo("#{i}-mao",{{y:0}},{{y:26,duration:.22,ease:"power2.inOut",immediateRender:false}},{t-.26:.3f});
tl.set("#{i}-ma",{{opacity:0}},{t:.3f});tl.set("#{i}-md",{{opacity:1}},{t:.3f});tl.fromTo("#{i}-mao",{{y:26,rotation:0}},{{y:-14,rotation:-5,duration:.09,ease:"power3.out",immediateRender:false}},{t:.3f});tl.fromTo("#{i}-mao",{{y:-14,rotation:-5}},{{y:0,rotation:0,duration:.3,ease:"back.out(2)",immediateRender:false}},{t+.09:.3f});tl.fromTo("#{i}-mao",{{y:0}},{{y:1000,duration:.35,ease:"power3.in",immediateRender:false}},{t+fica:.3f});'''
def ficha(i,x,y,w=440,h=560,txt='O que a lei chama de titular?',cor='#d3dfff',tinta='#152c6e'):
    f='position:absolute;inset:0;border-radius:44px;backface-visibility:hidden;display:grid;place-items:center;'
    return f'<div class="a" id="{i}-fi" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;z-index:9"><div id="{i}-fv" style="position:absolute;inset:0;transform-style:preserve-3d"><div style="{f}background:{cor};color:{tinta};padding:44px;font-size:62px;font-weight:650;line-height:1.12"><span>{txt}</span></div><div style="{f}transform:rotateY(180deg);background:#241417;box-shadow:inset 0 0 0 10px #3a2227"><svg width="150" height="90" viewBox="0 10 184 110" style="color:#4b2c32">{LOGO}</svg></div><div id="{i}-fo" style="{f}transform:rotateY(180deg);background:#2f6bff;opacity:0">{sinal(1,300)}</div></div></div>'

def saudade(i,B,dur,t=3.62):
    h=f'<div class="t" id="{i}-luz" style="background:{VINHO.replace("#120809","#3d0c18")};clip-path:circle(0px at 1000px 470px)"></div>'+caixa(0,880,900,400,'background:#1c1c20',f'{i}-c1')+caixa(1240,740,680,500,'background:#1c1c20',f'{i}-c2')
    h+=f'<div class="t" id="{i}-v">{caixa(0,880,900,400,"background:#8f1d33")}{caixa(1240,740,680,500,"background:#a42646")}</div>'
    h+=tit(i+'-t',120,110,150,[('Faz tempo,',1),('né?',0)])+ficha(i,1400,180)+mao(i,860,430,330)+ponto(i+'-p')
    j=f'''tl.set("#{i}-v",{{opacity:0}},0);K.poe(tl,"#{i}-p",330,788);tl.set("#{i}-fi",{{transformPerspective:1600}},0);tl.set("#{i}-fv",{{rotationY:180}},0);tl.fromTo("#{i}-fi",{{opacity:.35}},{{opacity:.75,duration:1.2,ease:"power1.inOut"}},.1);
K.tit(tl,"#{i}-t",.9,.3);K.pula(tl,"#{i}-p",1.7,430,788,40,.36);K.pula(tl,"#{i}-p",2.5,520,788,40,.36);{estala(i,t,.6,.55)}
tl.fromTo("#{i}-luz",{{clipPath:"circle(0px at 1000px 470px)"}},{{clipPath:"circle(1500px at 1000px 470px)",duration:.55,ease:"power2.out"}},{t});tl.set("#{i}-v",{{opacity:1}},{t+.1});tl.fromTo("#{i}-fi",{{opacity:.75}},{{opacity:1,duration:.1,immediateRender:false}},{t});tl.fromTo("#{i}-fv",{{rotationY:180}},{{rotationY:0,duration:.6,ease:"power3.inOut",immediateRender:false}},{t+.3});K.pula(tl,"#{i}-p",{t+.75},640,788,120);'''
    return cena(i,'#0c0c0e',h,j),[]
def volta(i,B,dur):
    h=caixa(0,880,1920,400,'background:#8f1d33')+tit(i+'-t',120,100,150,[('Errou?',1),('Ela volta.',0)])+ficha(i,860,320)+ponto(i+'-p')
    j=f'K.tit(tl,"#{i}-t",.05,.2);K.poe(tl,"#{i}-p",640,788);tl.set("#{i}-fi",{{transformPerspective:1600}},0);'
    xs=[900,560,250,0]
    for k in range(3):
        a=.05+k*.42
        j+=f'tl.fromTo("#{i}-fi",{{x:{xs[k]}}},{{x:{xs[k+1]},duration:.36,ease:"none"{"" if k==0 else ",immediateRender:false"}}},{a:.2f});tl.fromTo("#{i}-fv",{{y:0,rotation:{[5,-5,4][k]}}},{{y:-90,rotation:{[-2,2,-1][k]},duration:.18,ease:"power2.out"{"" if k==0 else ",immediateRender:false"}}},{a:.2f});tl.fromTo("#{i}-fv",{{y:-90}},{{y:0,rotation:{[-5,4,0][k]},duration:.18,ease:"power2.in",immediateRender:false}},{a+.18:.2f});'
    j+=f'K.pula(tl,"#{i}-p",1.75,700,788,150,.4);K.pula(tl,"#{i}-p",2.4,1034,228,130,.5);K.treme(tl,"#{i}-fi",2.42,10);'
    return cena(i,VINHO.replace('#120809','#3d0c18'),h,j),[('pop',1.3,.22)]
def denovo(i,B,dur,t=2.05):
    h=caixa(0,880,1920,400,'background:#22408f')+ficha(i,740,300)+f'<div class="a" id="{i}-x" style="left:740px;top:300px;width:440px;height:560px;border-radius:44px;background:#d3303b;display:grid;place-items:center;z-index:10">{sinal(0,300)}</div>'+tit(i+'-t',120,100,150,[('De novo?',1)])+mao(i,830,440,330)+ponto(i+'-p')+f'<div class="cobre" id="{i}-esc" style="background:#0c0c0e;z-index:1;opacity:0"></div>'
    j=f'''K.poe(tl,"#{i}-p",400,788);K.tit(tl,"#{i}-t",.5,.15);tl.fromTo("#{i}-x",{{opacity:0,scale:1.25}},{{opacity:1,scale:1,duration:.2,ease:"power3.out"}},.36);
tl.fromTo(["#{i}-x","#{i}-fi"],{{x:0,rotation:0}},{{x:1500,rotation:12,duration:.4,ease:"power3.in",immediateRender:false}},.95);tl.fromTo("#{i}-esc",{{opacity:0}},{{opacity:.6,duration:.4}},1.0);{estala(i,t,.42,.6)}tl.fromTo("#{i}-esc",{{opacity:.6}},{{opacity:0,duration:.08,immediateRender:false}},{t});K.pula(tl,"#{i}-p",{t+.5},500,788,170,.4);'''
    return cena(i,'#152c6e',h,j),[('impact-bass-2',.4,.4),('whoosh-short',.98,.26)]
def agora(i,B,dur):
    h=caixa(0,880,1920,400,'background:#22408f')+ficha(i,740,300)+tit(i+'-t',1270,400,150,[('Agora',1),('foi.',0)])+ponto(i+'-p')
    j=f'''K.poe(tl,"#{i}-p",500,788);tl.set("#{i}-fi",{{transformPerspective:1600}},0);tl.fromTo("#{i}-fi",{{x:-1400,rotation:-12}},{{x:0,rotation:0,duration:.55,ease:"power4.out"}},0);tl.set("#{i}-fo",{{opacity:1}},.7);tl.fromTo("#{i}-fv",{{rotationY:0,scale:1}},{{rotationY:180,scale:1.1,duration:.45,ease:"power3.inOut",immediateRender:false}},.72);K.tit(tl,"#{i}-t",1.0,.18);
K.pula(tl,"#{i}-p",1.5,914,180,140,.5);K.pula(tl,"#{i}-p",2.3,914,180,110,.4);'''
    return cena(i,'#152c6e',h,j),[('whoosh-short',0,.26),('click-soft',.95,.5)]
def todas(i,B,dur):
    F=[('1 dia','verde','CPF é dado pessoal?'),('3 dias','rosa','O que é mediana?'),('9 dias','roxo','Library quer dizer?'),('27 dias','laranja','Quando usar crase?')]
    h=tit(i+'-t',120,70,150,[('No dia certo.',1)]);j=f'K.tit(tl,"#{i}-t",.05,.16);K.poe(tl,"#{i}-p",280,-120);'
    for k,(d,c,q) in enumerate(F):
        x=120+k*430;h+=f'<div class="a" id="{i}-c{k}" style="left:{x}px;top:400px;width:390px;height:560px;border-radius:44px;background:{TONS[c][2]};color:{TONS[c][1]};padding:40px;font-size:54px;font-weight:650;line-height:1.12">{q}<div class="a" style="left:40px;bottom:36px;background:{TONS[c][1]};color:#fff;border-radius:22px;padding:14px 26px;font-size:44px;font-weight:750">{d}</div></div>'
        j+=f'tl.fromTo("#{i}-c{k}",{{x:1900,rotation:8}},{{x:0,rotation:0,duration:.55,ease:"power4.out"}},{.12+k*B*.75:.3f});'
        j+=(f'K.cai(tl,"#{i}-p",{.95*B:.3f},308,.4);' if k==0 else f'K.pula(tl,"#{i}-p",{(.95+k*.8)*B:.3f},{x+149},308,120,.4);')
    return cena(i,'#33206f',h+ponto(i+'-p'),j),[('pop',(.95+k*.8)*B,.2) for k in range(4)]
def inicio(i,B,dur):
    h=f'<div class="t" id="{i}-w" style="background:{fundo_cor(.42,.145,15)}"><div class="a" id="{i}-app" style="left:720px;top:130px;width:1130px;height:820px">{mini(i,.42,.145,15)}</div></div>'+tit(i+'-t',90,320,128,[('Tudo num',1),('lugar só.',0)])+ponto(i+'-p')
    j=f'''tl.fromTo("#{i}-w",{{clipPath:"circle(0px at 960px 274px)"}},{{clipPath:"circle(2100px at 960px 274px)",duration:.8,ease:"power2.inOut"}},0);tl.fromTo("#{i}-app",{{scale:.8,y:120}},{{scale:1,y:0,duration:.9,ease:"expo.out"}},.1);K.tit(tl,"#{i}-t",{B*.8:.3f},.16);K.poe(tl,"#{i}-p",914,180);K.pula(tl,"#{i}-p",{B:.3f},1180,38,34,.5);K.pula(tl,"#{i}-p",{2*B:.3f},1420,38,30,.4);K.pula(tl,"#{i}-p",{3*B:.3f},1660,38,30,.4);'''
    return cena(i,'#152c6e',h,j),[('impact-bass-1',.02,.5)]
def semvoce(i,B,dur):
    cs=[('grafico','amarelo'),('globo','azul'),('baloes','roxo'),('cadeado','verde')]
    h=escada(i,7,275,960,96);j=f'K.poe(tl,"#{i}-p",92,868);tl.fromTo("#{i}-esc",{{opacity:0}},{{opacity:.72,duration:{dur*.75:.2f},ease:"power1.in"}},.2);'
    for k,(d,c) in enumerate(cs):
        x=275*(k+1)+32;y=960-96*(k+1)-212
        h+=f'<div class="a" id="{i}-c{k}" style="left:{x}px;top:{y}px;width:212px;height:212px">{capa("",d,c,"left:0;top:0;width:212px;height:212px")}</div>'
        a=.25+(3-k)*.5
        j+=f'tl.fromTo("#{i}-c{k}",{{y:0,rotation:0}},{{y:1200,rotation:{[-20,16,-14,22][k]},duration:.55,ease:"power2.in"}},{a:.2f});'
    j+=f'K.pula(tl,"#{i}-p",2.55,130,868,24,.3);'
    return cena(i,'#3d0c18',h+f'<div class="t" id="{i}-esc" style="background:#0c0c0e;z-index:12"></div>'+ponto(i+'-p'),j),[]
def estalo(i,B,dur,t=2.06):
    import re
    html,sons=cor(i,B,dur,golpes=(t/B,),cores=[CORES4[0],CORES4[1]],com_roda=False)
    p=html.index('</div>\n<script>');html=html[:p]+mao(i,230,500,330)+html[p:]
    html=re.sub(r'K\.poe\(tl,"#%s-p",[^;]*;'%i,f'K.poe(tl,"#{i}-p",560,-120);K.cai(tl,"#{i}-p",.7,38,.45);K.e["#{i}-p"].x=560;',html)
    html=re.sub(r'K\.pula\(tl,"#%s-p",[^;]*;'%i,f'K.pula(tl,"#{i}-p",{t+.5:.2f},800,38,60,.4);',html)
    html=html.replace('at 330px 800px','at 330px 640px').replace(f'window.__timelines["{i}"]',estala(i,t,.8,2)+f'window.__timelines["{i}"]')
    return html,[('estalo',t-.05,1.6),('impact-bass-1',t,.4)]
def dupla(i): 
    card=f'<div class="px" id="{i}-q" style="width:120px;height:150px;z-index:29"><div class="py"><div class="ps" style="background:#d3dfff;border-radius:20px;display:grid;place-items:center;color:#152c6e;font-size:80px;font-weight:800">?</div></div></div>'
    def mv(n,x0,y0,L,A,B): return f'K.poe(tl,"#{i}-q",{x0-210},{y0+A-150});'+''.join(f'K.pula(tl,"#{i}-q",{(k+.42)*B:.3f},{x0-210+k*L},{y0+A-150-k*A},80,.32);' for k in range(1,n))
    return card,mv

# --- Pray For Me ---
import random
_R=random.Random(11)
PILHA=sorted([(960+_R.gauss(0,1)*330,_R.random(),_R.uniform(-24,24),_R.uniform(230,330)) for _ in range(46)],key=lambda z:z[1])
def folhas(i,esc=1):
    h=''
    for k,(x,u,r,w) in enumerate(PILHA):
        lim=max(0,1-abs(x-960)/900);y=1010-u*860*lim**1.2-w*.6
        tom=['#e9e7ea','#d9d6db','#c4c0c8','#f4f2f4'][k%4]
        h+=f'<div class="a" id="{i}-f{k}" style="left:{x-w/2:.0f}px;top:{y:.0f}px;width:{w:.0f}px;height:{w*1.35:.0f}px;z-index:{2+k%20}"><div style="position:absolute;inset:0;background:{tom};border-radius:10px;transform:rotate({r:.0f}deg);box-shadow:0 10px 30px #0006">'+''.join(f'<div class="a" style="left:12%;top:{14+q*11}%;width:{[70,76,60,74,52,70][q]}%;height:4%;background:#00000026"></div>' for q in range(6))+'</div></div>'
    return h
def noite(i,B,dur):
    h=f'<div class="a" id="{i}-n" style="left:110px;top:110px;font-size:62px;font-weight:500;color:#ffffffb0">Faltam</div><div class="a" id="{i}-g" style="left:96px;top:150px;font-size:520px;line-height:1;font-weight:800;letter-spacing:-.06em">90</div><div class="a" id="{i}-d" style="left:110px;top:680px;font-size:110px;font-weight:400">dias.</div>'+caixa(0,980,1920,4,'background:#ffffff26')+ponto(i+'-p')
    j=f'K.poe(tl,"#{i}-p",1500,888);K.surge(tl,"#{i}-n",{B:.3f},{{}},.5);K.surge(tl,"#{i}-g",{2*B:.3f},{{scale:1.06}},.4);K.surge(tl,"#{i}-d",{3*B:.3f},{{}},.4);K.pula(tl,"#{i}-p",{5*B:.3f},1440,888,30,.3);K.pula(tl,"#{i}-p",{6*B:.3f},1380,888,30,.3);'
    j+=f'tl.set("#{i}-p .ps",{{backgroundColor:"#e0294f"}},0);'
    return cena(i,'#0c0c0e',h,j),[('impact-bass-2',2*B,.3)]
def peso(i,B,dur):
    h=f'<div class="a" style="left:110px;top:60px;font-size:300px;line-height:1;font-weight:800;letter-spacing:-.06em;z-index:40;text-shadow:0 0 60px #0c0c0e,0 0 60px #0c0c0e">'+''.join(f'<span class="a" id="{i}-n{k}" style="left:0;top:0">{n}</span>' for k,n in enumerate((90,60,30,12)))+'</div>'+caixa(0,1010,1920,70,'background:#17171a')+folhas(i)+ponto(i+'-p',40)
    j=f'K.poe(tl,"#{i}-p",300,918);'
    for k in range(46): 
        a=(k//6)*B+(k%6)*.05
        j+=f'tl.fromTo("#{i}-f{k}",{{y:-1300,rotation:{(-1)**k*20}}},{{y:0,rotation:0,duration:.42,ease:"power3.in"}},{max(0,a-.25):.3f});'
    for k in range(4): j+=f'tl.set("#{i}-n{k}",{{opacity:{1 if k==0 else 0}}},0);'+(f'tl.set("#{i}-n{k-1}",{{opacity:0}},{2*k*B:.3f});tl.fromTo("#{i}-n{k}",{{opacity:1,scale:1.18}},{{opacity:1,scale:1,duration:.25,ease:"expo.out",immediateRender:false,transformOrigin:"0% 50%"}},{2*k*B:.3f});' if k else '')
    for k in range(1,7): j+=f'K.pula(tl,"#{i}-p",{k*B+.12:.3f},{300-k*28},918,20,.24);'
    j+=f'tl.set("#{i}-p .ps",{{backgroundColor:"#e0294f"}},0);'
    return cena(i,'#0c0c0e',h,j),[('impact-bass-2',2*k*B,.34) for k in range(4)]
def sozinho(i,B,dur):
    h=f'<div class="t" id="{i}-m">{caixa(-4000,1010,10000,3000,"background:#17171a")}{folhas(i)}{ponto(i+"-p",40)}</div><div class="t" id="{i}-esc" style="background:radial-gradient(230px 230px at 409px 940px,transparent 30%,#0c0c0ee0 100%);z-index:45"></div>'+tit(i+'-t',980,440,190,[('Sozinho?',1)])
    h=h.replace('class="tit"','class="tit" data-x').replace('z-index:20','z-index:50')
    j=f'''K.poe(tl,"#{i}-p",132,918);tl.fromTo("#{i}-m",{{scale:1,x:0,y:0}},{{scale:.5,x:320,y:-60,duration:{9.6*B:.3f},ease:"power1.inOut",transformOrigin:"0% 100%"}},0);tl.fromTo("#{i}-esc",{{opacity:0}},{{opacity:1,duration:{5*B:.3f},ease:"power1.in"}},{B:.3f});tl.set("#{i}-t",{{zIndex:50}},0);K.tit(tl,"#{i}-t",{6*B:.3f},.2);
K.pula(tl,"#{i}-p",{3*B:.3f},110,918,24,.3);tl.fromTo("#{i}-t",{{opacity:1}},{{opacity:0,duration:.12,immediateRender:false}},{10*B:.3f});K.pula(tl,"#{i}-p",{11.6*B:.3f},150,918,60,.3);'''
    j+=f'tl.set("#{i}-p .ps",{{backgroundColor:"#e0294f"}},0);'
    return cena(i,'#0c0c0e',h,j),[]
def estouro(i,B,dur):
    h=f'<div class="t" id="{i}-ch" style="background:radial-gradient(1500px 1100px at 60% 50%,#a42646,#560e1f);clip-path:circle(0px at 960px 640px)"></div>'+folhas(i)+tit(i+'-t',110,330,200,[('Manda',1),('o PDF.',0)])+ponto(i+'-p',40)
    j=f'tl.fromTo("#{i}-ch",{{clipPath:"circle(0px at 960px 640px)"}},{{clipPath:"circle(1500px at 960px 640px)",duration:.4,ease:"power2.out"}},.0);K.tit(tl,"#{i}-t",{B:.3f},.16);K.poe(tl,"#{i}-p",914,600);K.amassa(tl,"#{i}-p",0,1.2);'
    for k,(x,u,r,w) in enumerate(PILHA):
        dx=(x-960)*3.2+(-1)**k*500;dy=-900-u*700
        j+=f'tl.fromTo("#{i}-f{k}",{{x:0,y:0,rotation:0}},{{x:{dx:.0f},y:{dy:.0f},rotation:{(-1)**k*(90+k*6)},duration:{.75+.3*u:.2f},ease:"power2.out"}},{.01*(k%6):.2f});tl.fromTo("#{i}-f{k}",{{opacity:1}},{{opacity:0,duration:.2,immediateRender:false}},{.7+.2*u:.2f});'
    for k,(d,c,n,s) in enumerate(MATS):
        h+=linha(f'{i}-l{k}',d,c,n,s,890,170+k*200,890,178);j+=f'K.surge(tl,"#{i}-l{k}",{(2+k)*B:.3f},{{y:-260,rotation:{(-1)**k*4}}},.45,"back.out(1.2)");'
    j+=f'K.pula(tl,"#{i}-p",{2*B:.3f},930,-160,60,.5);K.pula(tl,"#{i}-p",{5.4*B:.3f},930,78,20,.4);K.pula(tl,"#{i}-p",{6.4*B:.3f},1290,78,50);K.pula(tl,"#{i}-p",{7.4*B:.3f},1640,78,50);'
    j+=f'tl.fromTo("#{i}-p .ps",{{backgroundColor:"#e0294f"}},{{backgroundColor:"#ffffff",duration:.2}},.15);'
    return cena(i,'#0c0c0e',h,j),[('impact-bass-1',.02,.7)]+[('pop',(2+k)*B+.1,.22) for k in range(4)]
def pausa(i,B,dur):
    h=caixa(0,900,960,400,'background:#8f1d33',f'{i}-d')+caixa(0,900,1920,3,'background:#ffffff1c')+ponto(i+'-p')
    j=f'K.poe(tl,"#{i}-p",700,808);tl.fromTo("#{i}-d",{{opacity:.35}},{{opacity:1,duration:{2*B:.3f},ease:"power1.inOut"}},0);K.pula(tl,"#{i}-p",{B:.3f},780,808,26,.3);K.pula(tl,"#{i}-p",{3.9*B:.3f},900,808,320,.6);'
    return cena(i,'#0c0c0e',h,j),[]
