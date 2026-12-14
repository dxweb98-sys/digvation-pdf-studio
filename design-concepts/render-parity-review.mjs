import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const [playwrightDir, executablePath] = process.argv.slice(2)
assert(playwrightDir && executablePath, 'Provide a Playwright package directory and Chromium executable.')
const { chromium } = await import(pathToFileURL(join(playwrightDir, 'index.mjs')).href)
const source = await readFile(new URL('../source/design/04-merge-pdf.html', import.meta.url), 'utf8')
assert(source.includes('<title>09-activity | Digvation PDF Studio</title>'))
const sourceStyle = source.match(/<style>([\s\S]*?)<\/style>/)[1]
const sourceHeader = source.match(/<header>[\s\S]*?<\/header>/)[0]
const svg = path => `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`
const workflow = svg('<rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M10 7h3a4 4 0 0 1 4 4v3M7 10v6a1 1 0 0 0 1 1h6"/>')
const setting = svg('<path d="M4 6h16M4 12h16M4 18h16"/><path stroke-width="4" d="M9 6h1m4 6h1m-6 6h1"/>')
const folder = svg('<path d="M3 8h7l2 2h9v9H3z"/>')
const merge = svg('<rect x="5" y="3" width="10" height="13" rx="1"/><path d="M9 7h10v14H9z"/>')
const compress = svg('<path d="m5 5 6 6m0-5v5H6m13 8-6-6m5 0h-5v5"/>')
const scan = svg('<path d="M8 4H4v4m12-4h4v4M8 20H4v-4m12 4h4v-4m-11 0 3-8 3 8m-5-2h4"/>')
const mark = svg('<path d="M6 19h12M8 15l8-8m-5 1 4 4M8 15l3-1"/>')

function header(active) {
  const nav = (name, icon) => `<span class="navitem${active === name ? ' active' : ''}">${icon}${name}</span>`
  return sourceHeader.replace('navitem active', 'navitem ')
    .replace('</nav>', `${nav('Workflows', workflow)}</nav>`)
    .replace(/<span class="theme"><svg width="20"[\s\S]*?<\/span>/, nav('Settings', setting))
    .replace('Search tools, documents, or features...', 'Search tools and files')
}

const stage = (number, icon, title, note, tone) => `<li class="step">
  <span class="step-index">${number}</span><span class="glyph ${tone}">${icon}</span>
  <div><strong>${title}</strong><small>${note}</small></div></li>`
const saved = (name, note, tone, icon, selected = false) => `<li class="preset${selected ? ' current' : ''}">
  <span class="glyph ${tone}">${icon}</span><div><strong>${name}</strong><small>${note}</small></div><span class="chev">›</span></li>`
const workflows = `
  <div class="review-intro"><div><h1>Workflows</h1><p>Run repeatable PDF tasks with settings you’ve saved.</p></div>
    <button class="btn primary">New workflow</button></div>
  <div class="workflow-layout">
    <section class="review-card" aria-label="Saved workflows"><div class="review-card-heading"><h2>Saved workflows</h2></div>
      <ul class="flat-list">
        ${saved('Share a project packet', '3 steps', 'rose', merge, true)}
        ${saved('Make scans searchable', '2 steps', 'teal', scan)}
        ${saved('Prepare review copies', '2 steps', 'violet', mark)}
      </ul></section>
    <section class="review-card" aria-label="Selected workflow">
      <div class="review-card-heading"><div><h2>Share a project packet</h2><p>Combine, number and compress PDFs for sharing.</p></div><button class="btn">Edit workflow</button></div>
      <ol class="flat-list steps">
        ${stage(1, merge, 'Merge PDF', 'Keep the selected file order and original page sizes', 'rose')}
        ${stage(2, mark, 'Add page numbers', 'Bottom center, starting at 1', 'violet')}
        ${stage(3, compress, 'Compress PDF', 'Balanced quality and file size', 'mint')}
      </ol>
      <div class="review-card-footer"><p>Choose files when you run this workflow. Originals stay unchanged.</p><button class="btn primary">${folder} Choose files</button></div>
    </section></div>`

