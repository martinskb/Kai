from kit import *
VINHO='radial-gradient(1500px 900px at 12% -8%,#6b1427 0%,transparent 70%),radial-gradient(1200px 900px at 108% 45%,#451020 0%,transparent 70%),#120809'

def escada(i,n,larg,topo,alt,cor=None):
    tons=['#6b1529','#741830','#7d1b34','#861d38','#90203d','#9a2341','#a42646','#ae294b']
    return ''.join(caixa(k*larg,topo-k*alt,larg+2,1700,f'background:{cor or tons[min(k,7)]}',f'{i}-d{k}') for k in range(n))

def queda(i,B,dur):
    h=f'<div class="t" id="{i}-m">{escada(i,7,275,900,105)}{ponto(i+"-p")}</div>'+tit(i+'-t',120,120,132,[('Sua próxima versão',1),('começa aqui.',0)])
    j=f'''K.poe(tl,"#{i}-p",92,70); K.cai(tl,"#{i}-p",{B},808,{B*.86},1.3); K.treme(tl,"#{i}-m",{B},22)
tl.fromTo("#{i}-d0",{{scaleX:0}},{{scaleX:1,duration:.4,ease:"expo.out",transformOrigin:"50% 0%"}},{B});'''
    for k in range(1,7): j+=f'tl.fromTo("#{i}-d{k}",{{y:{1100-(900-k*105)+60}}},{{y:0,duration:.5,ease:"expo.out"}},{(k+1)*B-.04:.3f});'
    j+=f'K.tit(tl,"#{i}-t",{2*B:.3f},.16);K.pula(tl,"#{i}-p",{4*B:.3f},92,808,90,.34);K.pula(tl,"#{i}-p",{7*B:.3f},367,703,150);'
    return cena(i,'#0c0c0e',h,j),[('impact-bass-1',B,.55)]

def escolha(i,B,dur):
    P=[('um concurso','templo','azul'),('inglês','baloes','roxo'),('uma certificação','globo','verde')]; xs=[150,720,1290]
    h=tit(i+'-t',150,96,118,[('O que você quer estudar?',1)])
    for k,(w,d,c) in enumerate(P): h+=capa(f'{i}-c{k}',d,c,f'left:{xs[k]}px;top:390px;width:480px;height:500px;z-index:3')
    h+=caixa(110,770,1700,190,'background:#fff;border-radius:56px;z-index:10;box-shadow:0 30px 80px #0007',f'{i}-campo')
    for k,(w,_,_) in enumerate(P): h+=f'<div class="a" id="{i}-w{k}" style="left:180px;top:812px;font-size:92px;font-weight:650;color:#1a0c0f;z-index:11;white-space:nowrap">{letras(w)}</div>'
    h+=ponto(i+'-p',12)+f'<div class="cobre" id="{i}-cobre" style="background:#f2b705"></div>'
    j=f'K.tit(tl,"#{i}-t",.02,.07);tl.fromTo("#{i}-campo",{{scaleX:.12}},{{scaleX:1,duration:.5,ease:"expo.out",transformOrigin:"12% 50%"}},.0);K.poe(tl,"#{i}-p",344,678);'
    ini=[.8*B,3.4*B,5.1*B]; fim=[3.2*B,4.9*B]; ch=[3*B,5*B,7*B]
    for k in range(3):
        d=(ch[k]-ini[k])*.8
        j+=f'K.escreve(tl,"#{i}-w{k}",{ini[k]:.3f},{d:.3f});'
        if k<2: j+=f'tl.set("#{i}-w{k}",{{opacity:0}},{fim[k]:.3f});'
        j+=f'tl.fromTo("#{i}-c{k}",{{y:720}},{{y:0,duration:.55,ease:"expo.out"}},{ch[k]-.06:.3f});K.pula(tl,"#{i}-p",{ch[k]+.32:.3f},{xs[k]+194},298,60,.36);'
    j+=f'K.cobre(tl,"#{i}-cobre",{dur});'
    return cena(i,VINHO.replace('#120809','#3d0c18'),h,j),[('key-press',ini[k]+q*.13,.22) for k in range(3) for q in range(3)]+[('whoosh-short',dur-.34,.3)]

