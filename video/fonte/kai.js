// Movimentos do quadradinho e dos títulos, iguais nos três vídeos. Tudo entra na linha do tempo: nada roda sozinho.
window.K = {
  e: {},
  poe(tl, s, x, y, k = 1) { K.e[s] = { x, y }; tl.set(s, { x, scale: k, transformOrigin: '50% 50%' }, 0); tl.set(s + ' .py', { y }, 0) },
  // pula de onde está até (x, y) e pousa em t
  pula(tl, s, t, x, y, alt = 130, d = 0.36) {
    const a = K.e[s], q = s + ' .ps', v = s + ' .py', topo = Math.min(a.y, y) - alt, i = t - d
    tl.fromTo(q, { scaleX: 1, scaleY: 1 }, { scaleX: 1.2, scaleY: 0.76, duration: 0.07, ease: 'power2.out', immediateRender: false }, i - 0.07)
    tl.fromTo(q, { scaleX: 1.2, scaleY: 0.76 }, { scaleX: 0.86, scaleY: 1.18, duration: 0.09, ease: 'power2.out', immediateRender: false }, i)
    tl.fromTo(s, { x: a.x }, { x, duration: d, ease: 'none', immediateRender: false }, i)
    tl.fromTo(v, { y: a.y }, { y: topo, duration: d * 0.5, ease: 'power2.out', immediateRender: false }, i)
    tl.fromTo(v, { y: topo }, { y, duration: d * 0.5, ease: 'power2.in', immediateRender: false }, i + d * 0.5)
    K.amassa(tl, s, t); K.e[s] = { x, y }
  },
  cai(tl, s, t, y, d = 0.45, forca = 1) {
    const a = K.e[s]
    tl.fromTo(s + ' .py', { y: a.y }, { y, duration: d, ease: 'power2.in', immediateRender: false }, t - d)
    tl.fromTo(s + ' .ps', { scaleX: 1, scaleY: 1 }, { scaleX: 0.82, scaleY: 1.24, duration: d * 0.8, ease: 'power2.in', immediateRender: false }, t - d)
    K.amassa(tl, s, t, forca); K.e[s] = { x: a.x, y }
  },
  amassa(tl, s, t, f = 1) {
    const q = s + ' .ps'
    tl.fromTo(q, { scaleX: 0.86, scaleY: 1.18 }, { scaleX: 1 + 0.32 * f, scaleY: 1 - 0.36 * f, duration: 0.05, ease: 'power2.out', immediateRender: false }, t)
    tl.fromTo(q, { scaleX: 1 + 0.32 * f, scaleY: 1 - 0.36 * f }, { scaleX: 1, scaleY: 1, duration: 0.14, ease: 'back.out(2.2)', immediateRender: false }, t + 0.05)
  },
  anda(tl, s, t, x, d) { const a = K.e[s]; tl.fromTo(s, { x: a.x }, { x, duration: d, ease: 'power2.inOut', immediateRender: false }, t); K.e[s] = { x, y: a.y } },
  // o quadradinho acompanha algo que sobe ou desce embaixo dele
  leva(tl, s, t, y, d, ease = 'power3.out') { const a = K.e[s]; tl.fromTo(s + ' .py', { y: a.y }, { y, duration: d, ease, immediateRender: false }, t); K.e[s] = { x: a.x, y } },
  tit(tl, s, t, passo = 0.09) { tl.fromTo(s + ' .w', { opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.18, stagger: passo, ease: 'power3.out' }, t) },
  some(tl, s, t, d = 0.16) { tl.fromTo(s, { opacity: 1 }, { opacity: 0, duration: d, ease: 'power2.in', immediateRender: false }, t) },
  surge(tl, s, t, de, d = 0.42, ease = 'expo.out', st = 0) { tl.fromTo(s, { opacity: 0, ...de }, { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: d, ease, stagger: st }, t) },
  cobre(tl, s, t, d = 0.3) { tl.fromTo(s, { scaleY: 0 }, { scaleY: 1, duration: d, ease: 'power3.in', transformOrigin: '50% 100%' }, t - d) },
  treme(tl, s, t, f = 16) { tl.fromTo(s, { y: 0 }, { y: f, duration: 0.05, ease: 'power2.out', immediateRender: false }, t); tl.fromTo(s, { y: f }, { y: 0, duration: 0.28, ease: 'elastic.out(1, 0.4)', immediateRender: false }, t + 0.05) },
  escreve(tl, s, t, d) { const n = document.querySelectorAll(s + ' .c').length; tl.fromTo(s + ' .c', { opacity: 0 }, { opacity: 1, duration: 0.01, stagger: d / Math.max(1, n), ease: 'none' }, t) },
  conta(tl, s, t, d, de, ate, casas = 0, ease = 'power3.out') {
    const o = { v: de }, alvo = document.querySelector(s), por = () => { alvo.textContent = o.v.toFixed(casas).replace('.', ',') }
    tl.fromTo(o, { v: de }, { v: ate, duration: d, ease, onUpdate: por, immediateRender: false }, t)
  },
}
K.quica = (tl, s, t) => { tl.fromTo(s, { scaleX: 1, scaleY: 1 }, { scaleX: 1.35, scaleY: 0.6, duration: 0.05, ease: 'power2.out', immediateRender: false }, t); tl.fromTo(s, { scaleX: 1.35, scaleY: 0.6 }, { scaleX: 1, scaleY: 1, duration: 0.22, ease: 'back.out(2.4)', immediateRender: false }, t + 0.05) }