const settingRow = (title, note, control) => `<div class="setting-row"><div><strong>${title}</strong><small>${note}</small></div>${control}</div>`
const settings = `
  <div class="review-intro"><div><h1>Settings</h1><p>Manage the app, local storage and optional features.</p></div></div>
  <div class="settings-layout">
    <section class="review-card"><div class="review-card-heading"><h2>Appearance</h2></div>
      ${settingRow('Theme', 'Choose how the app looks. Document colors stay the same.', '<select aria-label="Theme"><option>Follow Windows</option><option>Light</option><option>Dark</option></select>')}
      ${settingRow('Accessibility', 'Review text size and reduced motion preferences.', '<button class="btn">View options</button>')}
    </section>
    <section class="review-card"><div class="review-card-heading"><h2>Local storage</h2></div>
      ${settingRow('Recent files', 'Manage the files listed on Home.', '<button class="btn">Clear recent files</button>')}
      ${settingRow('Workspace recovery', 'Manage drafts and recovery data on this device.', '<button class="btn">Manage data</button>')}
    </section>
    <section class="review-card"><div class="review-card-heading"><h2>Offline recognition</h2></div>
      ${settingRow('Document languages', 'English and Indonesian in the proposed bundled profile.', '<button class="btn">Manage languages</button>')}
    </section>
    <section class="review-card"><div class="review-card-heading"><h2>Optional AI</h2></div>
      ${settingRow('Summaries and translation', 'Core tools work without an AI provider.', '<span class="off">Off</span>')}
    </section>
  </div>`

const reviewStyle = `
body{background:#f5f7fb}.dark{background:var(--bg)}
header{gap:22px}.search{width:243px}.headright{gap:9px}.navitem{padding:10px 12px}.headright .navitem{padding-inline:10px}
.review-intro{display:flex;align-items:center;justify-content:space-between;margin-bottom:24px}
.review-intro p{margin-top:7px;font-size:17px}
.workflow-layout{display:grid;grid-template-columns:360px minmax(0,1fr);gap:20px;align-items:start}
.settings-layout{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:start}
.review-card{overflow:hidden;border:1px solid var(--line);border-radius:14px;background:var(--surface);box-shadow:0 2px 6px #19284708}
.review-card-heading,.review-card-footer{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:23px 24px}
.review-card-heading p{margin-top:5px}.review-card-footer{border-top:1px solid var(--line)}
.review-card-footer p{font-size:13px}
.flat-list{list-style:none;margin:0;padding:0 15px 16px}
.preset,.step{display:flex;align-items:center;gap:13px;border:1px solid var(--line);border-radius:11px;min-height:66px;padding:10px;margin-bottom:9px}
.preset.current{background:var(--soft);border-color:#92b9f2}.preset:last-child,.step:last-child{margin-bottom:0}
.chev{margin-left:auto;color:var(--muted);font-size:19px}.steps{padding-inline:24px;padding-bottom:24px}
.step-index{min-width:22px;text-align:center;color:var(--muted);font-size:13px}
.review-card small{display:block;color:var(--muted);font-size:13px;line-height:1.4;margin-top:4px}
.glyph{display:grid;place-items:center;width:39px;height:39px;border-radius:10px;flex:none}
.rose{color:#bd334a;background:#fde9ed}.teal{color:#037684;background:#e0f5f4}.violet{color:#7250be;background:#efe7fb}.mint{color:#087354;background:#dcf3e8}
.dark .rose{color:#ff8497;background:#472934}.dark .teal{color:#71e1e4;background:#163940}.dark .violet{color:#c7a7ff;background:#352b55}.dark .mint{color:#77e0b3;background:#193c36}
.setting-row{display:flex;align-items:center;justify-content:space-between;gap:20px;border-top:1px solid var(--line);padding:17px 24px}
.setting-row select{min-height:39px;border:1px solid var(--line);background:var(--surface);color:var(--text);border-radius:8px;padding:0 12px}
.off{background:var(--soft);border-radius:18px;padding:5px 11px;color:var(--muted);font-size:13px}
.concept-label{font-size:12px;color:var(--muted);margin-top:20px}
`

const output = fileURLToPath(new URL('.', import.meta.url))
const browser = await chromium.launch({ executablePath })
try {
  for (const [name, content] of [['Workflows', workflows], ['Settings', settings]]) {
    for (const mode of ['light', 'dark']) {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true, javaScriptEnabled: false })
      await page.route('**/*', route => route.abort())
      await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name} design proposal</title>
        <style>${sourceStyle}${reviewStyle}</style></head><body class="${mode}">${header(name)}
        <main>${content}<p class="concept-label">Design proposal · Sample content</p></main></body></html>`)
      await page.locator('h1').waitFor()
      assert.equal(await page.locator('h1').textContent(), name)
      assert.equal(await page.locator('header .navitem.active').textContent(), name)
      const boxes = await Promise.all(['header', 'main', '.concept-label'].map(selector => page.locator(selector).boundingBox()))
      assert(boxes.every(box => box && box.x >= 0 && box.y >= 0 && box.x + box.width <= 1440 && box.y + box.height <= 900))
      await page.screenshot({ path: join(output, `parity-${name.toLowerCase()}-${mode}.png`), scale: 'css' })
      await page.close()
    }
  }
  console.log('Captured 4 design review references at 1440 × 900.')
} finally {
  await browser.close()
}
