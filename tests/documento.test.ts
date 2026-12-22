import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { emPaginas, enderecoPublico, lerEndereco, textoDoHtml } from '../src/server/documento'

const site = (paginas: Record<string, () => Response>) => (async (url: string) => paginas[url]?.() ?? new Response('', { status: 404 })) as unknown as typeof fetch

test('só endereço público', () => {
  expect(enderecoPublico('https://www.gov.br/anpd/edital.pdf').hostname).toBe('www.gov.br')
  for (const ruim of ['http://gov.br', 'https://localhost/x', 'https://127.0.0.1/x', 'https://2130706433/', 'https://0x7f.1/', 'https://[::1]/', 'https://10.0.0.1/', 'https://a.internal/', 'https://gov.br:8443/', 'https://eu:s@gov.br/', 'file:///etc/passwd', 'nada']) {
    expect(() => enderecoPublico(ruim), ruim).toThrow('endereço público')
  }
})

test('página de site vira texto, com a letra certa', async () => {
  const html = '<html><head><title>x</title></head><body><script>var a = "<p>"</script><p>Art. 1&ordm; Prote&ccedil;&atilde;o\n de dados</p><p>&#167; 2&nbsp;Fim</p></body></html>'
  expect(textoDoHtml(html)).toBe('Art. 1º Proteção de dados\n§ 2 Fim')
  const latina = new Uint8Array([...'<meta charset=windows-1252><p>Informa'].map((l) => l.charCodeAt(0)).concat(0xe7, 0xe3, 0x6f))
  expect(await lerEndereco('https://a.gov.br/', site({ 'https://a.gov.br/': () => new Response(latina, { headers: { 'content-type': 'text/html' } }) }))).toEqual(['Informação'])
})

test('redirecionamento para dentro da rede é recusado', async () => {
  const ir = (para: string) => () => new Response(null, { status: 302, headers: { location: para } })
  await expect(lerEndereco('https://a.gov.br/', site({ 'https://a.gov.br/': ir('http://169.254.169.254/') }))).rejects.toThrow('endereço público')
  await expect(lerEndereco('https://a.gov.br/', site({ 'https://a.gov.br/': ir('https://a.gov.br/') }))).rejects.toThrow('redireciona demais')
  await expect(lerEndereco('https://a.gov.br/nao', site({}))).rejects.toThrow('erro 404')
  await expect(lerEndereco('https://a.gov.br/', site({ 'https://a.gov.br/': () => new Response('x', { headers: { 'content-type': 'image/png' } }) }))).rejects.toThrow('não é um PDF')
})

test('texto longo vira páginas sem perder nada', () => {
  const texto = Array.from({ length: 300 }, (_, i) => `linha ${i} ${'a'.repeat(40)}`).join('\n') + '\n' + 'b'.repeat(7000)
  const paginas = emPaginas(texto)
  expect(paginas.every((p) => p.length <= 3001)).toBe(true)
  expect(paginas.join('').replace(/\s/g, '')).toBe(texto.replace(/\s/g, ''))
})

test('PDF de verdade, página por página', async () => {
  const pdf = readFileSync(new URL('./assunto.pdf', import.meta.url))
  const paginas = await lerEndereco('https://a.gov.br/x', site({ 'https://a.gov.br/x': () => new Response(pdf, { headers: { 'content-type': 'application/octet-stream' } }) }))
  expect(paginas.length).toBeGreaterThan(0)
  expect(paginas[0].length).toBeGreaterThan(50)
})

test('página feita para travar é lida depressa', () => {
  for (const pedaco of ['<', '<!--', '<script ', '<p ', '&a', '\n ']) {
    const inicio = performance.now()
    textoDoHtml(pedaco.repeat(Math.ceil(1_000_000 / pedaco.length)))
    // normal é 0,1 s; travada, levaria minutos. A folga é para o computador ocupado
    expect(performance.now() - inicio, pedaco).toBeLessThan(5000)
  }
})
