"""Peças do Kai usadas nos três vídeos. `python3 gerar.py` refaz as três pastas."""
import os
AQUI=os.path.dirname(os.path.abspath(__file__))
KANJI=open(AQUI+'/kai-kanji.txt').read(); CLAUDE=open(AQUI+'/claude.txt').read().strip()
TONS=dict(azul=('#4c7dff','#152c6e','#d3dfff'),verde=('#23b08a','#0b4637','#c9f5e6'),laranja=('#ff7a45','#6e2810','#ffd9c7'),amarelo=('#f2b705','#574100','#fff0b8'),roxo=('#9a7bff','#33206f','#e4dbff'),rosa=('#f2648f','#641c38','#ffd8e4'))
FORMAS=dict(
 aspas=lambda l,e:f'<path fill="{l}" d="M28 40h54v54L55 150H28l20-56H28zM112 40h54v54l-27 56h-27l20-56h-20z"/>',
 templo=lambda l,e:f'<path fill="{l}" d="M20 160h160v18H20zM32 60h136v18H32zM44 88h22v62H44zM89 88h22v62H89zM134 88h22v62h-22z"/><path fill="{e}" d="M32 60 100 24l68 36z"/>',
 cadeado=lambda l,e:f'<path fill="{l}" fill-rule="evenodd" d="M55 53h90v35h15v88H40V88h15zM73 71v17h54V71z"/><path fill="{e}" d="M88 114h24v36H88z"/>',
 baloes=lambda l,e:f'<path fill="{l}" d="M22 36h104v72H62l-22 24v-24H22z"/><path fill="{e}" d="M80 88h100v70h-16v22l-22-22H80z"/>',
 livro=lambda l,e:f'<path fill="{l}" d="M24 44h68v116H24zM108 44h68v116h-68z"/><path fill="{e}" d="M92 44h16v132H92zM40 68h36v12H40zM40 94h36v12H40zM124 68h36v12h-36zM124 94h22v12h-22z"/>',
 grafico=lambda l,e:f'<path fill="{l}" d="M32 112h30v52H32zM86 76h30v88H86zM140 36h30v128h-30z"/><path fill="{e}" d="M20 164h160v14H20z"/>',
 frasco=lambda l,e:f'<path fill="{l}" d="M66 24h68v18h-12v44l48 90H30l48-90V42H66z"/><path fill="{e}" d="M64 128h72l20 38H44zM92 100h14v14H92z"/>',
 globo=lambda l,e:f'<path fill="{l}" d="M66 22h68v18h26v26h18v68h-18v26h-26v18H66v-18H40v-26H22V66h18V40h26z"/><path fill="{e}" d="M62 52h38v16h20v26H96v20H76V94H56V68h6zM116 116h36v22h-18v18h-18z"/>',
 codigo=lambda l,e:f'<path fill="none" stroke="{l}" stroke-width="20" d="M72 50 30 100l42 50M128 50l42 50-42 50"/><path fill="{e}" d="M106 38h18l-30 124H76z"/>')
