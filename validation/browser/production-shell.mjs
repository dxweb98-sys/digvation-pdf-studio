import assert from 'node:assert/strict'
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [playwright, chrome, output, baselineDirectory] = process.argv.slice(2)
assert(playwright && chrome && output, 'Pass the Playwright package directory, Chromium executable and output directory.')
const { chromium } = await import(pathToFileURL(join(resolve(playwright), 'index.mjs')).href)
const browser = await chromium.launch({ executablePath: chrome })
const nativeEndpoint = process.env.DIGVATION_NATIVE_CDP
const native = nativeEndpoint ? await chromium.connectOverCDP(nativeEndpoint) : null
const viewport = { width: 1440, height: 900 }
const source = {
  home: '06-pdf-to-word.html',
  tools: '07-ocr-pdf.html',
  studio: '09-activity.html',
  merge: '01-home.png',
  compress: '01-home.html',
  word: '03-studio-editor.html',
  ocr: '05-compress-pdf.html',
  results: '10-all-tools-dark.html',
  activity: '04-merge-pdf.html',
  dark: '02-all-tools.html',
}
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' }
await mkdir(output, { recursive: true })
const references = await browser.newContext({ offline: true, viewport, javaScriptEnabled: false })
const referencePage = await references.newPage()
await referencePage.route('**/*', route => route.abort())
const composition = await references.newPage()
await composition.route('**/*', route => route.abort())
const context = native ? null : await browser.newContext({ offline: true, viewport })
const origin = 'http://studio.localhost'
let page
let fixtureTitle
const unexpected = []
const errors = []

