import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// `imagens.ts` só roda no navegador (canvas, pdf.js); a escolha do build é conferida no fonte.
const fonte = readFileSync(new URL('./imagens.ts', import.meta.url), 'utf8')

// O build moderno do pdf.js 6 usa Map.prototype.getOrInsertComputed, Math.sumPrecise e
// Uint8Array.fromBase64 sem polyfill — ausentes em muitos navegadores de celular de hoje.
// O legado traz os polyfills (revisão final da spec 2026-10-23).
test('pdf.js e o worker vêm do build legado', () => {
  assert.match(fonte, /import\('pdfjs-dist\/legacy\/build\/pdf\.mjs'\)/)
  assert.match(fonte, /import\('pdfjs-dist\/legacy\/build\/pdf\.worker\.min\.mjs\?url'\)/)
  assert.doesNotMatch(fonte, /import\('pdfjs-dist'\)/)
})

// No pdf.js 6, o documento não tem `destroy()` — só a tarefa de carregamento. Com
// `doc.destroy()` no finally, todo PDF virava "Não conseguimos abrir este arquivo"
// (achado ao exercitar o PDF no navegador, revisão final).
test('o PDF é liberado pela tarefa de carregamento', () => {
  assert.doesNotMatch(fonte, /doc\.destroy\(/)
  assert.match(fonte, /const tarefa = pdfjs\.getDocument\(/)
  assert.match(fonte, /await tarefa\.destroy\(\)/)
})
