// roda antes da primeira pintura, para o Kai já abrir na cor da pessoa
document.documentElement.dataset.tom = /(?:^|; )tom=(\w+)/.exec(document.cookie)?.[1] ?? 'vinho'