try {
  if (native) {
    page = native.contexts().flatMap(item => item.pages()).find(item => item.url().includes('tauri.localhost'))
    assert(page, 'The optimized WebView2 app page was unavailable over CDP.')
    console.log('Native initial client size:', await page.evaluate(() => ({ width: innerWidth, height: innerHeight })))
    await page.setViewportSize(viewport)
  } else {
    const paths = new Map([['/', 'app/dist/index.html']])
    for (const filename of await readdir('app/dist/assets')) paths.set('/assets/' + filename, 'app/dist/assets/' + filename)
    await context.route('**/*', async route => {
      const url = new URL(route.request().url())
      const file = url.origin === origin && paths.get(url.pathname)
      if (!file) { unexpected.push(url.href); await route.abort(); return }
      await route.fulfill({
        contentType: mime[extname(file)],
        headers: { 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'none'; object-src 'none'" },
        body: await readFile(file),
      })
    })
    page = await context.newPage()
  }
  page.setDefaultTimeout(8500)
  page.on('pageerror', error => errors.push(error.message))
  if (!native) await page.goto(origin)
  else {
    const bundle = await readFile('app/dist/index.html', 'utf8')
    const expected = [...bundle.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(match => match[1]).sort()
    assert.equal(expected.length, 2)
    const logo = (await readdir('app/dist/assets')).find(name => name.startsWith('digvation-logo-'))
    assert(logo, 'The bundle must include the supplied wordmark.')
    expected.push('/assets/' + logo)
    const fetched = new Map()
    page.on('response', response => {
      const asset = new URL(response.url()).pathname
      if (expected.includes(asset)) fetched.set(asset, response)
    })
    await page.reload({ waitUntil: 'load' })
    for (const asset of expected) {
      assert(fetched.has(asset), 'Native bundle did not load ' + asset)
      assert.deepEqual(await fetched.get(asset).body(), await readFile('app/dist' + asset))
    }
    console.log('Native script, stylesheet and logo match app/dist byte for byte.')
  }
  const nav = page.getByRole('navigation', { name: 'Workspace' })
  const go = label => nav.getByRole('button', { name: label, exact: true }).click()
  const heading = name => page.getByRole('heading', { name, exact: typeof name === 'string' })
  const btn = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const openTool = title => btn(new RegExp('^' + title + ' ')).first().click()
  const data = buffer => 'data:image/png;base64,' + buffer.toString('base64')

  async function checkPrimaryContrast(control) {
    const ratio = await control.evaluate(element => {
      function luminance(color) {
        const [r, g, b] = color.match(/\d+/g).slice(0, 3).map(value => {
          const channel = Number(value) / 255
          return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4
        })
        return .2126 * r + .7152 * g + .0722 * b
      }
      const styles = getComputedStyle(element)
      const levels = [luminance(styles.color), luminance(styles.backgroundColor)].sort((a, b) => b - a)
      return (levels[0] + .05) / (levels[1] + .05)
    })
    assert(ratio >= 4.5, `Primary control text contrast is ${ratio.toFixed(2)}:1.`)
  }

  async function actualScreenshot(key) {
    await page.mouse.move(0, 0)
    const actual = await page.screenshot({
      path: join(output, key + '-actual.png'),
      scale: 'css',
      mask: native ? [page.locator('.recent'), page.locator('.draft-tab:not(.current)')] : [],
      maskColor: '#9aa9bb',
    })
    if (!native && baselineDirectory) {
      const baseline = await readFile(join(baselineDirectory, key + '-actual.png'))
      const changed = await composition.evaluate(async ([before, after]) => {
        async function pixels(url) {
          const bitmap = new Image()
          bitmap.src = url
          await bitmap.decode()
          const canvas = document.createElement('canvas')
          canvas.width = bitmap.naturalWidth
          canvas.height = bitmap.naturalHeight
          const ctx = canvas.getContext('2d')
          ctx.drawImage(bitmap, 0, 0)
          return ctx.getImageData(0, 0, canvas.width, canvas.height).data
        }
        const [a, b] = await Promise.all([pixels(before), pixels(after)])
        if (a.length !== b.length) return 1
        let changed = 0
        for (let index = 0; index < a.length; index += 4) {
          if (Math.max(Math.abs(a[index] - b[index]), Math.abs(a[index + 1] - b[index + 1]),
            Math.abs(a[index + 2] - b[index + 2])) > 16) changed++
        }
        return changed / (a.length / 4)
      }, [data(baseline), data(actual)])
      assert(changed <= .005, `${key}: ${(changed * 100).toFixed(2)}% of pixels changed against the reviewed baseline`)
    }
    return actual
  }

  async function capture(key, title) {
    if (title) await heading(title).waitFor()
    else await page.getByRole('textbox', { name: 'Document text' }).waitFor()
    await page.evaluate(() => document.fonts.ready)
    assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, document.documentElement.scrollWidth]),
      [viewport.width, viewport.height, viewport.width])
    const referenceFile = await readFile(join('source/design', source[key]), 'utf8')
    assert(referenceFile.startsWith('<!doctype html>'))
    await referencePage.setContent(referenceFile)
    await referencePage.evaluate(() => document.fonts.ready)
    const referenceShot = await referencePage.screenshot({ path: join(output, key + '-reference.png'), scale: 'css' })
    const actualShot = await actualScreenshot(key)
    await composition.setContent(`<style>body{margin:0;background:#f3f5fa;font:16px Segoe UI,sans-serif;color:#111a34}
      section{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:8px}figure{margin:0}figcaption{padding:6px}
      img{display:block;width:100%;border:1px solid #dce3ef}</style>
      <section><figure><figcaption>Supplied reference</figcaption><img src="${data(referenceShot)}"></figure>
      <figure><figcaption>${native ? 'Optimized Windows WebView2' : 'Production frontend bundle'}</figcaption><img src="${data(actualShot)}"></figure></section>`)
    await composition.locator('section').screenshot({ path: join(output, key + '-comparison.png'), scale: 'css' })
    console.log(`Captured ${key} at 1440 × 900 in ${native ? 'native WebView2' : 'Chromium'}`)
  }

  await heading(/Everything PDF/).waitFor()
  if (await btn('Light mode').count()) await btn('Light mode').click()
  assert(await btn('Open PDF').isDisabled())
  await checkPrimaryContrast(btn('Create PDF'))
  await capture('home', /Everything PDF/)
  await go('Home')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Control+k')
  const globalSearch = page.getByRole('searchbox', { name: 'Search tools and drafts' })
  const searchFocus = await globalSearch.evaluate(input => ({
    focused: input === document.activeElement,
    visible: input.matches(':focus-visible'),
    outline: parseFloat(getComputedStyle(input).outlineWidth),
    style: getComputedStyle(input).outlineStyle,
  }))
  assert(searchFocus.focused && searchFocus.visible && searchFocus.style === 'solid', JSON.stringify(searchFocus))
  assert(native ? searchFocus.outline >= 1.5 : searchFocus.outline === 2, JSON.stringify(searchFocus))
  if (native) console.log('Native keyboard focus outline:', searchFocus.outline + ' CSS px')
  await globalSearch.fill('certificate')
  await page.getByRole('button', { name: /^Certificate-based signing / }).waitFor()
  await globalSearch.fill('')
  await go('All Tools')
  await capture('tools', 'All Tools')
  await openTool('Merge PDF')
  assert(await btn('Choose files').isDisabled())
  await capture('merge', 'Merge PDF')
  await go('All Tools')
  await openTool('Compress PDF')
  assert(await btn('Compress PDF').isDisabled())
  await capture('compress', 'Compress PDF')
  await go('All Tools')
  await openTool('PDF to Word')
  assert(await btn('Convert to Word').isDisabled())
  await capture('word', 'PDF to Word')
  await go('Home')
  await openTool('OCR PDF')
  assert(await btn('Run OCR').isDisabled())
  await capture('ocr', 'OCR PDF')
  await go('Activity')
  await capture('activity', 'Activity')
  await btn('View results').click()
  await capture('results', 'No results yet')
  await go('All Tools')
  await btn('Dark mode').click()
  await checkPrimaryContrast(nav.locator('[aria-current="page"]'))
  await capture('dark', 'All Tools')
  for (const [label, screenshot] of [['Merge PDF', 'merge-dark'], ['Compress PDF', 'compress-dark'],
    ['PDF to Word', 'word-dark']]) {
    await openTool(label)
    await heading(label).waitFor()
    await actualScreenshot(screenshot)
    await go('All Tools')
  }
  await go('Home')
  await checkPrimaryContrast(btn('Create PDF'))
  await actualScreenshot('home-dark')
  await openTool('OCR PDF')
  await heading('OCR PDF').waitFor()
  await actualScreenshot('ocr-dark')
  await go('Activity')
  await actualScreenshot('activity-dark')
  await btn('View results').click()
  await heading('No results yet').waitFor()
  await actualScreenshot('results-dark')
  await btn('Light mode').click()
  await go('Home')
  await btn('Create PDF').click()
  fixtureTitle = 'Atlas field notes · visual check ' + Date.now().toString(36)
  const title = page.getByRole('textbox', { name: 'Title', exact: true })
  const editor = page.getByRole('textbox', { name: 'Document text' })
  await title.fill(fixtureTitle)
  await editor.fill('Atlas field notes')
  await editor.press('Enter')
  await page.keyboard.insertText('Survey of north access and courtyard')
  await editor.press('Enter')
  await page.keyboard.insertText('This document records key findings from the site survey, including access, conditions and recommended actions.')
  await page.keyboard.press('Control+f')
  const query = page.getByRole('searchbox', { name: 'Find text' })
  await query.fill('Atlas field notes')
  await query.press('Enter')
  await btn('Close find').click()
  await btn('Bold').click()
  await page.getByLabel('Font size', { exact: true }).selectOption('28')
  assert.equal(await editor.locator('strong').textContent(), 'Atlas field notes')

  // Studio is a workspace with an editable title rather than a fixed page heading.
  const studioFixture = await heading('Atlas field notes').count()
  assert.equal(studioFixture, 0)
  await capture('studio', null)
  await btn('Dark mode').click()
  await actualScreenshot('studio-dark')
  await btn('Light mode').click()
  await btn('Close ' + fixtureTitle).click()
  await btn('Discard draft').click()
  await go('Home')
  assert.equal(await btn(new RegExp('^' + fixtureTitle)).count(), 0)
  fixtureTitle = undefined
  await page.setViewportSize({ width: 512, height: 420 })
  await actualScreenshot('home-minimum')
  await go('All Tools')
  assert(await page.locator('.studio').evaluate(app => app.scrollWidth === app.clientWidth))
  await actualScreenshot('tools-minimum')
  assert.deepEqual(errors, [])
  assert.deepEqual(unexpected, [])
} finally {
  if (native && fixtureTitle && page && !page.isClosed()) {
    const close = page.getByRole('button', { name: 'Close ' + fixtureTitle, exact: true })
    if (await close.count()) {
      await close.click()
      await page.getByRole('button', { name: 'Discard draft', exact: true }).click()
    }
  }
  await context?.close()
  await references.close()
  await browser.close()
  await native?.close()
}
