import assert from 'node:assert/strict'
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [playwrightPackage, chromiumPath, wasmLab] = process.argv.slice(2)
if (!playwrightPackage || !chromiumPath || !wasmLab) {
  throw new Error('Usage: node verify.mjs <playwright-package-dir> <chromium-executable> <wasm-lab-dir>')
}
const { chromium } = await import(pathToFileURL(join(resolve(playwrightPackage), 'index.mjs')).href)
const browser = await chromium.launch({ executablePath: resolve(chromiumPath) })
const origin = 'http://studio.localhost'
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png' }

async function attach(context, files, csp) {
  const unexpected = []
  await context.route('**/*', async route => {
    const url = new URL(route.request().url())
    const asset = url.origin === origin ? files.get(url.pathname) : undefined
    if (!asset) {
      unexpected.push(url.href)
      await route.abort()
      return
    }
    const { path, body } = asset
    await route.fulfill({
      contentType: path ? types[extname(path)] : 'text/html',
      headers: { 'content-security-policy': csp },
      body: path ? await readFile(path) : body,
    })
  })
  return unexpected
}

async function verifyStudio() {
  const files = new Map([['/', { path: 'app/dist/index.html' }]])
  for (const name of await readdir('app/dist/assets')) files.set(`/assets/${name}`, { path: `app/dist/assets/${name}` })
  const context = await browser.newContext({ offline: true, viewport: { width: 1440, height: 900 } })
  try {
    const unexpected = await attach(context, files, "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'")
    const page = await context.newPage()
    page.setDefaultTimeout(5500)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.goto(origin)
    await page.getByRole('heading', { name: 'Start with a document' }).waitFor()
    assert(await page.getByRole('img', { name: 'Digvation' }).evaluate(logo => logo.complete && logo.naturalWidth > 0))
    assert(await page.getByRole('button', { name: 'Open PDF' }).isDisabled())
    const title = page.getByRole('textbox', { name: 'Title', exact: true })
    const text = page.getByRole('textbox', { name: 'Document text' })
    const textValue = () => text.evaluate(field => field.textContent)
    const selectInEditor = () => page.evaluate(() => window.getSelection()?.toString())
    const query = page.getByRole('searchbox', { name: 'Find text' })
    async function find(value) {
      await page.keyboard.press('Control+f')
      await query.fill(value)
      await query.press('Enter')
    }
    await page.getByRole('button', { name: 'Create PDF', exact: true }).click()
    assert(await title.evaluate(input => input === document.activeElement))
    await title.fill('First')
    await text.fill('First draft contents')
    await text.press('Control+z')
    assert.equal(await textValue(), '')
    await text.press('Control+y')
    assert.equal(await textValue(), 'First draft contents')
    await find('First')
    assert.equal(await selectInEditor(), 'First')
    await page.keyboard.insertText('New')
    assert.equal(await textValue(), 'New draft contents')
    await text.press('Control+z')
    assert.equal(await textValue(), 'First draft contents')
    assert.equal(await selectInEditor(), 'First')
    await text.press('Control+y')
    assert.equal(await textValue(), 'New draft contents')
    assert.equal(await page.evaluate(() => window.getSelection()?.focusOffset), 3)
    await text.press('Control+z')
    await find('First')
    assert.equal(await selectInEditor(), 'First')
    await page.getByRole('button', { name: 'Bold', exact: true }).click()
    assert.match(await text.innerHTML(), /<strong>First<\/strong>/)
    for (const [label, tag] of [['Italic', 'em'], ['Underline', 'u'], ['Strikethrough', 's']]) {
      await page.getByRole('button', { name: label, exact: true }).click()
      assert.equal(await text.locator(tag).textContent(), 'First')
    }
    await page.getByLabel('Font size', { exact: true }).selectOption('28')
    assert.equal(await text.locator('[data-size="28"]').textContent(), 'First')
    await page.getByLabel('Font', { exact: true }).selectOption('Georgia')
    await page.getByLabel('Text color', { exact: true }).selectOption('Blue')
    await page.getByLabel('Background color', { exact: true }).selectOption('Mint')
    await page.getByLabel('Letter spacing', { exact: true }).selectOption('0.25')
    assert.equal(await text.locator('[data-font="Georgia"]').textContent(), 'First')
    assert.equal(await text.locator('[data-color="Blue"]').textContent(), 'First')
    assert.equal(await text.locator('[data-background="Mint"]').textContent(), 'First')
    assert.equal(await text.locator('[data-tracking="0.25"]').textContent(), 'First')
    await page.getByLabel('Web link', { exact: true }).fill('http://example.com/read')
    await page.getByRole('button', { name: 'Add link', exact: true }).click()
    assert.match(await page.getByRole('alert').textContent(), /HTTPS/)
    await page.getByLabel('Web link', { exact: true }).fill('https://example.com/read')
    await page.getByRole('button', { name: 'Add link', exact: true }).click()
    assert.equal(await text.locator('[data-web-link="https://example.com/read"]').textContent(), 'First')
    assert.equal(await text.getByRole('link').count(), 0)
    await page.getByRole('button', { name: 'Copy format' }).click()
    await find('contents')
    await page.getByRole('button', { name: 'Apply format' }).click()
    assert.equal(await text.locator('[data-size="28"]').last().textContent(), 'contents')
    assert.equal(await text.locator('[data-web-link]').count(), 1)
    await find('First')
    await page.getByRole('button', { name: 'Remove link', exact: true }).click()
    assert.equal(await text.locator('[data-web-link]').count(), 0)
    await page.getByRole('button', { name: 'Align center' }).click()
    assert.equal(await text.locator('p').getAttribute('data-align'), 'center')
    await page.getByLabel('Line spacing', { exact: true }).selectOption('2')
    await page.getByLabel('After paragraph', { exact: true }).selectOption('12')
    assert.equal(await text.locator('p').getAttribute('data-line'), '2')
    assert.equal(await text.locator('p').getAttribute('data-after'), '12')
    await find('DRAFT')
    assert.equal(await selectInEditor(), 'draft')
    await page.getByRole('button', { name: 'Close find' }).click()
    await page.getByRole('button', { name: 'New draft' }).click()
    await title.fill('Second')
    await text.fill(('Second draft line\n').repeat(80))
    await text.press('Control+End')
    const scroll = await page.locator('.author-canvas').evaluate(field => field.scrollTop)
    assert(scroll > 0)
    await page.getByRole('button', { name: 'First', exact: true }).click()
    assert.equal(await textValue(), 'First draft contents')
    await text.focus()
    assert.equal(await selectInEditor(), 'draft')
    await page.getByRole('button', { name: 'Second', exact: true }).click()
    assert.equal(await page.locator('.author-canvas').evaluate(field => field.scrollTop), scroll)
    await text.fill('Second draft contents')
    await page.getByRole('button', { name: 'First', exact: true }).click()
    const close = page.getByRole('button', { name: 'Close First', exact: true })
    await close.click()
    assert(await page.getByRole('button', { name: 'Keep draft' }).evaluate(button => button === document.activeElement))
    await page.keyboard.press('Escape')
    assert(await close.evaluate(button => button === document.activeElement))
    await close.click()
    await page.getByRole('button', { name: 'Discard draft' }).click()
    assert.equal(await textValue(), 'Second draft contents')
    await page.getByRole('button', { name: 'Dark mode' }).click()
    assert.equal(await page.locator('.studio').getAttribute('data-ds-mode'), 'dark')
    await page.reload()
    assert.equal(await page.locator('.studio').getAttribute('data-ds-mode'), 'dark')
    await page.setViewportSize({ width: 512, height: 420 })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 512)
    const evidence = process.env.DIGVATION_STUDIO_SCREENSHOTS
    if (evidence) {
      await mkdir(evidence, { recursive: true })
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.getByRole('button', { name: 'Create PDF', exact: true }).click()
      await title.fill('Atlas field notes')
      await text.focus()
      await page.keyboard.insertText('Atlas field notes')
      await text.press('Enter')
      await page.keyboard.insertText('Survey of north access and courtyard')
      await text.press('Enter')
      await page.keyboard.insertText('This document records key findings from the site survey, including access, conditions, and recommended actions.')
      await find('Atlas field notes')
      await page.getByRole('button', { name: 'Close find' }).click()
      await page.getByRole('button', { name: 'Bold', exact: true }).click()
      await page.getByLabel('Font size', { exact: true }).selectOption('28')
      await page.screenshot({ path: join(evidence, 'studio-authoring-dark.png'), scale: 'css' })
      await page.getByRole('button', { name: 'Light mode' }).click()
      await page.screenshot({ path: join(evidence, 'studio-authoring-light.png'), scale: 'css' })
    }
    assert.deepEqual(errors, [])
    assert.deepEqual(unexpected, [])
    console.log('PASS: offline Studio rich text, formatting, history, find, tabs, viewport and themes')
  } finally {
    await context.close()
  }
}