MATS=[('cadeado','verde','Proteção de Dados','24 questões'),('templo','azul','Direito Administrativo','12 questões'),('grafico','rosa','Estatística','20 questões'),('aspas','laranja','Língua Portuguesa','16 questões')]
def pdf(i,B,dur,fundo='#f2b705',tinta='#2b1d00',cobre='#0b4637',titulo=(('Manda',1),('o PDF.',0)),montanha=False):
    X,Y,W,H,nc,nl=1060,150,580,770,4,5
    h=tit(i+'-t',130,330,210,list(titulo),tinta)
    conteudo=caixa(56,60,150,64,'background:#d3303b;border-radius:14px;font-size:36px;font-weight:800;display:flex;align-items:center;justify-content:center','','PDF')+'<div class="a" style="left:56px;top:160px;font-size:56px;font-weight:800;color:#1c1c20">Edital</div>'+''.join(caixa(56,260+44*k,[468,440,468,390,468,450,300,468,420,240][k],16,'background:#c9c9cf;border-radius:8px') for k in range(10))
    h+=caixa(X,Y,W,H,'background:#fff;border-radius:18px;box-shadow:0 30px 80px #0005;z-index:4;overflow:hidden',f'{i}-folha',conteudo)
    j=''
    for r in range(nl):
        for c in range(nc):
            k=r*nc+c; h+=caixa(X+c*W/nc,Y+r*H/nl,W/nc+1,H/nl+1,'background:#fff;z-index:5;opacity:0;overflow:hidden',f'{i}-b{k}',f'<div class="a" style="left:{-c*W/nc}px;top:{-r*H/nl}px;width:{W}px;height:{H}px">{conteudo}</div>')
            lin=k%4; tx=890+ (k//4)*176-(X+c*W/nc); ty=176+lin*200-(Y+r*H/nl)
            t0=3*B+.03+.018*((k*7)%nc*nl%20)
            j+=f'tl.set("#{i}-b{k}",{{opacity:1}},{3*B:.3f});tl.fromTo("#{i}-b{k}",{{x:0,y:0,rotation:0}},{{x:{tx:.0f},y:{ty:.0f},rotation:{[90,-90,180][k%3]},duration:.52,ease:"power3.inOut",immediateRender:false}},{t0:.3f});tl.set("#{i}-b{k}",{{opacity:0}},{(4+lin*.75)*B+.1:.3f});'
    for k,(d,c,n,s) in enumerate(MATS):
        h+=linha(f'{i}-l{k}',d,c,n,s,890,170+k*200,890,178)
        j+=f'tl.fromTo("#{i}-l{k}",{{opacity:0,scaleX:.86}},{{opacity:1,scaleX:1,duration:.4,ease:"expo.out",transformOrigin:"0% 50%"}},{(4+k*.75)*B:.3f});'
    h+=ponto(i+'-p')+f'<div class="cobre" id="{i}-cobre" style="background:{cobre}"></div>'
    j+=f'''K.tit(tl,"#{i}-t",.05,.16);tl.fromTo("#{i}-folha",{{y:-1000,rotation:-9}},{{y:0,rotation:0,duration:{B:.3f},ease:"power2.in"}},0);
tl.fromTo("#{i}-folha",{{scaleY:1}},{{scaleY:.965,duration:.06,yoyo:true,repeat:1,transformOrigin:"50% 100%",immediateRender:false}},{B:.3f});
K.poe(tl,"#{i}-p",1304,-140);K.cai(tl,"#{i}-p",{3*B:.3f},58,.5,1.3);tl.set("#{i}-folha",{{opacity:0}},{3*B+.01:.3f});
K.pula(tl,"#{i}-p",{4.4*B:.3f},930,78,60,.4);K.pula(tl,"#{i}-p",{6*B:.3f},1290,78,50);K.pula(tl,"#{i}-p",{7*B:.3f},1640,78,50);K.cobre(tl,"#{i}-cobre",{dur});'''
    return cena(i,fundo,h,j),[('impact-bass-2',3*B,.4)]+[('pop',(4+k*.75)*B,.22) for k in range(4)]+[('whoosh-short',dur-.34,.3)]

QS=[('verde','cadeado','Proteção de Dados','CPF é um dado pessoal.',1),('rosa','grafico','Estatística','A mediana é o valor do meio.',1),('roxo','baloes','Inglês','"Library" é biblioteca.',1),('azul','templo','Direito','Lei não se revoga.',0)]
def treino(i,B,dur,passo=2,QS=QS):
    h='';j='K.poe(tl,"#%s-p",434,-120);'%i;sons=[];n=len(QS)
    for k,(cor,des,mat,txt,ok) in enumerate(QS):
        c,f,cl=TONS[cor];t0=k*passo*B;tp=t0+passo*B*.56
        marcas=''.join(caixa(120+170*q,92,154,16,f'background:{"#fff" if q<=k else "#ffffff40"};border-radius:8px') for q in range(10))
        o=f'<div class="t" id="{i}-q{k}" data-layout-allow-overlap data-layout-allow-occlusion style="background:{f};opacity:{1 if k==0 else 0};z-index:{k+1}">'
        o+=f'<svg class="a" style="left:1240px;top:120px;opacity:.55" width="640" height="640" viewBox="0 0 200 200">{FORMAS[des](c,f)}</svg>'+marcas
        o+=f'<div class="a" style="left:120px;top:160px;font-size:44px;font-weight:650;color:{cl}">{mat}</div><div class="a" id="{i}-x{k}" style="left:120px;top:250px;width:1240px;font-size:128px;line-height:1.08;font-weight:600;letter-spacing:-.03em">{txt}</div>'
        o+=f'<div class="bt" style="left:120px;top:760px;width:720px;height:210px;background:#2f6bff">{sinal(1,96)}Certo</div><div class="bt" style="left:880px;top:760px;width:720px;height:210px;background:#d3303b">{sinal(0,96)}Errado</div>'
        fl='#2f6bff' if ok else '#d3303b'
        o+=caixa(480-1900,865-1900,3800,3800,f'background:{fl};border-radius:50%',f'{i}-f{k}')
        o+=f'<div class="t" id="{i}-s{k}" style="display:grid;place-items:center">{sinal(ok,680)}</div></div>'
        h+=o
        if k: j+=f'tl.set("#{i}-q{k}",{{opacity:1}},{t0:.3f});'
        j+=f'tl.fromTo("#{i}-x{k}",{{x:60,filter:"blur(8px)"}},{{x:0,filter:"blur(0px)",duration:.22,ease:"power3.out"}},{t0:.3f});'
        j+=f'K.pula(tl,"#{i}-p",{tp:.3f},434,668,260,.42);tl.fromTo("#{i}-f{k}",{{scale:0}},{{scale:1,duration:.34,ease:"power2.in"}},{tp:.3f});tl.fromTo("#{i}-s{k}",{{scale:.3,opacity:0}},{{scale:1,opacity:1,duration:.3,ease:"back.out(1.6)"}},{tp+.26:.3f});'
        sons.append(('click-soft' if ok else 'impact-bass-2',tp,.5 if ok else .45))
    return cena(i,'#0b4637',h+ponto(i+'-p',20),j),sons

def mini(p,l,c,m):
    """O início do Kai, com a cor da pessoa em oklch."""
    tom=f'oklch({l} {c} {m})';pt=f'oklch({l*3.2-.76:.2f} {c*1.5} {m})'
    v='background:#ffffff12;box-shadow:inset 0 2px 0 #ffffff2b,inset 0 0 0 1px #ffffff14;border-radius:26px'
    s=caixa(0,0,250,820,v,'',f'<svg class="a" style="left:28px;top:30px" width="118" height="71" viewBox="0 10 184 110">{LOGO}<path fill="{pt}" d="M168 20h16v16h-16zM105 73h24v24h-24z"/></svg>'
      +caixa(18,140,214,62,f'background:{tom};border-radius:18px;font-size:28px;font-weight:650;padding:13px 24px','','Início')
      +''.join(capa('',d,k,f'left:26px;top:{250+q*76}px;width:46px;height:46px;border-radius:12px')+f'<div class="a" style="left:88px;top:{255+q*76}px;font-size:26px;white-space:nowrap">{n}</div>' for q,(d,k,n) in enumerate([('grafico','amarelo','Dados'),('globo','azul','Nuvem'),('baloes','roxo','Inglês')])))
    s+='<div class="a" style="left:290px;top:6px;font-size:52px;font-weight:800">Boa noite</div>'
    for q,(d,k,n,sub) in enumerate([('grafico','amarelo','Analista de Dados','60 de 90 certas'),('globo','azul','Nuvem','10 de 24 certas')]):
        s+=caixa(290+q*432,96,408,340,v+';overflow:hidden','',capa('',d,k,'left:0;top:0;width:408px;height:210px;border-radius:0',70-20*q)+f'<div class="a" style="left:24px;top:232px;font-size:32px;font-weight:700">{n}<div style="font-size:24px;font-weight:400;opacity:.7;margin-top:4px">{sub}</div></div>'+(caixa(262,274,124,52,f'background:{tom};box-shadow:inset 0 2px 0 #ffffff40;border-radius:16px;font-size:23px;font-weight:700;display:grid;place-items:center','','Continuar') if q==0 else ''))
    s+=caixa(290,460,840,360,v,'','<div class="a" style="left:30px;top:24px;font-size:28px;font-weight:700">Desempenho</div><svg class="a" style="left:40px;top:84px" width="240" height="240" viewBox="0 0 100 100" fill="none" stroke-width="13"><circle cx="50" cy="50" r="42" stroke="#ffffff1c"/><circle cx="50" cy="50" r="42" stroke="#2f6bff" pathLength="100" stroke-dasharray="58 100" transform="rotate(-90 50 50)"/><circle cx="50" cy="50" r="42" stroke="#d3303b" pathLength="100" stroke-dasharray="18 100" stroke-dashoffset="-59" transform="rotate(-90 50 50)"/><text x="50" y="58" fill="#fff" font-size="21" font-weight="800" text-anchor="middle" font-family="Golos Text">58%</text></svg>'
      +''.join(f'<div class="a" style="left:340px;top:{92+q*82}px;font-size:26px">{n}</div>'+caixa(340,132+q*82,450,12,'background:#ffffff1c;border-radius:6px;overflow:hidden','',caixa(0,0,z,12,'background:#2f6bff')+caixa(z+4,0,80,12,'background:#d3303b')) for q,(n,z) in enumerate([('Analista de Dados',290),('Nuvem',190),('Inglês',200)])))
    return s
CORES4=[('vinho',.42,.145,15),('azul',.45,.17,262),('verde',.45,.12,160),('roxo',.45,.19,300),('vinho2',.42,.145,15)]
def fundo_cor(l,c,m): return f'radial-gradient(1500px 900px at 10% -8%,oklch({l} {c*.9} {m}) 0%,transparent 72%),radial-gradient(1300px 900px at 108% 40%,oklch({l-.08} {c*.7} {m}) 0%,transparent 72%),oklch(.17 .035 {m})'
def cor(i,B,dur,golpes=(0,2,4,6),titulo=(('Do seu',1),('jeito.',0)),com_roda=True,cores=CORES4):
    h='';cx,cy=330,800
    for k,(n,l,c,m) in enumerate(cores[:len(golpes)+1]):
        roda=caixa(cx-125,cy-125,250,250,'border-radius:50%;background:conic-gradient(from 0deg in oklch longer hue,oklch(.62 .2 0),oklch(.62 .2 360));box-shadow:0 20px 50px #0006','',caixa(65,65,120,120,f'border-radius:50%;background:oklch({l+.1} {c*1.2} {m});box-shadow:0 0 0 12px #160a0c'))
        h+=f'<div class="t" id="{i}-k{k}" data-layout-allow-overlap data-layout-allow-occlusion style="background:{fundo_cor(l,c,m)};z-index:{k+1}">{roda if com_roda else ''}<div class="a" style="left:720px;top:130px;width:1130px;height:820px">{mini(i,l,c,m)}</div></div>'
    h+=tit(i+'-t',120,150,170,list(titulo))+ponto(i+'-p')
    j=f'K.tit(tl,"#{i}-t",{B*.9:.3f},.14);K.poe(tl,"#{i}-p",{cx-46},{cy-46-250});'
    sons=[]
    for k,g in enumerate(golpes):
        t=g*B
        if k==0 and g==0: j+=f'K.e["#{i}-p"]={{x:{cx-46},y:{cy-92}}};tl.set("#{i}-p .py",{{y:{cy-92}}},0);K.amassa(tl,"#{i}-p",.0,1.2);'
        else: j+=f'K.pula(tl,"#{i}-p",{t:.3f},{cx-46},{cy-92},230,.44);'
        j+=f'tl.fromTo("#{i}-k{k+1}",{{clipPath:"circle(0px at {cx}px {cy}px)"}},{{clipPath:"circle(1900px at {cx}px {cy}px)",duration:{.95 if k==0 else .8},ease:"power2.inOut"}},{t:.3f});'
        sons.append(('impact-bass-1' if k==0 else 'click-soft',t,.5))
    return cena(i,'#160a0c',h,j),sons

def fichas(i,B,dur,fundo='#152c6e',cobre='#120809',titulo=(('Errou? Volta depois.',1),),voltas=((1,'1 dia'),(3,'3 dias'),(9,'9 dias'))):
    X,Y,W,H=620,290,680,470
    face='position:absolute;inset:0;border-radius:40px;backface-visibility:hidden;display:grid;place-items:center;'
    h=tit(i+'-t',120,90,140,titulo)
    h+=f'<div class="a" id="{i}-car" style="left:{X}px;top:{Y}px;width:{W}px;height:{H}px;z-index:10"><div id="{i}-vira" style="position:absolute;inset:0;transform-style:preserve-3d"><div style="{face}background:#d3303b">{sinal(0,260)}</div><div style="{face}background:#d3dfff;color:#152c6e;transform:rotateY(180deg);padding:44px;font-size:64px;font-weight:650;line-height:1.15"><span>O que a lei chama de titular?</span></div><div id="{i}-cert" style="{face}background:#2f6bff;transform:rotateY(180deg);opacity:0">{sinal(1,260)}</div></div></div>'
    xs=[430,860,1290]
    h+=caixa(200,960,1520,10,'background:#ffffff33;border-radius:5px')
    for k,(d,txt) in enumerate(voltas): h+=caixa(xs[k],868,200,192,'',f'{i}-m{k}',caixa(82,79,36,36,'background:#fff;border-radius:10px;',f'{i}-mk{k}')+f'<div class="a" style="left:0;width:200px;top:128px;text-align:center;font-size:44px;font-weight:700">{txt}</div>')
    h+=ponto(i+'-p',12)+f'<div class="cobre" id="{i}-cobre" style="background:{cobre}"></div>'
    j=f'K.tit(tl,"#{i}-t",.05,.18);K.poe(tl,"#{i}-p",214,868);tl.set("#{i}-car",{{transformPerspective:1600}},0);tl.fromTo("#{i}-vira",{{rotationY:0,scale:1.35}},{{rotationY:0,scale:1,duration:.35,ease:"expo.out"}},0);tl.fromTo("#{i}-vira",{{rotationY:0}},{{rotationY:180,duration:.45,ease:"power2.inOut",immediateRender:false}},{B*.9:.3f});'
    for k in range(3): j+=f'tl.set("#{i}-mk{k}",{{opacity:.35}},0);tl.fromTo("#{i}-m{k}",{{opacity:0}},{{opacity:1,duration:.2}},{.3+.08*k:.2f});'
    sai=[1.9*B,3.6*B,5.1*B];che=[3*B,4.6*B,6*B];sons=[]
    for k in range(3):
        j+=f'tl.fromTo("#{i}-car",{{x:0,rotation:0}},{{x:1500,rotation:10,duration:.32,ease:"power3.in",immediateRender:false}},{sai[k]:.3f});tl.fromTo("#{i}-car",{{x:-1500,rotation:-10}},{{x:0,rotation:0,duration:.46,ease:"power4.out",immediateRender:false}},{che[k]-.2:.3f});K.pula(tl,"#{i}-p",{che[k]:.3f},{xs[k]+54},868,110,.4);tl.set("#{i}-mk{k}",{{opacity:1}},{che[k]:.3f});'
        sons.append(('whoosh-short',sai[k]+.02,.28))
    j+=f'tl.set("#{i}-cert",{{opacity:1}},{6.5*B:.3f});tl.fromTo("#{i}-vira",{{rotationY:180,scale:1}},{{rotationY:540,scale:1.08,duration:.5,ease:"power3.out",immediateRender:false}},{6.5*B:.3f});K.cobre(tl,"#{i}-cobre",{dur});'
    return cena(i,fundo,h,j),sons+[('click-soft',6.7*B,.5)]

def trilha(i,B,dur,titulo=(('Um passo',1),('de cada vez.',0)),deita=6):
    nomes=['LGPD','Média','Phrasal verbs','JOIN sem medo','Crase'];dias=['Seg','Ter','Qua','Qui','Sex']
    aulas=[('Dados sensíveis','40 min','#0b4637'),('Mediana','25 min','#641c38'),('Phrasal verbs','30 min','#33206f'),('JOIN sem medo','35 min','#152c6e'),('Crase','25 min','#6e2810')]
    h=tit(i+'-t',110,64,130,list(titulo));j=f'K.tit(tl,"#{i}-t",.05,.14);K.poe(tl,"#{i}-p",-140,848);'
    X=lambda k:110+k*344
    for k in range(5):
        y=940-k*118
        h+=caixa(X(k),y,328,1400,'background:#2a1518;border-radius:26px;box-shadow:inset 0 2px 0 #ffffff26',f'{i}-d{k}',
          caixa(0,0,328,1400,'background:#8f1d33;border-radius:26px;box-shadow:inset 0 2px 0 #ffffff40;opacity:0',f'{i}-on{k}')
          +f'<div class="a" id="{i}-n{k}" style="left:28px;top:26px;font-size:38px;font-weight:700;white-space:nowrap">{nomes[k]}</div><div class="a" id="{i}-s{k}" style="left:28px;top:22px;font-size:46px;font-weight:800;opacity:0">{dias[k]}</div>'
          +''.join(caixa(20,104+q*166,288,150,f'background:{aulas[(k+q*2)%5][2]};border-radius:20px;font-size:32px;font-weight:650;padding:26px 22px;white-space:nowrap;opacity:0',f'{i}-a{k}{q}',f'{aulas[(k+q*2)%5][0]}<div style="font-size:29px;font-weight:400;opacity:.75;margin-top:6px">{aulas[(k+q*2)%5][1]}</div>') for q in range(2)))
        j+=f'tl.fromTo("#{i}-d{k}",{{y:{1200-y}}},{{y:0,duration:.5,ease:"expo.out"}},{.05+k*.06:.2f});'
        j+=f'K.pula(tl,"#{i}-p",{(k+1)*B*(deita-.6)/5.4:.3f},{X(k)+118},{y-92},110);tl.fromTo("#{i}-on{k}",{{opacity:0}},{{opacity:1,duration:.12}},{(k+1)*B*(deita-.6)/5.4:.3f});'
        t=deita*B
        j+=f'tl.fromTo("#{i}-d{k}",{{y:0}},{{y:{520-y},duration:.55,ease:"power3.inOut",immediateRender:false}},{t+.03*(4-k):.3f});K.some(tl,"#{i}-n{k}",{t:.3f});tl.fromTo("#{i}-on{k}",{{opacity:1}},{{opacity:0,duration:.3,immediateRender:false}},{t+.1:.3f});tl.fromTo("#{i}-s{k}",{{opacity:0}},{{opacity:1,duration:.2}},{t+.35:.3f});'
        for q in range(2): j+=f'tl.fromTo("#{i}-a{k}{q}",{{opacity:0,scale:.8}},{{opacity:1,scale:1,duration:.32,ease:"back.out(1.5)"}},{t+B*1.05+k*.07+q*.3:.3f});'
    fim=dur/B
    j+=f'K.leva(tl,"#{i}-p",{deita*B:.3f},428,.55,"power3.inOut");'
    passos=[p for p in (deita+2,deita+3,deita+4,deita+5) if p<fim-.2]
    for q,p in enumerate(passos): j+=f'K.pula(tl,"#{i}-p",{p*B:.3f},{X(3-q)+118},428,60);'
    return cena(i,VINHO,h+ponto(i+'-p'),j),[('pop',deita*B+B*1.05,.2),('whoosh-short',deita*B,.28)]

def assistente(i,B,dur,cobre='#f2648f'):
    ic=f'<svg width="64" height="64" viewBox="0 0 24 24"><path fill="#d97757" fill-rule="evenodd" d="{CLAUDE}"/></svg>'
    h=tit(i+'-t',110,80,140,[('Pede e aparece.',1)],'#3a1002')
    v='background:#1d1214;border-radius:44px;box-shadow:0 30px 80px #0005'
    h+=caixa(110,300,800,670,v,f'{i}-chat',caixa(130,60,620,210,'background:#ffffff1c;border-radius:36px 36px 10px 36px;padding:34px 40px;font-size:50px;line-height:1.2;font-weight:500',f'{i}-msg','Monta meu estudo de Estatística')+f'<div class="a" id="{i}-res" style="left:56px;top:330px;display:flex;align-items:center;gap:26px;font-size:60px;font-weight:700">{ic}<div>Feito.<div style="font-size:36px;font-weight:450;opacity:.7;margin-top:8px">2 resumos e 15 questões</div></div></div>')
    itens=[('Média e mediana','Resumo'),('Desvio padrão','Resumo'),('Probabilidade','15 questões')]
    h+=caixa(1010,300,800,670,v,f'{i}-kai',capa('','grafico','rosa','left:40px;top:40px;width:130px;height:130px')+'<div class="a" style="left:200px;top:74px;font-size:54px;font-weight:800">Estatística</div>'
       +''.join(caixa(40,214+q*142,720,126,'background:#ffffff14;box-shadow:inset 0 2px 0 #ffffff26;border-radius:28px;padding:22px 30px;font-size:40px;font-weight:650',f'{i}-i{q}',f'{n}<div style="font-size:29px;font-weight:400;opacity:.7">{s}</div><div class="a" style="right:28px;top:32px">{ic}</div>') for q,(n,s) in enumerate(itens)))
    h+=ponto(i+'-p')+f'<div class="cobre" id="{i}-cobre" style="background:{cobre}"></div>'
    j=f'''K.tit(tl,"#{i}-t",.03,.14);tl.fromTo("#{i}-chat",{{y:900}},{{y:0,duration:.5,ease:"expo.out"}},0);tl.fromTo("#{i}-kai",{{y:900}},{{y:0,duration:.55,ease:"expo.out"}},.08);
K.surge(tl,"#{i}-msg",{B:.3f},{{y:50,scale:.9}},.4,"back.out(1.4)");K.surge(tl,"#{i}-res",{3*B:.3f},{{x:-30}},.3);
K.poe(tl,"#{i}-p",640,-120);K.cai(tl,"#{i}-p",{1.9*B:.3f},208,.45);K.pula(tl,"#{i}-p",{3*B:.3f},1360,208,150,.5);'''
    for q in range(3): j+=f'K.surge(tl,"#{i}-i{q}",{(3.5+q)*B:.3f},{{y:-40,scale:.92}},.42,"back.out(1.5)");'
    j+=f'K.pula(tl,"#{i}-p",{5.5*B:.3f},1520,208,70);K.pula(tl,"#{i}-p",{6.6*B:.3f},1650,208,70);K.cobre(tl,"#{i}-cobre",{dur});'
    return cena(i,'#ff7a45',h,j),[('pop',B,.3)]+[('pop',(3.5+q)*B,.24) for q in range(3)]+[('whoosh-short',dur-.34,.28)]

def simulado(i,B,dur,cobre='#0b4637',nota=78.3,vira=4.5):
    import random;R=random.Random(7)
    h=tit(i+'-t',110,80,140,[('Simulado com nota.',1)],'#3b0716')+f'<div class="a" id="{i}-r" data-layout-allow-overlap style="left:110px;top:320px;font-size:330px;font-weight:800;letter-spacing:-.05em;color:#fff;font-variant-numeric:tabular-nums"><span id="{i}-hh">120</span><span style="font-size:90px;font-weight:500;margin-left:20px">min</span></div>'
    j=f'K.tit(tl,"#{i}-t",.03,.14);K.conta(tl,"#{i}-hh",.1,{(vira-.4)*B:.3f},120,0);'
    for k in range(30):
        x,y=1010+(k%6)*140,330+(k//6)*126; ok=R.random()<.8
        h+=caixa(x,y,112,104,'background:#641c38;border-radius:26px;',f'{i}-g{k}',caixa(0,0,112,104,f'background:{"#2f6bff" if ok else "#d3303b"};border-radius:26px;display:grid;place-items:center',f'{i}-h{k}',sinal(ok,64)))
        j+=f'tl.fromTo("#{i}-h{k}",{{opacity:0,scale:.4}},{{opacity:1,scale:1,duration:.24,ease:"back.out(1.7)"}},{.35+k*(vira*B-.75)/30:.3f});'
    h+=f'<div class="t" id="{i}-pan" style="background:#2f6bff;z-index:24;clip-path:inset(100% 0 0 0)"></div><div class="a" id="{i}-n" style="left:0;width:1920px;top:250px;text-align:center;font-size:560px;line-height:1;font-weight:800;letter-spacing:-.06em;z-index:25;opacity:0;font-variant-numeric:tabular-nums">0</div>'
    h+=ponto(i+'-p')+f'<div class="cobre" id="{i}-cobre" style="background:{cobre}"></div>'
    t=vira*B
    j+=f'''K.poe(tl,"#{i}-p",130,-120);K.cai(tl,"#{i}-p",{B:.3f},256,.45);K.pula(tl,"#{i}-p",{2*B:.3f},260,256,70);K.pula(tl,"#{i}-p",{3*B:.3f},390,256,70);
tl.fromTo("#{i}-pan",{{clipPath:"inset(100% 0% 0% 0%)"}},{{clipPath:"inset(0% 0% 0% 0%)",duration:.3,ease:"power3.inOut"}},{t-.15:.3f});tl.fromTo("#{i}-n",{{opacity:0,scale:.7}},{{opacity:1,scale:1,duration:.4,ease:"back.out(1.4)"}},{t:.3f});K.conta(tl,"#{i}-n",{t:.3f},{1.7*B:.3f},0,{nota},1);
K.pula(tl,"#{i}-p",{t+.95*B:.3f},914,190,170,.5);K.pula(tl,"#{i}-p",{t+2*B:.3f},914,190,120);K.cobre(tl,"#{i}-cobre",{dur});'''
    if dur-t>5*B:
        h+=f'<div class="a" id="{i}-mais" style="left:0;width:1920px;top:850px;text-align:center;font-size:84px;font-weight:600;z-index:25">12,5 a mais que no último</div>'
        j+=f'K.surge(tl,"#{i}-mais",{t+2.6*B:.3f},{{y:40}},.35);K.pula(tl,"#{i}-p",{t+3.5*B:.3f},914,190,120);'
    return cena(i,'#f2648f',h,j),[('impact-bass-2',t,.45),('whoosh-short',dur-.34,.28)]

def duvidas(i,B,dur,cobre='#120809'):
    h=tit(i+'-t',110,80,140,[('Pergunta pro seu material.',1)])
    h+=caixa(110,330,780,220,'background:#fff;border-radius:52px 52px 14px 52px;color:#0b2c23;font-size:64px;font-weight:650;line-height:1.12;padding:38px 48px',f'{i}-q',letras('Quem é o controlador?').replace('&nbsp;</span>',' </span>'))
    h+=caixa(110,620,780,300,'background:#c9f5e6;color:#0b3a2d;border-radius:14px 52px 52px 52px;font-size:50px;font-weight:600;line-height:1.2;padding:40px 48px',f'{i}-r','Quem decide sobre os dados.<div style="font-size:32px;font-weight:450;opacity:.7;margin-top:18px">Lei 13.709, página 3</div>')
    L=[(700,0),(640,0),(690,0),(420,0),(0,1),(700,0),(660,0),(700,0),(300,0)];y=70;pg=''
    for w,m in L:
        if m: pg+=caixa(60,y+14,720,150,'background:#8f1d33;border-radius:14px',f'{i}-m')+f'<div class="a" id="{i}-mt" style="left:84px;top:{y+30}px;width:690px;font-size:42px;font-weight:700;line-height:1.35;color:#1a1a1e">Controlador: a quem competem as decisões sobre os dados</div>';y+=192
        else: pg+=caixa(70,y,w,20,'background:#cfcfd4;border-radius:10px');y+=58
    h+=caixa(1000,300,840,1000,'background:#fff;border-radius:30px 30px 0 0;box-shadow:0 -20px 80px #0005',f'{i}-pg',pg)+ponto(i+'-p')+f'<div class="cobre" id="{i}-cobre" style="background:{cobre}"></div>'
    j=f'''K.tit(tl,"#{i}-t",.03,.12);K.surge(tl,"#{i}-q",.15,{{x:-120}},.4);K.escreve(tl,"#{i}-q",.3,{1.5*B:.3f});tl.fromTo("#{i}-pg",{{y:900}},{{y:0,duration:.6,ease:"expo.out"}},{1.6*B:.3f});
K.poe(tl,"#{i}-p",1040,-120);K.cai(tl,"#{i}-p",{2.9*B:.3f},208,.45);K.pula(tl,"#{i}-p",{3.9*B:.3f},1720,480,120,.46);
tl.fromTo("#{i}-m",{{scaleX:0}},{{scaleX:1,duration:.45,ease:"power3.inOut",transformOrigin:"100% 50%"}},{3.95*B:.3f});tl.fromTo("#{i}-mt",{{color:"#1a1a1e"}},{{color:"#ffffff",duration:.25}},{4.3*B:.3f});
K.surge(tl,"#{i}-r",{4.4*B:.3f},{{y:60,scale:.94}},.42,"back.out(1.3)");K.cobre(tl,"#{i}-cobre",{dur});'''
    return cena(i,'#0b4637',h,j),[('key-press',.35+q*.14,.22) for q in range(5)]+[('pop',4.4*B,.3),('whoosh-short',dur-.34,.28)]

def subida(i,B,dur,junto=None,titulo=None):
    n=round(dur/B);larg,alt=300,118;cs=[('templo','azul'),('baloes','roxo'),('globo','verde'),('cadeado','verde'),('grafico','rosa'),('aspas','laranja'),('livro','amarelo'),('frasco','rosa'),('codigo','azul')]
    h=f'<svg class="a" id="{i}-sol" style="left:110px;top:50px" width="600" height="600" viewBox="0 0 100 100" fill="none" stroke-width="11"><circle cx="50" cy="50" r="42" stroke="#ffffff14"/><circle id="{i}-az" cx="50" cy="50" r="42" stroke="#2f6bff" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 50 50)"/><circle id="{i}-ve" cx="50" cy="50" r="42" stroke="#d3303b" pathLength="100" stroke-dasharray="0 100" transform="rotate(200 50 50)"/></svg><div class="a" style="left:110px;width:600px;top:265px;text-align:center;font-size:150px;font-weight:800;letter-spacing:-.05em"><span id="{i}-pc">0</span>%</div>'
    j=f'tl.fromTo("#{i}-az",{{attr:{{"stroke-dasharray":"0 100"}}}},{{attr:{{"stroke-dasharray":"78 100"}},duration:{dur*.86:.3f},ease:"power1.inOut"}},.1);tl.fromTo("#{i}-ve",{{attr:{{"stroke-dasharray":"0 100"}}}},{{attr:{{"stroke-dasharray":"14 100"}},duration:{dur*.3:.3f},ease:"power2.out"}},{dur*.55:.3f});K.conta(tl,"#{i}-pc",.1,{dur*.86:.3f},0,78,0,"power1.inOut");'
    m='';x0,y0=300,860
    for k in range(n+7):
        d,c=cs[k%len(cs)];X,Y=x0+k*larg,y0-k*alt
        m+=caixa(X,Y,larg+2,2400,'background:linear-gradient(#8f1d33,#3a0c17 900px);box-shadow:inset 0 3px 0 #ffffff33',f'{i}-d{k}',capa(f'{i}-c{k}',d,c,f'left:50px;top:44px;width:200px;height:200px;opacity:.18'))
        if k<n: j+=f'tl.fromTo("#{i}-c{k}",{{opacity:.18}},{{opacity:1,duration:.12,immediateRender:false}},{k*B+.02:.3f});'
    j+=f'K.poe(tl,"#{i}-p",{x0+104},{y0-92});K.amassa(tl,"#{i}-p",0,.8);'
    if junto: m+=junto[0]
    for k in range(1,n): j+=f'K.pula(tl,"#{i}-p",{k*B:.3f},{x0+104+k*larg},{y0-92-k*alt},90,.32);'
    if junto: j+=junto[1](n,x0,y0,larg,alt,B)
    vx,vy=(n-1)*larg,(n-1)*alt
    j+=f'tl.fromTo("#{i}-m",{{x:0,y:0}},{{x:{-vx*.93:.0f},y:{vy*.93:.0f},duration:{(n-1)*B:.3f},ease:"none"}},{.35*B:.3f});'
    return cena(i,VINHO,h+f'<div class="t" id="{i}-m">{m}{ponto(i+"-p")}</div>',j),[]

def logo(i,B,dur,pousa=1.0,kanji=(3,4.1),url=4.2,extra='',ex_js=''):
    s=4.6;x0=(1920-184*s)/2;y0=230;px,py=x0+168*s,y0+10*s;q=16*s/92
    h=f'<div class="t" id="{i}-lg"><svg class="a" style="left:{x0}px;top:{y0}px;overflow:visible" width="{184*s}" height="{110*s}" viewBox="0 10 184 110">{LOGO}</svg><div class="a" id="{i}-olho" style="left:{x0+105*s}px;top:{y0+63*s}px;width:{24*s}px;height:{24*s}px;background:#e0294f"></div><div class="a" id="{i}-pto" style="left:{px}px;top:{py}px;width:{16*s}px;height:{16*s}px;background:#e0294f;opacity:0"></div></div>'
    h+=f'<svg class="a" id="{i}-kj" style="left:{960-290}px;top:{y0-30}px;opacity:0" width="580" height="580" viewBox="0 -880 1000 1000"><g transform="scale(1 -1)"><path fill="#fff" d="{KANJI}"/></g></svg>'
    h+=f'<div class="a" id="{i}-url" style="left:0;width:1920px;top:840px;text-align:center;font-size:64px;font-weight:600;letter-spacing:-.02em"><span style="display:inline-block">kai.jeitinho.workers.dev</span></div>'+ponto(i+'-p')+extra
    j=f'''tl.set("#{i}-p",{{x:{px-46+8*s:.1f},scale:{q:.3f},transformOrigin:"50% 100%"}},0);K.e["#{i}-p"]={{x:{px-46+8*s:.1f},y:-300}};tl.set("#{i}-p .py",{{y:{-300/q:.0f}}},0);
tl.fromTo("#{i}-p",{{y:-420}},{{y:{py+16*s-92:.1f},duration:{min(.6,pousa*B*.9):.3f},ease:"power2.in"}},{pousa*B-min(.6,pousa*B*.9):.3f});tl.set("#{i}-p .py",{{y:0}},0);K.amassa(tl,"#{i}-p",{pousa*B:.3f},1);
tl.set("#{i}-pto",{{opacity:1}},{pousa*B+.2:.3f});tl.set("#{i}-p",{{opacity:0}},{pousa*B+.2:.3f});K.treme(tl,"#{i}-lg",{pousa*B:.3f},14);tl.fromTo("#{i}-olho",{{scale:0}},{{scale:1,duration:.3,ease:"back.out(1.8)",transformOrigin:"50% 50%"}},{pousa*B+.12:.3f});
tl.fromTo("#{i}-url",{{clipPath:"inset(0% 100% 0% 0%)"}},{{clipPath:"inset(0% 0% 0% 0%)",duration:.6,ease:"power3.inOut"}},{url*B:.3f});'''
    if kanji: a,b=kanji;j+=f'tl.set("#{i}-lg",{{opacity:0}},{a*B:.3f});tl.set("#{i}-kj",{{opacity:1}},{a*B:.3f});tl.fromTo("#{i}-kj",{{scale:1.14}},{{scale:1,duration:.25,ease:"expo.out",transformOrigin:"50% 50%",immediateRender:false}},{a*B:.3f});tl.set("#{i}-kj",{{opacity:0}},{b*B:.3f});tl.set("#{i}-lg",{{opacity:1}},{b*B:.3f});'
    return cena(i,'#0c0c0e',h,j+ex_js),[('impact-bass-1',pousa*B,.6)]
