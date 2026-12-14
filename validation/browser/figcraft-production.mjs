import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [playwright, chrome, output, approved = 'validation/browser/evidence/figcraft/approved'] = process.argv.slice(2)
assert(playwright && chrome && output, 'Pass Playwright, Chromium, evidence directory, and optionally the FigCraft exports.')
const { chromium } = await import(pathToFileURL(join(resolve(playwright), 'index.mjs')).href)
const reporter = await chromium.launch({ executablePath: chrome })
const reportContext = await reporter.newContext({ offline: true, viewport: { width: 1440, height: 900 } })
const compositor = await reportContext.newPage()
const endpoint = process.env.DIGVATION_NATIVE_CDP
const native = endpoint ? await chromium.connectOverCDP(endpoint) : null
const context = native ? null : await reporter.newContext({ offline: true, viewport: { width: 1440, height: 900 } })
const origin = 'http://studio.localhost'
const errors = [], unexpected = [], checks = [], screenshots = [], fixtureTitles = []
const compiledAssets = new Map([['/', 'app/dist/index.html']])
const assetDir = 'app/dist/assets'
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png' }
for (const entry of await readdir(assetDir)) compiledAssets.set('/assets/' + entry, join(assetDir, entry))
await mkdir(output, { recursive: true })

let page, originalTheme, originalTitle, fixtureToken
const button = (name, locator = page) => locator.getByRole('button', { name, exact: true })
const title = () => page.getByRole('textbox', { name: 'Title', exact: true })
const editor = () => page.getByRole('textbox', { name: 'Document text', exact: true })
const nav = () => page.getByRole('navigation', { name: 'Workspace', exact: true })
const go = name => button(name, nav()).click()
const passes = name => checks.push(name)

async function theme(value) {
  if (await page.locator('.studio').getAttribute('data-ds-mode') !== value) {
    await button(value === 'dark' ? 'Dark mode' : 'Light mode').click()
  }
}

async function viewport(width, height) {
  await page.setViewportSize({ width, height })
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => document.querySelector('.studio').scrollWidth), width)
}

async function activeDraftFits() {
  await page.waitForFunction(() => {
    const strip = document.querySelector('.studio-document-tabs')?.getBoundingClientRect()
    const tab = document.querySelector('.draft-tab.current')?.getBoundingClientRect()
    return strip && tab && tab.left >= strip.left - 1 && tab.right <= strip.right + 1
  })
}

const encode = bytes => 'data:image/png;base64,' + bytes.toString('base64')

async function capture(name) {
  await page.evaluate(async () => { await Promise.all([...document.images].map(image => image.decode())) })
  const expected = await readFile(join(approved, name + '.png'))
  const existingTabs = page.locator('.draft-tab').filter({
    hasNot: page.getByRole('button', { name: new RegExp('^Close .* \\[' + fixtureToken + '\\]$') }),
  })
  const maskedTabs = native ? await existingTabs.count() : 0
  const actual = await page.screenshot({ path: join(output, name + '.png'), scale: 'css', animations: 'disabled', caret: 'hide',
    mask: maskedTabs ? [existingTabs] : [], maskColor: await page.locator('.studio-document-strip').count()
      ? await page.locator('.studio-document-strip').evaluate(node => getComputedStyle(node).backgroundColor) : '#f4f7fb',
  })
  const stats = await compositor.evaluate(async ([design, production]) => {
    const load = async src => {
      const image = new Image(); image.src = src; await image.decode(); return image
    }
    const [a, b] = await Promise.all([load(design), load(production)])
    if (a.width !== b.width || a.height !== b.height) throw new Error('FigCraft and production dimensions differ.')
    const canvas = document.createElement('canvas')
    canvas.width = a.width; canvas.height = a.height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(a, 0, 0); const src = ctx.getImageData(0, 0, a.width, a.height).data
    ctx.drawImage(b, 0, 0); const dst = ctx.getImageData(0, 0, a.width, a.height).data
    let differing = 0, chromeDiff = 0, chromePixels = 0
    const chromeHeight = a.height <= 420 ? 164 : 178
    const footerHeight = a.height <= 420 ? 36 : 44
    for (let offset = 0; offset < src.length; offset += 4) {
      const y = Math.floor(offset / 4 / a.width)
      const inChrome = y < chromeHeight || y >= a.height - footerHeight
      const delta = Math.max(...[0, 1, 2].map(channel => Math.abs(src[offset + channel] - dst[offset + channel])))
      if (inChrome) chromePixels++
      if (delta > 16) { differing++; if (inChrome) chromeDiff++ }
    }
    const comparison = document.createElement('canvas')
    comparison.width = a.width * 2 + 12; comparison.height = a.height + 28
    const painter = comparison.getContext('2d')
    painter.fillStyle = '#f4f7fb'; painter.fillRect(0, 0, comparison.width, comparison.height)
    painter.font = '600 14px Segoe UI'; painter.fillStyle = '#131f33'
    painter.fillText('Approved FigCraft', 10, 19); painter.fillText('Production', a.width + 22, 19)
    painter.drawImage(a, 0, 28); painter.drawImage(b, a.width + 12, 28)
    return { width: a.width, height: a.height, changed: differing / (a.width * a.height), chromeChanged: chromeDiff / chromePixels, comparison: comparison.toDataURL() }
  }, [encode(expected), encode(actual)])
  await writeFile(join(output, name + '-comparison.png'), Buffer.from(stats.comparison.split(',')[1], 'base64'))
  delete stats.comparison
  screenshots.push({ name, ...stats, maskedTabs })
}

