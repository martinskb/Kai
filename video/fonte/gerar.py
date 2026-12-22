"""Monta as três versões. Uso: python3 gerar.py [full-moon|escreve-ai|pray-for-me]. Reescreve as cenas: ajustes feitos à mão no Studio se perdem."""
import os,shutil,sys
from cenas import *
from extras import *
RAIZ=os.path.dirname(AQUI)
SFX=os.path.expanduser('~/.claude/skills/media-use/audio/assets/sfx/')
def filme(pasta,titulo,musica,dur,cenas_,vol=.62,mus=None):
    d=f'{RAIZ}/{pasta}';os.makedirs(d+'/compositions',exist_ok=True)
    for p in ('fonts','sfx'):os.makedirs(f'{d}/assets/{p}',exist_ok=True)
    shutil.copy(f'{RAIZ}/assets/fonts/golos-text-latin-wght-normal.woff2',d+'/assets/fonts/');shutil.copy(AQUI+'/kai.js',d+'/assets/');shutil.copy(AQUI+'/gsap.min.js',d+'/assets/');shutil.copy(AQUI+'/mundo.js',d+'/assets/');shutil.copy(f'{RAIZ}/assets/{musica}',d+'/assets/musica.mp3');shutil.copytree(f'{RAIZ}/assets/telas/video',d+'/assets/telas',dirs_exist_ok=True)
    for f in os.listdir(d+'/compositions'):os.remove(f'{d}/compositions/{f}')
    t=0;hosts='';sons=[]
    for nome,fn,seg,kw in cenas_:
        B=kw.pop('B');html,s=fn(nome,B,round(seg,3),**kw);open(f'{d}/compositions/{nome}.html','w').write(html)
        hosts+=f'      <div id="{nome}" data-composition-id="{nome}" data-composition-src="compositions/{nome}.html" data-start="{t:.3f}" data-duration="{seg:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080"></div>\n'
        sons+=[(a,t+b,v) for a,b,v in s];t+=seg
    assert abs(t-dur)<.02,(t,dur)
    tam={'impact-bass-1':2.1,'impact-bass-2':2.5,'whoosh-short':.57,'click-soft':.36,'key-press':.38,'pop':.7,'riser':10,'estalo':.5}
    livre=[0]*9;au=''
    for k,(a,b,v) in enumerate(sorted(sons,key=lambda z:z[1])):
        if not os.path.exists(f'{d}/assets/sfx/{a}.mp3'): shutil.copy(SFX+a+'.mp3' if os.path.exists(SFX+a+'.mp3') else f'{AQUI}/{a}.mp3',d+'/assets/sfx/')
        L=min(tam[a],dur-b);f=next(q for q in range(9) if livre[q]<=b);livre[f]=b+L
        au+=f'      <audio id="som-{k:02d}-{a}" class="clip" src="assets/sfx/{a}.mp3" data-start="{b:.3f}" data-duration="{L:.3f}" data-track-index="{3+f}" data-volume="{v}"></audio>\n'
    open(d+'/index.html','w').write(f'''<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="UTF-8" />
    <title>{titulo}</title>
    <meta name="viewport" content="width=1920, height=1080" />
    <script src="assets/gsap.min.js"></script>
    <script src="assets/kai.js"></script>
    <script src="assets/mundo.js"></script>
    <style>
      html, body {{ margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: #0c0c0e; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{dur}" data-width="1920" data-height="1080">
{hosts}      <audio id="musica" class="clip" src="assets/musica.mp3" data-start="0" data-duration="{mus or dur}" data-track-index="2" data-volume="{vol}"></audio>
{au}    </div>
    <script>
      window.__timelines["main"] = gsap.timeline({{ paused: true }})
    </script>
  </body>
</html>
''')
    open(d+'/hyperframes.json','w').write('{\n  "$schema": "https://hyperframes.heygen.com/schema/hyperframes.json",\n  "paths": { "blocks": "compositions", "components": "compositions/components", "assets": "assets" },\n  "authoringSkill": "hyperframes"\n}\n')
    open(d+'/meta.json','w').write('{ "id": "%s", "name": "%s" }\n'%(pasta,titulo))
    print(pasta,len(cenas_),'cenas',len(sons),'sons',dur,'s')
def full_moon():
    B=.62173;L=[('queda',queda,8),('escolha',escolha,8),('pdf',pdf,8),('treino',treino,8),('cor',cor,8),('fichas',fichas,8),('trilha',trilha,12),('assistente',assistente,8),('simulado',simulado,8),('duvidas',duvidas,8),('subida',subida,12),('logo',logo,8)]
    filme('full-moon','Kai: Full Moon',musica='musica.mp3',dur=round(104*B,3),cenas_=[(n,f,q*B,{'B':B}) for n,f,q in L])
def escreve_ai():
    B=.79006;Q=4*B
    L=[('saudade',saudade,1.580+Q,B,{}),('volta',volta,Q,B,{}),('denovo',denovo,Q,B,{}),('agora',agora,Q,B,{}),('todas',todas,Q,B,{}),('inicio',inicio,Q,B,{}),('semvoce',semvoce,Q,B,{}),
       ('desmonta',pdf,Q,B/2,{}),('estalo',estalo,Q,B,{}),('treino',treino,2*Q,B,{}),('assistente',assistente,Q,B/2,{'cobre':'#120809'}),('trilha',trilha,2*Q,B,{'deita':4}),('subida',subida,2*Q,B,{'junto':dupla('subida')}),
       ('logo',logo,5.36,B,{'pousa':2.577,'kanji':None,'url':3.2})]
    dur=round(sum(x[2] for x in L),3)
    filme('escreve-ai','Kai: Escreve Aí',musica='musica-escreve-ai.mp3',dur=dur,mus=55.3,cenas_=[(n,f,q,{'B':b,**k}) for n,f,q,b,k in L])
def pray_for_me():
    B=.59660
    L=[('noite',noite,8,1,{}),('peso',peso,8,1,{}),('sozinho',sozinho,12,1,{}),('estouro',estouro,8,1,{}),('treino',treino,8,1,{}),('fichas',fichas,8,1,{}),('trilha',trilha,8,1,{'deita':4,'titulo':(('12 dias.',1),('Dá tempo.',0))}),('pausa',pausa,4,1,{}),
       ('assistente',assistente,6,.75,{'cobre':'#0b4637'}),('duvidas',duvidas,6,.75,{'cobre':'#f2648f'}),('simulado',simulado,8,1,{'vira':2.05,'cobre':'#120809'}),('subida',subida,12,1,{})]
    L=[(n,f,q*B,B*m,k) for n,f,q,m,k in L]+[('logo',logo,5.6,B,{'kanji':(2.6,3.7),'url':4})]
    dur=round(sum(x[2] for x in L),3)
    filme('pray-for-me','Kai: Pray For Me',musica='musica-pray-for-me.mp3',dur=dur,mus=60.85,cenas_=[(n,f,q,{'B':b,**k}) for n,f,q,b,k in L])
TODOS={'full-moon':full_moon,'escreve-ai':escreve_ai,'pray-for-me':pray_for_me}
if __name__=='__main__':
    for n in sys.argv[1:] or TODOS: TODOS[n]()
