import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

import { makeFixture, inspectPdf } from './fixture.mjs'

async function wasmFile(path, kind) {
  const binary = await readFile(path)
  const imports = WebAssembly.Module.imports(await WebAssembly.compile(binary))
  const modules = [...new Set(imports.map(entry => entry.module))]
  console.log(`${kind}: ${binary.length} bytes, SHA-256 ${createHash('sha256').update(binary).digest('hex')}`)
  console.log(`${kind}: ${imports.length} host imports from ${modules.join(', ')}`)
  return binary
}

const lab = resolve(process.argv[2] ?? '')
const pdfiumRoot = join(lab, 'node_modules', '@embedpdf', 'pdfium', 'dist')
const qpdfRoot = join(lab, 'node_modules', '@neslinesli93', 'qpdf-wasm', 'dist')
globalThis.fetch = () => { throw new Error('fetch is disabled in this probe') }

const { init } = await import(pathToFileURL(join(pdfiumRoot, 'index.js')).href)
const pdfium = await init({ wasmBinary: await wasmFile(join(pdfiumRoot, 'pdfium.wasm'), 'PDFium') })
pdfium.PDFiumExt_Init()
const original = makeFixture()
const originalPixels = inspectPdf(pdfium, original)
console.log('PASS: PDFium rendered and extracted text in the permission-restricted host')

const { default: createQpdf } = await import(pathToFileURL(join(qpdfRoot, 'qpdf.js')).href)
const qpdf = await createQpdf({
  wasmBinary: await wasmFile(join(qpdfRoot, 'qpdf.wasm'), 'QPDF'),
  noInitialRun: true,
})
qpdf.FS.writeFile('/input.pdf', original)
try {
  assert.equal(qpdf.callMain(['/input.pdf', '--pages', '.', '1', '--', '/output.pdf']), 0)
  assert.deepEqual(inspectPdf(pdfium, qpdf.FS.readFile('/output.pdf')), originalPixels)
} finally {
  qpdf.FS.unlink('/input.pdf')
  if (qpdf.FS.analyzePath('/output.pdf').exists) qpdf.FS.unlink('/output.pdf')
}
console.log('PASS: rendered and extracted synthetic text before and after an in-memory QPDF rewrite')
