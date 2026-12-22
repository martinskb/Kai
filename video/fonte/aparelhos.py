"""Telefone e computador em uso. O dedo e a seta moram dentro do aparelho, então acompanham quando ele gira."""
from kit import *
from cenas import MATS
TELA=lambda n,w,extra='':f'<img src="assets/telas/{n}.webp" width="{w}" {extra} style="position:absolute;left:0;top:0;display:block">'
def espiral(i,x,y,tam,cor): return f'<svg class="a" id="{i}" data-layout-ignore style="left:{x}px;top:{y}px;z-index:-1;overflow:visible" width="{tam}" height="{tam}" viewBox="75 43 77 77"><path d="M82 57h63v56H89V80" fill="none" stroke="{cor}" stroke-width="14"/><path fill="{cor}" d="M105 73h24v24h-24z"/></svg>'
def dedo(i,tam=230): return f'<div class="a" id="{i}" data-layout-ignore style="left:0;top:0;z-index:9;opacity:0"><div id="{i}-i" style="transform-origin:0 0"><svg style="position:absolute;left:{-tam*.46}px;top:{-tam*.04}px;overflow:visible" width="{tam}" height="{tam*2.4}" viewBox="0 0 200 480"><path fill="#8f1d33" d="M44 300h140v3000H44z"/><path fill="#ffd9c7" d="M70 0h44v150H70zM114 120h26v30h-26zM140 126h26v30h-26zM166 136h24v30h-24zM40 146h150v120H40zM8 160h40v70H8zM60 250h108v56H60z"/><path fill="#c98a6d" d="M114 120h5v66h-5zM140 126h5v60h-5zM166 136h5v50h-5zM60 266h108v8H60z"/><path fill="#fff" d="M80 8h24v26H80z"/></svg></div></div>'
def seta(i,tam=74): return f'<div class="a" id="{i}" data-layout-ignore style="left:0;top:0;z-index:9;opacity:0"><div id="{i}-i" style="transform-origin:0 0"><svg style="position:absolute;left:0;top:0;overflow:visible" width="{tam}" height="{tam*1.4}" viewBox="0 0 100 140"><path fill="#0c0c0e" stroke="#fff" stroke-width="9" stroke-linejoin="round" d="M4 4v104l26-24 18 42 20-9-18-41h36z"/></svg></div></div>'
def celular(i,x,y,h,telas,sobre=''):
    """x,y são da tela; dentro tudo é em pontos de 390 por 844"""
    corpo=caixa(-15,-15,420,874,'background:#0c0c0e;border-radius:66px;box-shadow:inset 0 0 0 3px #ffffff38,0 40px 90px #0000006b')+caixa(405,190,6,96,'background:#2b2b30;border-radius:0 5px 5px 0')
    return f'<div class="a" style="left:{x}px;top:{y}px;width:390px;height:844px;transform:scale({h/844:.4f});transform-origin:0 0;z-index:8"><div class="a" id="{i}" data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow style="left:0;top:0;width:390px;height:844px">{corpo}<div class="a" data-layout-allow-overflow style="left:0;top:0;width:390px;height:844px;border-radius:52px;overflow:hidden;background:#120809">{telas}</div>{sobre}</div></div>'
def moldura(x,y,w,h):
    """a carcaça do computador em volta de uma tela que já existe no mundo"""
    b=w*.016
    return caixa(x-b,y-b,w+2*b,h+2*b,f'background:#0c0c0e;border-radius:{w*.026:.0f}px;box-shadow:inset 0 0 0 {w*.0016:.1f}px #ffffff38,0 {w*.03:.0f}px {w*.07:.0f}px #00000066')+caixa(x-w*.085,y+h+b,w*1.17,w*.03,f'background:linear-gradient(#f4f2f4,#b9b4bd);border-radius:{w*.006:.0f}px {w*.006:.0f}px {w*.03:.0f}px {w*.03:.0f}px')+caixa(x+w*.42,y+h+b,w*.16,w*.011,f'background:#8f8a94;border-radius:0 0 {w*.01:.0f}px {w*.01:.0f}px')