async function saveSettled() {
  if (native) await page.locator('.studio-saved').getByText('Saved locally', { exact: true }).waitFor({ state: 'attached' })
}

async function discard(name) {
  const close = button('Close ' + name)
  if (await close.count()) {
    await close.click()
    await button('Discard draft').click()
    await close.waitFor({ state: 'detached' })
  }
}

try {
  if (native) {
    page = native.contexts().flatMap(item => item.pages()).find(item => item.url().includes('tauri.localhost'))
    assert(page, 'The optimized WebView2 page was unavailable over CDP.')
    const responses = new Map()
    page.on('response', response => {
      if (compiledAssets.has(new URL(response.url()).pathname)) responses.set(new URL(response.url()).pathname, response)
    })
    await page.reload({ waitUntil: 'networkidle' })
    for (const [asset, response] of responses) {
      if (asset !== '/') assert.deepEqual(await response.body(), await readFile(compiledAssets.get(asset)))
    }
    const checked = [...responses.keys()]
    assert(checked.some(name => name.endsWith('.js')) && checked.some(name => name.endsWith('.css')) && checked.some(name => name.includes('lockup-')))
    passes('Native WebView2 JS, CSS and captured assets match app/dist byte for byte')
  } else {
    await context.route('**/*', async route => {
      const url = new URL(route.request().url())
      const file = url.origin === origin && compiledAssets.get(url.pathname)
      if (!file) { unexpected.push(url.href); await route.abort(); return }
      await route.fulfill({ contentType: mime[extname(file)], body: await readFile(file), headers: {
        'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'none'; object-src 'none'",
      } })
    })
    page = await context.newPage()
    await page.goto(origin)
  }
  page.setDefaultTimeout(9000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && !['studio.localhost', 'tauri.localhost', 'ipc.localhost'].includes(url.hostname)) unexpected.push(url.href)
  })
  await page.getByRole('heading', { name: 'Start with a document' }).waitFor()
  originalTheme = await page.locator('.studio').getAttribute('data-ds-mode')
  await theme('light')
  await viewport(1440, 900)
  assert(await button('Open PDF').isDisabled())
  await page.keyboard.press('Control+o')
  assert(await page.getByRole('dialog', { name: 'PDF import is unavailable' }).isVisible())
  await page.keyboard.press('Control+o')
  assert.equal(await page.getByRole('dialog', { name: 'PDF import is unavailable' }).count(), 1)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.home-tool-card').count(), 12)
  await button('Convert').click()
  assert.equal(await page.locator('.home-tool-card').count(), 4)
  await button('All tools').click()
  await page.getByRole('searchbox', { name: 'Search tools' }).fill('word')
  assert.equal(await page.locator('.home-tool-card').count(), 2)
  await page.getByRole('searchbox', { name: 'Search tools' }).fill('')
  passes('SEC-01 import button and Ctrl+O gate, curated Home filters and search')

  await button('Settings').click()
  await button('All Tools', page.getByRole('dialog', { name: 'Settings' })).click()
  const legacySearch = page.getByRole('searchbox', { name: 'Search tools and drafts' })
  await legacySearch.waitFor()
  await page.keyboard.press('Control+k')
  assert(await legacySearch.evaluate(input => input === document.activeElement))
  await legacySearch.fill('PDF to PNG')
  assert(await page.locator('[data-capability="PT-026"]').isVisible())
  await legacySearch.fill('')
  passes('Existing All Tools search remains reachable and finds capabilities outside Home')

  await go('Studio')
  if (await title().count()) originalTitle = await title().inputValue()
  fixtureToken = Date.now().toString(36).slice(-5)
  for (const [index, name] of ['Packaging brief', 'Field survey notes', 'Quarterly planning'].entries()) {
    const fixture = `${name} [${fixtureToken}]`
    fixtureTitles.push(fixture)
    if (index === 0) {
      await go('Home')
      await button('Create PDF', page.locator('.home-launch-actions')).click()
    } else await button('New draft').click()
    assert.equal(await title().inputValue(), '')
    await title().fill(fixture)
    await editor().click()
    await page.keyboard.insertText(name)
    await page.keyboard.press('Enter')
    await page.keyboard.insertText('North access and courtyard')
    await page.keyboard.press('Enter')
    await page.keyboard.insertText('The north entrance was clear during the morning survey. The courtyard needs a drainage review.')
    await saveSettled()
  }
  const sample = fixtureTitles[1]
  await button(sample).click()
  await editor().press('Control+Home')
  await editor().press('Shift+End')
  await button('Bold').click()
  await page.getByRole('combobox', { name: 'Font size' }).selectOption('28')
  assert.equal(await editor().locator('[data-size="28"]').textContent(), 'Field survey notes')
  await button('Undo').click()
  assert.equal(await editor().locator('[data-size="28"]').count(), 0)
  await button('Redo').click()
  assert.equal(await editor().locator('[data-size="28"]').count(), 1)
  await button('Find in draft').click()
  await page.getByRole('searchbox', { name: 'Find text' }).fill('drainage')
  await page.getByRole('searchbox', { name: 'Find text' }).press('Enter')
  assert.match(await page.getByRole('search', { name: 'Find in draft' }).locator('output').textContent(), /1 of 1/)
  await button('Close find').click()
  await button('Zoom in').click()
  assert.equal(await page.locator('.studio-zoom output').textContent(), '125%')
  await button('Fit page', page.locator('.approved-ribbon')).click()
  assert.equal(await page.locator('.studio-zoom output').textContent(), 'Fit')
  await button('Zoom out').click()
  await button('Zoom in').click()
  await button('Close text properties').click()
  assert.equal(await page.getByRole('complementary', { name: 'Text properties' }).count(), 0)
  await button('Properties').click()
  await button('Collapse pages').click()
  await button('Pages').click()
  assert(await page.getByRole('complementary', { name: 'Pages', exact: true }).isVisible())
  await button('Export PDF').click()
  assert(await button('Export PDF', page.getByRole('dialog', { name: 'Export PDF' })).isDisabled())
  await button('Cancel').click()
  passes('Real draft formatting, undo/redo, find, both panel toggles and export preflight')

  await go('Home')
  await capture('home-light')
  await theme('dark')
  await capture('home-dark')
  await theme('light')
  await viewport(1120, 900)
  assert.equal(await page.locator('.home-tool-grid').evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length), 3)
  await capture('home-compact')
  await viewport(1440, 900)
  await button(sample).click()
  await editor().press('Control+Home')
  await editor().press('Shift+End')
  await capture('studio-light')
  await theme('dark')
  await capture('studio-dark')
  await theme('light')
  await button('Read', page.getByRole('navigation', { name: 'Studio modes' })).click()
  assert.equal(await editor().getAttribute('contenteditable'), 'false')
  assert(await page.locator('.author-canvas').evaluate(node => node.clientWidth * node.clientHeight / (innerWidth * innerHeight)) >= .65)
  await capture('studio-read')
  await button('Review', page.getByRole('navigation', { name: 'Studio modes' })).click()
  assert(await button('Highlight').isDisabled())
  await capture('studio-review')
  await button('Organize', page.getByRole('navigation', { name: 'Studio modes' })).click()
  assert(await button('Rotate').isDisabled())
  await capture('studio-organize')
  await button('Edit', page.getByRole('navigation', { name: 'Studio modes' })).click()
  await viewport(1024, 768)
  await activeDraftFits()
  await capture('studio-compact')
  await viewport(512, 420)
  await activeDraftFits()
  await capture('studio-minimum')
  await button('Properties').click()
  assert(await page.getByRole('complementary', { name: 'Text properties' }).isVisible())
  await button('Close text properties').click()
  await button('Pages').click()
  assert(await button('Page 1', page.getByRole('dialog', { name: 'Pages' })).isVisible())
  await page.keyboard.press('Escape')
  passes('1440, 1120, 1024 and 512 px captures, reader canvas and minimum-window controls')

  if (native) {
    await saveSettled()
    await page.reload()
    await page.getByRole('heading', { name: 'Start with a document' }).waitFor()
    await button(sample).click()
    assert.equal(await title().inputValue(), sample)
    assert.equal(await editor().locator('[data-size="28"]').textContent(), 'Field survey notes')
    passes('SQLite draft and inline formatting survive a native reload')
  }
  assert.deepEqual(unexpected, [])
  assert.deepEqual(errors, [])
  console.log(JSON.stringify({ platform: native ? 'WebView2' : 'Chromium', userAgent: await page.evaluate(() => navigator.userAgent), checks, screenshots, errors, unexpected }, null, 2))
} finally {
  if (page && !page.isClosed() && fixtureTitles.length) {
    if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape').catch(() => {})
    await viewport(1440, 900).catch(() => {})
    if (await nav().count()) await go('Studio').catch(() => {})
    for (const name of fixtureTitles.reverse()) {
      await discard(name).catch(error => console.error('Fixture cleanup:', error.message))
    }
    if (originalTitle && await button(originalTitle).count()) await button(originalTitle).click().catch(() => {})
    if (originalTheme) await theme(originalTheme).catch(() => {})
    if (await title().count()) await saveSettled().catch(() => {})
  }
  await writeFile(join(output, 'report.json'), JSON.stringify({ platform: native ? 'WebView2' : 'Chromium', checks, screenshots, errors, unexpected }, null, 2) + '\n')
  if (context) await context.close()
  if (native) await native.close()
  await reporter.close()
}
