// A câmera livre. Tudo aqui é conta em cima do instante: o mesmo tempo dá sempre o mesmo quadro.
window.M = {
  roda(tl, F) {
    const $ = (s) => document.getElementById(s)
    const mundo = $('mundo'), px = $('p'), ps = $('ps'), ceuA = $('ceuA'), ceuB = $('ceuB'), brilho = $('brilho'), tudo = $('tudo'), furo = $('furo'), marca = $('marca')
    const lim = (v) => Math.max(0, Math.min(1, v))
    const vai = gsap.parseEase('power3.inOut'), chega = gsap.parseEase('expo.out'), mole = gsap.parseEase('power2.inOut')
    const mix = (a, b, p) => a + (b - a) * p, mod = (a, n) => ((a % n) + n) % n
    const ultimo = (l, t) => { let i = 0; while (i + 1 < l.length && l[i + 1].t <= t) i++; return i }

    // Quadradinho: pousa sempre na batida. Onde o roteiro não manda, ele dá um pulinho no lugar.
    const S = []
    F.saltos.forEach((s, i) => {
      S.push(s)
      const f = F.saltos[i + 1]
      if (f && !s.quieto) for (const [t, fo] of F.batidas) if (fo > 0.4 && t > s.t + 0.2 && t < f.t - 0.5) S.push({ ...s, t, alt: 34, d: 0.26 })
    })
    S.forEach((s, i) => { const gap = i ? s.t - S[i - 1].t : 1; s.d = Math.min(s.d || 0.42, gap * 0.88) })
    const ponto = (t) => {
      const i = ultimo(S, t), a = S[i], b = S[i + 1]
      let x = a.x, y = a.y, k = a.k, sx = 1, sy = 1
      const q = t - a.t
      if (q >= 0 && q < 0.2) { const f = (a.alt > 60 ? 1 : 0.45) * (1 - q / 0.2) * Math.cos(q * 26); sx = 1 + 0.32 * f; sy = 1 - 0.34 * f }
      if (b && t > b.t - b.d) {
        const p = (t - b.t + b.d) / b.d, topo = b.alt * Math.max(a.k, b.k)
        x = mix(a.x, b.x, p); k = mix(a.k, b.k, p)
        y = mix(a.y, b.y, p) - topo * 4 * p * (1 - p)
        const v = Math.abs(1 - 2 * p) * Math.min(1, b.alt / 120); sx = 1 - 0.14 * v; sy = 1 + 0.18 * v
      }
      return { x, y, k, sx, sy }
    }

    // Câmera: cada plano chega na batida; entre um e outro ela continua andando.
    const C = F.cams
    const deriva = (c, p) => ({ x: c.x + c.v[0] * p, y: c.y + c.v[1] * p, z: c.z * Math.exp(c.v[2] * p), r: c.r + c.v[3] * p })
    const camera = (t) => {
      let i = 0; while (i + 1 < C.length && C[i + 1].t - C[i + 1].d <= t) i++
      const c = C[i], prox = C[i + 1], ini = c.t, fim = prox ? prox.t - prox.d : F.dur
      if (t >= c.t || !i) return deriva(c, lim((t - ini) / Math.max(0.01, fim - ini)))
      const a = deriva(C[i - 1], 1), p = lim((t - c.t + c.d) / c.d), e = (c.solta ? mole : vai)(p)
      // com mergulho, a posição acompanha o zoom para o alvo não fugir do quadro
      const z = Math.exp(mix(Math.log(a.z), Math.log(c.z), e)), dz = Math.log(c.z / a.z)
      const w = Math.abs(dz) > 0.7 ? (1 / a.z - 1 / z) / (1 / a.z - 1 / c.z) : e
      return { x: mix(a.x, c.x, w), y: mix(a.y, c.y, w), z: z * (1 - c.arco * Math.sin(Math.PI * e)), r: mix(a.r, c.r, e) }
    }

    // Fundo de quadradinhos: dá profundidade quando a câmera anda.
    const N = F.dur * 30 + 2, U = new Float64Array(N), V = new Float64Array(N)
    for (let i = 1, a = camera(0); i < N; i++) { const b = camera(i / 30), z = Math.sqrt(a.z * b.z); U[i] = U[i - 1] + Math.max(-90, Math.min(90, (b.x - a.x) * z)); V[i] = V[i - 1] + Math.max(-90, Math.min(90, (b.y - a.y) * z)); a = b }
    const blocos = [...document.querySelectorAll('.bl')].map((e, i) => ({ e, x: (i * 797) % 2600, y: (i * 463) % 1700, f: (i * 0.618) % 1, p: 0.25 + 0.4 * ((i * 0.377) % 1) }))

    const quadro = (t) => {
      const c = camera(t), P = ponto(t)
      let bate = 0
      const [, FO, DE] = F.forca.reduce((a, f) => (f[0] <= t ? f : a))
      for (const [tb, f] of F.batidas) { if (tb > t) break; if (t - tb < 0.9) bate = Math.max(bate, f * Math.exp(-(t - tb) / DE)) }
      let ty = 0, tr = 0
      for (const [tt, f] of F.golpes) { const q = t - tt; if (q >= 0 && q < 0.45) { ty += f * Math.exp(-q / 0.1) * Math.cos(q * 55); tr += f * 0.02 * Math.exp(-q / 0.12) * Math.sin(q * 48) } }
      const z = c.z * (1 + 0.022 * FO * bate)
      // pequena respiração de mão, para nunca ficar parada
      const hx = 7 * Math.sin(t * 0.9), hy = 5 * Math.sin(t * 1.27 + 1), hr = 0.25 * Math.sin(t * 0.7 + 2)
      mundo.style.transform = `translate(${960 + hx}px,${540 + hy + ty}px) rotate(${c.r + hr + tr}deg) scale(${z}) translate(${-c.x}px,${-c.y}px)`
      px.style.transform = `translate(${P.x}px,${P.y}px) scale(${P.k})`
      ps.style.transform = `scale(${P.sx},${P.sy})`
      ps.style.background = F.pcor[ultimo(F.pcor, t)].c

      for (const [id, v] of Object.entries(F.ests)) {
        const e = $(id), on = v.janelas.some(([a, b]) => t >= a && t < b) && (t < F.tlogo || (z * v.e * 1920 > 60 && t < F.tchega + 0.25)) // no fim, o que já é um ponto não é desenhado
        const o = on ? 1 - lim((Math.log(z) - Math.log(v.zmax * 0.4)) / Math.log(2.5)) : 0
        e.style.visibility = o > 0 ? 'visible' : 'hidden'; e.style.opacity = o
      }
      const i = ultimo(F.ceus, t), s = F.ceus[i], q = lim((t - s.t) / s.d)
      ceuA.style.background = F.ceus[Math.max(0, i - 1)].c
      ceuB.style.background = s.c
      const cx = 960 + (s.x - c.x) * z, cy = 540 + (s.y - c.y) * z
      ceuB.style.clipPath = i && q < 1 ? `circle(${mole(q) * 2300}px at ${Math.max(-300, Math.min(2220, cx))}px ${Math.max(-300, Math.min(1380, cy))}px)` : 'none'
      brilho.style.opacity = 0.07 * Math.min(1.4, FO) * bate
      $('inverte').style.visibility = F.inv.some((v) => t >= v && t < v + 0.067) ? 'visible' : 'hidden'

      const fechou = t >= F.tchega + 0.25
      $('fundo-bl').style.visibility = ceuA.style.visibility = ceuB.style.visibility = fechou ? 'hidden' : 'visible'
      const n = Math.min(N - 1, Math.round(t * 30)), lz = Math.log2(c.z)
      if (!fechou) for (const b of blocos) {
        const f = mod(b.f + lz * 0.4, 1), k = 0.5 * Math.pow(5, f)
        const X = 960 + (mod(b.x - U[n] * b.p, 2600) - 1300) * k * 0.8, Y = 540 + (mod(b.y - V[n] * b.p, 1700) - 850) * k * 0.8
        b.e.style.transform = `translate(${X}px,${Y}px) scale(${k * (1 + 0.25 * bate)})`
        b.e.style.opacity = Math.sin(Math.PI * f) * (0.055 + 0.06 * bate)
      }

      // No fim o mundo inteiro cabe no quadradinho do meio do logo.
      const L = c.z / F.zfim, on = t >= F.tlogo
      furo.style.visibility = marca.style.visibility = on && L < 90 ? 'visible' : 'hidden'
      if (on) {
        const p = lim((t - F.tlogo) / (F.tchega - F.tlogo))
        tudo.style.transform = `translate(${F.olho[0] * mole(p)}px,${F.olho[1] * mole(p)}px)`
        furo.style.transform = marca.style.transform = `scale(${L})`
        furo.style.opacity = marca.style.opacity = lim((90 - L) / 30)
        furo.style.background = `rgba(224,41,79,${lim((t - F.tchega) / 0.25)})`
      } else tudo.style.transform = 'none'
    }
    const o = { t: 0 }
    tl.fromTo(o, { t: 0 }, { t: F.dur, duration: F.dur, ease: 'none', onUpdate: () => quadro(o.t) }, 0)
    quadro(0)
  },
}
