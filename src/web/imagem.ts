/** Recorta o centro e reduz: a imagem ocupa poucos KB e perde dados embutidos, como o local em que foi tirada. */
export async function reduzir(arquivo: File, largura: number, altura: number): Promise<string> {
  const imagem = await createImageBitmap(arquivo).catch(() => { throw new Error('Não foi possível abrir essa imagem. Tente um arquivo JPG ou PNG.') })
  const escala = Math.max(largura / imagem.width, altura / imagem.height)
  const [l, a] = [imagem.width * escala, imagem.height * escala]
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  const pincel = tela.getContext('2d')!
  pincel.fillStyle = '#fff' // o JPEG não tem transparência
  pincel.fillRect(0, 0, largura, altura)
  pincel.drawImage(imagem, (largura - l) / 2, (altura - a) / 2, l, a)
  imagem.close()
  return tela.toDataURL('image/jpeg', 0.85)
}
