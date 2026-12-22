// roda antes da primeira pintura, para o Kai já abrir na cor da pessoa
const cor = /(?:^|; )tom=([\d.]+)_([\d.]+)_([\d.]+)/.exec(document.cookie)
if (cor) ['--l', '--c', '--h'].forEach((nome, i) => document.documentElement.style.setProperty(nome, cor[i + 1]))
