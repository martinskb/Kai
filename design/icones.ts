// Gera os ícones de cada cor: npx tsx design/icones.ts (precisa do rsvg-convert)
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { icone, NOMES_DOS_TONS } from '../src/tons'

for (const tom of NOMES_DOS_TONS) {
  const base = `public/tons/${tom}`
  mkdirSync(base, { recursive: true })
  const png = (nome: string, lado: number, escala = 1) =>
    writeFileSync(`${base}/${nome}.png`, execFileSync('rsvg-convert', ['-w', `${lado}`, '-h', `${lado}`], { input: icone(tom, escala) }))
  png('icone-180', 180)
  png('icone-192', 192)
  png('icone-512', 512)
  png('icone-mascara-512', 512, 0.75)
  writeFileSync(`${base}/icone.svg`, `${icone(tom)}\n`)
}