async function verifyWasm() {
  const pdfium = join(resolve(wasmLab), 'node_modules', '@embedpdf', 'pdfium', 'dist')
  const qpdf = join(resolve(wasmLab), 'node_modules', '@neslinesli93', 'qpdf-wasm', 'dist')
  const files = new Map([
    ['/', { body: '<!doctype html><meta charset="utf-8"><title>PDF feasibility test</title><script src="/qpdf.js"></script>' }],
    ['/fixture.mjs', { path: 'validation/wasm/fixture.mjs' }],
    ['/pdfium.mjs', { path: join(pdfium, 'index.browser.js') }],
    ['/pdfium.wasm', { path: join(pdfium, 'pdfium.wasm') }],
    ['/qpdf.js', { path: join(qpdf, 'qpdf.js') }],
    ['/qpdf.wasm', { path: join(qpdf, 'qpdf.wasm') }],
  ])
  const context = await browser.newContext({ offline: true })
  try {
    const unexpected = await attach(context, files, "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; object-src 'none'; base-uri 'none'")
    const page = await context.newPage()
    await page.goto(origin)
    const identical = await page.evaluate(async () => {
      const { init } = await import('/pdfium.mjs')
      const { makeFixture, inspectPdf } = await import('/fixture.mjs')
      const pdfium = await init({ wasmBinary: await (await fetch('/pdfium.wasm')).arrayBuffer() })
      pdfium.PDFiumExt_Init()
      const qpdf = await globalThis.Module({
        wasmBinary: new Uint8Array(await (await fetch('/qpdf.wasm')).arrayBuffer()),
        noInitialRun: true,
      })
      const input = makeFixture()
      const before = inspectPdf(pdfium, input)
      qpdf.FS.writeFile('/input.pdf', input)
      const result = qpdf.callMain(['/input.pdf', '--pages', '.', '1', '--', '/output.pdf'])
      if (result !== undefined && result !== 0) throw new Error(`QPDF rewrite exited ${result}`)
      const after = inspectPdf(pdfium, qpdf.FS.readFile('/output.pdf'))
      return before.length === after.length && before.every((channel, position) => channel === after[position])
    })
    assert(identical, 'the in-memory rewrite preserves the fixture bitmap')
    assert.deepEqual(unexpected, [])
    console.log('PASS: offline PDFium text and rendering before and after QPDF in-memory page rewrite')
  } finally {
    await context.close()
  }
}

try {
  await verifyStudio()
  await verifyWasm()
} finally {
  await browser.close()
}
