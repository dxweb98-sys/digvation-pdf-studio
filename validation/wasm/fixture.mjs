function check(condition, message) {
  if (!condition) throw new Error(message)
}

const sampleText = 'Digvation synthetic page'
const contents = `BT /F1 12 Tf 16 72 Td (${sampleText}) Tj ET\n`
const objects = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 144 144] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  `<< /Length ${contents.length} >>\nstream\n${contents}endstream`,
]

export function makeFixture() {
  let pdf = '%PDF-1.4\n'
  const offsets = []
  for (const [position, object] of objects.entries()) {
    offsets.push(pdf.length)
    pdf += `${position + 1} 0 obj\n${object}\nendobj\n`
  }
  const xref = pdf.length
  pdf += 'xref\n0 6\n0000000000 65535 f \n'
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  return new TextEncoder().encode(`${pdf}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
}

export function inspectPdf(pdfium, bytes) {
  const { wasmExports } = pdfium.pdfium
  const input = wasmExports.malloc(bytes.length)
  pdfium.pdfium.HEAPU8.set(bytes, input)
  const document = pdfium.FPDF_LoadMemDocument(input, bytes.length, 0)
  check(document, 'open the synthetic PDF')
  try {
    check(pdfium.FPDF_GetPageCount(document) === 1, 'correct page count')
    const page = pdfium.FPDF_LoadPage(document, 0)
    check(page, 'load the fixture page')
    try {
      check(pdfium.FPDF_GetPageWidth(page) === 144, 'correct page width')
      check(pdfium.FPDF_GetPageHeight(page) === 144, 'correct page height')
      const textPage = pdfium.FPDFText_LoadPage(page)
      check(textPage, 'open the text layer')
      const count = pdfium.FPDFText_CountChars(textPage)
      const output = wasmExports.malloc((count + 1) * 2)
      try {
        const length = pdfium.FPDFText_GetText(textPage, 0, count, output)
        const utf16 = pdfium.pdfium.HEAPU8.subarray(output, output + (length - 1) * 2)
        check(new TextDecoder('utf-16le').decode(utf16) === sampleText, 'correct extracted text')
      } finally {
        wasmExports.free(output)
        pdfium.FPDFText_ClosePage(textPage)
      }
      const bitmap = pdfium.FPDFBitmap_Create(144, 144, 1)
      check(bitmap, 'allocate a bounded fixture bitmap')
      try {
        pdfium.FPDFBitmap_FillRect(bitmap, 0, 0, 144, 144, 0xffffffff)
        pdfium.FPDF_RenderPageBitmap(bitmap, page, 0, 0, 144, 144, 0, 0)
        const address = pdfium.FPDFBitmap_GetBuffer(bitmap)
        const length = pdfium.FPDFBitmap_GetStride(bitmap) * 144
        const pixels = pdfium.pdfium.HEAPU8.subarray(address, address + length)
        check(pixels.some((channel, position) => position % 4 !== 3 && channel < 100), 'render visible ink')
        return pixels.slice()
      } finally {
        pdfium.FPDFBitmap_Destroy(bitmap)
      }
    } finally {
      pdfium.FPDF_ClosePage(page)
    }
  } finally {
    pdfium.FPDF_CloseDocument(document)
    wasmExports.free(input)
  }
}

