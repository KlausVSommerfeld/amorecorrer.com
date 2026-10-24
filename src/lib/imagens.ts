/*
 * Preparo das fotos e do PDF antes da leitura (spec 2026-10-23, §4.1): cada
 * imagem sai endireitada, com no máximo 1600 px no lado maior, em JPEG de até
 * 1 MB, em base64 sem prefixo — o formato que a Edge `ler-notificacao` aceita.
 * Só roda no navegador (canvas, createImageBitmap, pdf.js).
 */
import { LADO_MAXIMO, MAX_PAGINAS, dimensoesReduzidas } from './anexos'

const MAX_BYTES_JPEG = 1_048_576
const QUALIDADES = [0.85, 0.7, 0.55]

export class ErroDeImagem extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ErroDeImagem'
  }
}

const ERRO_FOTO = 'Não conseguimos abrir esta imagem. Tire um print da tela ou outra foto.'

function paraBlob(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', qualidade))
}

async function base64(blob: Blob): Promise<string> {
  const url: string = await new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(leitor.result as string)
    leitor.onerror = () => reject(leitor.error)
    leitor.readAsDataURL(blob)
  })
  return url.slice(url.indexOf(',') + 1)
}

/** O canvas em JPEG que caiba em 1 MB, baixando a qualidade se preciso. */
async function canvasParaJpeg(canvas: HTMLCanvasElement): Promise<string> {
  for (const q of QUALIDADES) {
    const blob = await paraBlob(canvas, q)
    if (blob && blob.size <= MAX_BYTES_JPEG) return base64(blob)
  }
  throw new ErroDeImagem(ERRO_FOTO)
}

function canvasDe(largura: number, altura: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new ErroDeImagem(ERRO_FOTO)
  // JPEG não tem transparência: fundo branco, não preto.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, largura, altura)
  return [canvas, ctx]
}

export async function fotoParaJpeg(arquivo: File): Promise<string> {
  let bitmap: ImageBitmap
  try {
    // `from-image` aplica a orientação EXIF do celular.
    bitmap = await createImageBitmap(arquivo, { imageOrientation: 'from-image' })
  } catch {
    throw new ErroDeImagem(ERRO_FOTO)
  }
  try {
    const { largura, altura } = dimensoesReduzidas(bitmap.width, bitmap.height)
    const [canvas, ctx] = canvasDe(largura, altura)
    ctx.drawImage(bitmap, 0, 0, largura, altura)
    return await canvasParaJpeg(canvas)
  } finally {
    bitmap.close()
  }
}

/** As primeiras páginas do PDF, cada uma como uma foto. */
export async function pdfParaJpegs(arquivo: File): Promise<{ imagens: string[]; paginasIgnoradas: number }> {
  // Importado aqui para o pdf.js (e o worker) ficar fora do bundle principal. Build
  // legado: o moderno usa APIs sem polyfill que faltam em muitos celulares.
  const [pdfjs, { default: workerUrl }] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  // Quem libera o PDF é a tarefa de carregamento: o documento não tem `destroy()`.
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) })
  let doc: Awaited<typeof tarefa.promise>
  try {
    doc = await tarefa.promise
  } catch (e) {
    await tarefa.destroy()
    if ((e as { name?: string })?.name === 'PasswordException') {
      throw new ErroDeImagem('Este PDF tem senha. Envie o PDF sem senha ou fotos da notificação.')
    }
    throw new ErroDeImagem('Não conseguimos abrir este PDF. Envie fotos da notificação.')
  }
  try {
    const total = Math.min(doc.numPages, MAX_PAGINAS)
    const imagens: string[] = []
    for (let n = 1; n <= total; n++) {
      const pagina = await doc.getPage(n)
      const base = pagina.getViewport({ scale: 1 })
      const viewport = pagina.getViewport({ scale: LADO_MAXIMO / Math.max(base.width, base.height) })
      const [canvas, ctx] = canvasDe(Math.round(viewport.width), Math.round(viewport.height))
      await pagina.render({ canvas, canvasContext: ctx, viewport }).promise
      imagens.push(await canvasParaJpeg(canvas))
    }
    return { imagens, paginasIgnoradas: doc.numPages - total }
  } finally {
    await tarefa.destroy()
  }
}