def anda(E,el,pts):
    """(batida em que chega, x, y[, duração em batidas]); o primeiro é de onde sai"""
    b0,x,y=pts[0][:3];E.js(f'tl.set("#{el}",{{x:{x:.1f},y:{y:.1f},opacity:0}},0);tl.set("#{el}",{{opacity:1}},{E.t(b0):.3f});')
    ant=E.t(b0)
    for p in pts[1:]:
        t=E.t(p[0]);d=min(t-E.t(p[0]-(p[3] if len(p)>3 else .7)),t-ant)
        E.js(f'tl.fromTo("#{el}",{{x:{x:.1f},y:{y:.1f}}},{{x:{p[1]:.1f},y:{p[2]:.1f},duration:{d:.3f},ease:"power3.inOut",immediateRender:false}},{t-d:.3f});');x,y=p[1:3];ant=t
def onda(i): return f'<div class="a" id="{i}" data-layout-ignore style="left:-50px;top:-50px;width:100px;height:100px;border-radius:50%;border:9px solid #fff;z-index:8;opacity:0"></div>'
def toca(E,el,b,x,y,esc=1,som=True):
    t=E.t(b);E.js(f'tl.fromTo("#{el}-i",{{scale:1}},{{scale:.84,duration:.07,yoyo:true,repeat:1,ease:"power2.out",immediateRender:false}},{t-.07:.3f});tl.set("#{el}-o",{{x:{x:.1f},y:{y:.1f}}},{t-.01:.3f});tl.fromTo("#{el}-o",{{scale:{.3*esc},opacity:.95}},{{scale:{1.5*esc},opacity:0,duration:.38,ease:"power2.out",immediateRender:false}},{t:.3f});')
    if som:E.som('click-soft',b,.55)
def questao(i,k,txt,ok):
    """a tela de treino do celular, igual à do app"""
    d,cor,nome,_=MATS[k];c,fu,cl=TONS[cor];bt=lambda x,f,s,n:caixa(x,664,169,92,f'background:{f};border-radius:26px;box-shadow:inset 0 2px 0 #ffffff4d;text-align:center;font-size:19px;font-weight:700;padding-top:12px','',sinal(s,38)+f'<div>{n}</div>')
    h=f'<div class="a" style="left:20px;top:52px;font-size:20px;font-weight:700">{nome}</div><div class="a" style="right:20px;top:52px;font-size:20px;font-weight:700">Sair</div>'+''.join(caixa(20+35.4*q,92,31,8,f'background:{"#fff" if q<=k else "#ffffff40"};border-radius:4px') for q in range(10))
    h+=f'<svg class="a" style="left:120px;top:370px;opacity:.5" width="300" height="300" viewBox="0 0 200 200">{FORMAS[d](c,fu)}</svg><div class="a" style="left:20px;top:122px;font-size:20px;font-weight:600;color:{cl}">Questão {k+1} de 10</div><div class="a" style="left:20px;top:162px;width:350px;font-size:44px;line-height:1.12;font-weight:650;letter-spacing:-.02em">{txt}</div>'+bt(20,'#2f6bff',1,'Certo')+bt(201,'#d3303b',0,'Errado')
    h+=caixa(104-900,710-900,1800,1800,f'background:{"#2f6bff" if ok else "#d3303b"};border-radius:50%;transform:scale(0)',f'{i}-f')+f'<div class="a" id="{i}-s" style="left:0;top:0;width:390px;height:844px;display:grid;place-items:center;opacity:0">{sinal(ok,300)}</div>'
    return f'<div class="a" id="{i}" data-layout-allow-overflow style="left:0;top:0;width:390px;height:844px;overflow:hidden;background:{fu}">{h}</div>'
def responde(E,i,b):
    t=E.t(b);E.js(f'tl.fromTo("#{i}-f",{{scale:0}},{{scale:1,duration:.24,ease:"power2.in",immediateRender:false}},{t:.3f});tl.fromTo("#{i}-s",{{scale:.3,opacity:0}},{{scale:1,opacity:1,duration:.24,ease:"back.out(1.7)",immediateRender:false}},{t+.14:.3f});')
def gira(E,el,b0,b1,de,ate): E.js(f'tl.fromTo("#{el}",{{transformPerspective:2200,rotationY:{de[0]},rotationX:{de[1]},rotationZ:{de[2]}}},{{rotationY:{ate[0]},rotationX:{ate[1]},rotationZ:{ate[2]},duration:{E.t(b1)-E.t(b0):.3f},ease:"power1.out"}},{E.t(b0):.3f});')
