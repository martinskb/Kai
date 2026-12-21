import { spawn } from 'node:child_process'

// sem "tsx watch": ele mata a API à força ao receber um segundo sinal, com o banco ainda fechando
const filhos = [
  ['--env-file=.env', '--import', 'tsx', 'src/server/dev.ts'],
  ['node_modules/vite/bin/vite.js'],
].map((args) => spawn(process.execPath, args, { stdio: 'inherit' }))

// este processo só termina quando os dois filhos saírem; a API ignora sinal repetido
for (const sinal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sinal, () => filhos.forEach((f) => f.kill(sinal)))

for (const filho of filhos) {
  filho.on('exit', (codigo) => {
    process.exitCode ||= codigo ?? 0
    for (const outro of filhos) if (outro !== filho) outro.kill()
  })
}
