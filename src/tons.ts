/** A cor do Kai para cada pessoa: a mesma força do vinho em outros matizes. As contas de cor ficam em estilo.css; aqui vai o que o CSS não alcança. */
export const TONS = {
  vinho: { nome: 'Vinho', alto: '#a02f42', baixo: '#7f132c', claro: '#f5eeee', escuro: '#110708' },
  azul: { nome: 'Azul', alto: '#2b5ca4', baixo: '#144384', claro: '#edf0f6', escuro: '#060a12' },
  verde: { nome: 'Verde', alto: '#286c4c', baixo: '#0c5235', claro: '#ecf2ee', escuro: '#040c08' },
  amarelo: { nome: 'Amarelo', alto: '#8b6918', baixo: '#6e4f00', claro: '#f3f0ea', escuro: '#0e0903' },
  laranja: { nome: 'Laranja', alto: '#a84e1c', baixo: '#883600', claro: '#f5efec', escuro: '#100805' },
  roxo: { nome: 'Roxo', alto: '#6646a9', baixo: '#4d2d89', claro: '#f0eff5', escuro: '#0b0911' },
} as const
export type Tom = keyof typeof TONS
export const NOMES_DOS_TONS = Object.keys(TONS) as [Tom, ...Tom[]]

/** O ícone do app: a letra em branco sobre o tom. `escala` encolhe a letra para o recorte redondo do Android. */
export const icone = (tom: Tom, escala = 1) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 110"><linearGradient id="t" x2="0" y2="1"><stop stop-color="${TONS[tom].alto}"/><stop offset="1" stop-color="${TONS[tom].baixo}"/></linearGradient><path fill="url(#t)" d="M0 0h110v110H0z"/><g transform="translate(55 55) scale(${escala}) translate(-55 -55)"><path d="M20 27h63v56H27V50" fill="none" stroke="#fff" stroke-width="14"/><path fill="#fff" d="M43 43h24v24H43z"/></g></svg>`

export const ehTom = (nome: unknown): nome is Tom => typeof nome === 'string' && Object.hasOwn(TONS, nome)

/** O endereço do manifesto e o id são os mesmos em todas as cores: assim o app instalado troca de ícone em vez de virar outro. */
export const manifesto = (tom: Tom) => ({
  name: 'Kai', short_name: 'Kai', description: 'Seus estudos, suas leituras.', lang: 'pt-BR',
  id: '/', start_url: '/', scope: '/', display: 'standalone',
  background_color: TONS[tom].escuro, theme_color: TONS[tom].escuro,
  icons: [
    { src: `/tons/${tom}/icone-192.png`, sizes: '192x192', type: 'image/png' },
    { src: `/tons/${tom}/icone-512.png`, sizes: '512x512', type: 'image/png' },
    { src: `/tons/${tom}/icone-mascara-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
})
