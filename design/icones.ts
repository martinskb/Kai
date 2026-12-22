// Gera os ícones do app: npx tsx design/icones.ts (precisa do rsvg-convert)
// Só as letras, em branco, de propósito: o ícone instalado não acompanha a cor escolhida no perfil, então combina com todas.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

// o mesmo preto da tela de abertura do aparelho (kai.webmanifest): nela só aparecem as letras
const icone = (escala = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><path fill="#0c0c0e" d="M0 0h110v110H0z"/><g transform="translate(55 55) scale(${.45 * escala}) translate(-92 -65)"><path fill="#fff" d="M0 10h16v110H0z M16 78 42 50h22L16 101z M24 86 38 72 69 120H47z M168 50h16v70h-16z M168 20h16v16h-16z M105 73h24v24h-24z"/><path d="M82 57h63v56H89V80" fill="none" stroke="#fff" stroke-width="14"/></g></svg>`
const png = (nome: string, lado: number, escala?: number) =>
  writeFileSync(`public/${nome}.png`, execFileSync('rsvg-convert', ['-w', `${lado}`, '-h', `${lado}`], { input: icone(escala) }))
png('kai-180', 180)
png('kai-192', 192)
png('kai-512', 512)
png('kai-mascara-512', 512, 0.75) // o Android recorta em círculo
writeFileSync('public/kai.svg', `${icone()}\n`)