CSS='''
@font-face{font-family:"Golos Text";src:url("assets/fonts/golos-text-latin-wght-normal.woff2") format("woff2");font-weight:400 900}
#root{position:absolute;inset:0;overflow:hidden;font-family:"Golos Text",sans-serif;color:#fff;letter-spacing:-.01em}
#root *{box-sizing:border-box;margin:0}
.a{position:absolute}.t{position:absolute;inset:0}
.px{position:absolute;left:0;top:0;width:92px;height:92px;z-index:30}.py,.ps{width:100%;height:100%}.ps{background:#fff;transform-origin:50% 100%}
.tit{position:absolute;font-weight:800;line-height:1.02;letter-spacing:-.035em;z-index:20}.tit .l{display:block;white-space:nowrap}.tit .f{font-weight:400}.tit .w{display:inline-block}
.capa{position:absolute;overflow:hidden;border-radius:34px;background:var(--fu)}.capa svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.vidro{position:absolute;border-radius:30px;background:#1d1214;box-shadow:inset 0 2px 0 #ffffff26,inset 0 0 0 1px #ffffff14,0 24px 60px #00000059}
.linha{position:absolute;display:flex;align-items:center;gap:28px;padding:0 28px;font-size:40px;font-weight:650;color:#fff}.linha .capa{position:relative;flex:none;width:104px;height:104px;border-radius:24px}.linha small{display:block;font-size:28px;font-weight:450;color:#ffffffb8;margin-top:4px}
.bt{position:absolute;border-radius:44px;display:flex;align-items:center;justify-content:center;gap:26px;font-size:50px;font-weight:700;box-shadow:inset 0 2px 0 #ffffff4d}
.cobre{position:absolute;inset:0;z-index:60}
'''
def sinal(certo,tam,cor='#fff'): return f'<svg width="{tam}" height="{tam}" viewBox="0 0 100 100" fill="none" stroke="{cor}" stroke-width="18">'+('<circle cx="50" cy="50" r="32"/>' if certo else '<path d="m20 20 60 60M80 20 20 80"/>')+'</svg>'
def ponto(i,z=30): return f'<div class="px" id="{i}" style="z-index:{z}"><div class="py"><div class="ps"></div></div></div>'
def tit(i,x,y,tam,linhas,cor='#fff',extra=''):
    ls=''.join(f'<span class="l{"" if forte else " f"}">'+' '.join(f'<span class="w">{w}</span>' for w in txt.split())+'</span>' for txt,forte in linhas)
    return f'<div class="tit" id="{i}" style="left:{x}px;top:{y}px;font-size:{tam}px;color:{cor};{extra}">{ls}</div>'
def letras(txt): return ''.join(f'<span class="c">{c if c!=" " else "&nbsp;"}</span>' for c in txt)
def capa(i,des,cor,est='',cheia=100):
    c,f,cl=TONS[cor]; q='viewBox="0 0 200 200"'; bg='M-600-600h1400v1400h-1400z'
    id_=f' id="{i}"' if i else ''
    apag=f'<svg {q}><path fill="{f}" d="{bg}"/>{FORMAS[des](f"color-mix(in srgb,{c} 48%,{f})",f"color-mix(in srgb,{f} 80%,#000)")}</svg>' if cheia<100 else ''
    return f'<div class="capa"{id_} style="--fu:{f};{est}">{apag}<svg {q} style="clip-path:inset({100-cheia}% -999px -999px -999px)"><path fill="{c}" d="{bg}"/>{FORMAS[des](cl,f)}</svg></div>'
def linha(i,des,cor,nome,sub,x,y,w,h=152): return f'<div class="vidro linha" id="{i}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{capa("",des,cor)}<div>{nome}<small>{sub}</small></div></div>'
def caixa(x,y,w,h,est='',i='',dentro='',cl=''): return f'<div class="a {cl}"'+(f' id="{i}"' if i else '')+f' style="left:{x}px;top:{y}px;width:{w}px;height:{h}px;{est}">{dentro}</div>'
LOGO='<path fill="currentColor" d="M0 10h16v110H0z M16 78 42 50h22L16 101z M24 86 38 72 69 120H47z M168 50h16v70h-16z"/><path d="M82 57h63v56H89V80" fill="none" stroke="currentColor" stroke-width="14"/>'
def cena(i,fundo,html,js,css=''):
    return f'''<template>
<style>{CSS}{css}</style>
<div id="root" data-composition-id="{i}" data-width="1920" data-height="1080">
<div class="t" id="{i}-fundo" style="background:{fundo}"></div>
{html}
</div>
<script>
(() => {{
const tl = gsap.timeline({{ paused: true }})
{js}
window.__timelines["{i}"] = tl
}})()
</script>
</template>
'''
