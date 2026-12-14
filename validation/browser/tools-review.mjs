import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const [playwrightPackage, chromiumPath] = process.argv.slice(2)
if (!playwrightPackage || !chromiumPath) {
  throw new Error('Usage: node tools-review.mjs <playwright-package-dir> <chromium-executable>')
}
const { chromium } = await import(pathToFileURL(join(resolve(playwrightPackage), 'index.mjs')).href)
const matrix = await readFile('PDF_TOOLS.md', 'utf8')
const expected = [...matrix.matchAll(/^\| (PT-\d+) \| (.*?) \| (\w+) \|/gm)]
  .map(([, id, name]) => ({ id, name }))
  .filter(tool => Number(tool.id.slice(3)) <= 86)
const shellCapabilities = new Set(['PT-001', 'PT-002', 'PT-003', 'PT-007', 'PT-009'])
const browser = await chromium.launch({ executablePath: resolve(chromiumPath) })

try {
  for (const width of [1440, 1024, 512]) {
    const context = await browser.newContext({ offline: true, viewport: { width, height: 900 } })
    const page = await context.newPage()
    const failures = []
    page.on('pageerror', error => failures.push(error.message))
    page.on('request', request => {
      if (!request.url().startsWith('file:')) failures.push(request.url())
    })
    await page.goto(pathToFileURL(resolve('prototype/tools.html')).href)
    const catalog = await page.evaluate(() => window.studioToolCatalog.map(({ id, name, status }) => ({ id, name, status })))
    assert.equal(expected.length, 86)
    assert.equal(new Set(catalog.map(tool => tool.id)).size, catalog.length)
    // Historical design badges are fixture states; current delivery status lives in the matrix.
    assert(catalog.every(tool => ['PLANNED', 'BLOCKED', 'IMPLEMENTED', 'VALIDATED'].includes(tool.status)))
    assert.deepEqual(catalog.map(({ id, name }) => ({ id, name })), expected.filter(tool => !shellCapabilities.has(tool.id)))
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
    const search = page.getByRole('searchbox')
    await search.fill('no matching studio tool')
    await page.getByRole('status').getByText('0 tools', { exact: true }).waitFor()
    await page.getByText('No tools match the current search and filters.').waitFor()
    await search.fill('Merge PDF')
    const merge = page.getByRole('button', { name: 'Merge PDF', exact: true })
    await page.getByRole('button', { name: /favorite.*merge pdf/i }).click()
    await page.getByRole('button', { name: 'Favorites', exact: true }).click()
    await merge.focus()
    await page.keyboard.press('Enter')
    const workflow = page.getByRole('dialog', { name: 'Merge PDF' })
    await workflow.getByRole('heading', { name: 'Merge PDF' }).waitFor()
    assert(await workflow.getByRole('heading', { name: 'Merge PDF' }).evaluate(node => node === document.activeElement))
    await workflow.getByRole('button', { name: 'Use sample files' }).click()
    await workflow.getByText('Appendix.pdf · sample').waitFor()
    await workflow.getByLabel('File order').selectOption('Alphabetical')
    await workflow.getByRole('button', { name: 'Use example destination' }).click()
    await workflow.getByText(/Studio exports/).waitFor()
    const state = workflow.getByLabel('Example job state')
    await state.selectOption('Running')
    await workflow.getByRole('button', { name: 'Cancel preview state' }).click()
    await workflow.getByText('Canceled', { exact: true }).last().waitFor()
    await state.selectOption('Error')
    await workflow.getByText(/selected sample is incompatible/).waitFor()
    await state.selectOption('Complete')
    await workflow.getByText(/validated derivative appears/).waitFor()
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.activeElement.textContent.trim() === 'Merge PDF')
    await page.getByRole('button', { name: 'Recent tools' }).click()
    await merge.waitFor()
    await page.getByRole('button', { name: 'Dark mode' }).click()
    assert.equal(await page.locator('html').getAttribute('data-ds-mode'), 'dark')
    const navigation = page.getByRole('navigation', { name: 'Studio navigation' })
    await navigation.getByRole('button', { name: 'PDF Studio', exact: true }).click()
    await page.locator('a[href="index.html"]').waitFor()
    assert.deepEqual(failures, [])
    await context.close()
    console.log(`All Tools design review passed at ${width}px`)
  }
} finally {
  await browser.close()
}
