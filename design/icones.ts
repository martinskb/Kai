// Gera os ícones do app: npx tsx design/icones.ts (precisa do rsvg-convert)
// Preto e branco de propósito: o ícone instalado não acompanha a cor escolhida no perfil, então combina com todas.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const icone = (escala = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><linearGradient id="t" x2="0" y2="1"><stop stop-color="#2b2b30"/><stop offset="1" stop-color="#0c0c0e"/></linearGradient><path fill="url(#t)" d="M0 0h110v110H0z"/><g transform="translate(55 55) scale(${escala}) translate(-55 -55)"><path d="M20 27h63v56H27V50" fill="none" stroke="#fff" stroke-width="14"/><path fill="#fff" d="M43 43h24v24H43z"/></g></svg>`
const png = (nome: string, lado: number, escala?: number) =>
  writeFileSync(`public/${nome}.png`, execFileSync('rsvg-convert', ['-w', `${lado}`, '-h', `${lado}`], { input: icone(escala) }))
png('kai-180', 180)
png('kai-192', 192)
png('kai-512', 512)
png('kai-mascara-512', 512, 0.75) // o Android recorta em círculo
writeFileSync('public/kai.svg', `${icone()}\n`)
