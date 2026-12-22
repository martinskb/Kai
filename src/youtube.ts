/** O código do vídeo num link do YouTube, seja do aplicativo, de um curto ou do navegador. Nulo quando não é um. */
export const videoDe = (link: string | null): string | null =>
  /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:\S*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/.exec(link ?? '')?.[1] ?? null
export const linkDoVideo = (video: string) => `https://www.youtube.com/watch?v=${video}`
