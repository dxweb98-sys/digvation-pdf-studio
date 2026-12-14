import assert from 'node:assert/strict'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// Static review artwork. This renderer has no app or engine integration.
const [playwright, chrome] = process.argv.slice(2)
assert(playwright && chrome, 'Provide a Playwright package directory and Chromium executable.')
const { chromium } = await import(pathToFileURL(join(playwright, 'index.mjs')).href)
const target = fileURLToPath(new URL('.', import.meta.url))

const tools = {
  merge: ['Merge PDF', 'Combine files into one PDF.', 'organize'],
  split: ['Split PDF', 'Separate a PDF into smaller files.', 'organize'],
  pages: ['Organize pages', 'Reorder, rotate or remove pages.', 'organize'],
  rotate: ['Rotate PDF', 'Turn pages the right way.', 'organize'],
  compress: ['Compress PDF', 'Make a PDF easier to share.', 'optimize'],
  ocr: ['Make searchable', 'Recognize text in a scanned PDF.', 'optimize'],
  repair: ['Repair PDF', 'Recover a damaged document.', 'optimize'],
  word: ['PDF to Word', 'Export to an editable Word file.', 'convert'],
  fromWord: ['Word to PDF', 'Save a Word document as a PDF.', 'convert'],
  image: ['Images to PDF', 'Turn pictures into PDF pages.', 'convert'],
  jpg: ['PDF to JPG', 'Save pages as JPG images.', 'convert'],
  edit: ['Edit PDF', 'Open a PDF in the editor.', 'edit'],
  mark: ['Annotate PDF', 'Highlight and add comments.', 'edit'],
  protect: ['Protect PDF', 'Add password protection.', 'protect'],
  redact: ['Redact PDF', 'Permanently remove sensitive content.', 'protect'],
}
const categories = { organize: 'Organize', convert: 'Convert', optimize: 'Optimize', edit: 'Edit', protect: 'Protect' }
const outline = {
  merge: '<path d="M4 6h5c6 0 5 11 10 11h5m-4-4 4 4-4 4M4 22h5c2 0 3-1 4-3"/>',
  split: '<path d="M4 14h4c6 0 6-8 11-8h5m-4-4 4 4-4 4M10 15c4 0 4 7 9 7h5m-4-4 4 4-4 4"/>',
  pages: '<rect x="4" y="4" width="8" height="8" rx="1.4"/><rect x="16" y="4" width="8" height="8" rx="1.4"/><rect x="4" y="16" width="8" height="8" rx="1.4"/><rect x="16" y="16" width="8" height="8" rx="1.4"/>',
  rotate: '<path d="M7 8a9 9 0 1 1-2 11M7 3v6h6"/>',
  compress: '<path d="M4 4l6 6m-1-5v5H4M24 4l-6 6m1-5v5h5M4 24l6-6m-1 5v-5H4m20 6-6-6m1 5v-5h5"/>',
  ocr: '<path d="M8 4H4v4m16-4h4v4M8 24H4v-4m16 4h4v-4M9 18l5-10 5 10m-8-3h6"/>',
  repair: '<path d="m15 8 4-4a6 6 0 0 1-7 8l-7 8a2.1 2.1 0 0 0 3 3l8-7a6 6 0 0 0 8-7l-4 4-5-1z"/>',
  word: '<path d="M4 5h8l3 3v7H4zM7 9h5m-5 3h3M14 20h10m-3-3 3 3-3 3"/>',
  fromWord: '<path d="m3 7 2 9 3-6 3 6 2-9m4 2h5l3 3v9h-8zM8 23h6m-2-2 2 2-2 2"/>',
  image: '<rect x="3" y="5" width="22" height="18" rx="2"/><circle cx="10" cy="11" r="2"/><path d="m4 22 7-6 4 3 5-7 5 6"/>',
  jpg: '<rect x="4" y="5" width="19" height="17" rx="2"/><circle cx="10" cy="11" r="2"/><path d="m5 21 7-6 4 3 4-6 3 4"/>',
  edit: '<path d="m5 22 1-5L19 4l5 5L11 22l-6 1zm12-15 5 5M19 22h5"/>',
  mark: '<path d="m7 17 9-12 6 5-10 11-5-4zm0 0-3 6 8-2m3 2h9"/>',
  protect: '<rect x="5" y="12" width="18" height="12" rx="2"/><path d="M9 12V9a5 5 0 0 1 10 0v3m-5 4v4"/>',
  redact: '<rect x="4" y="5" width="20" height="18" rx="2"/><path d="M8 11h12M8 15h12m-12 4h8" stroke-width="3.2"/>',
  open: '<path d="M3 8h8l3 3h11l-3 11H3zM3 8V5h10l3 3h7v3"/>',
  create: '<rect x="6" y="3" width="16" height="22" rx="3"/><path d="M10 14h8m-4-4v8"/>',
  search: '<circle cx="12" cy="12" r="6"/><path d="m17 17 6 6"/>',
  favorite: '<path d="m14 4 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
  arrow: '<path d="M5 14h17m-6-6 6 6-6 6"/>',
}
function glyph(key) {
  return `<svg viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${outline[key]}</svg>`
}
function card(key) {
  const [name, description, category] = tools[key]
  return `<button class="tool ${category}">
    <span class="tool-icon">${glyph(key)}</span>
    <span class="tool-copy"><strong>${name}</strong><small>${description}</small></span>
  </button>`
}
const gallery = ['merge', 'split', 'compress', 'word', 'edit', 'pages', 'ocr', 'fromWord', 'image', 'protect', 'rotate', 'jpg', 'mark', 'repair', 'redact']
const launcher = ['edit', 'merge', 'compress', 'word', 'pages', 'split', 'ocr', 'fromWord', 'mark', 'image', 'protect', 'redact']
const index = [
  ['Organize', ['merge', 'split', 'pages']],
  ['Convert', ['word', 'fromWord', 'image']],
  ['Optimize', ['compress', 'ocr', 'repair']],
  ['Edit & protect', ['edit', 'mark', 'protect']],
]
const concepts = {
  gallery: { title: 'Everyday PDF tools', text: 'Open a file or choose what you want to do.', order: gallery },
  index: { title: 'PDFs for the work you do', text: 'Open, organize and prepare documents right on your computer.', order: index },
  launcher: { title: 'Start with a PDF', text: 'Open a document, or go straight to a common task.', order: launcher },
}

function markup(key, { title, text, order }) {
  const grouped = key === 'index'
  const controls = ['All tools', ...Object.values(categories)].map((label, i) => `<button class="filter${i ? '' : ' selected'}"${i ? '' : ' aria-pressed="true"'}>${label}</button>`).join('')
  return `<!doctype html><html lang="en" data-design="${key}"><head><meta charset="utf-8"><style>${styles}</style></head>
  <body><header><div class="identity"><span class="brand-icon"><i></i></span><span>Digvation <b>PDF Studio</b></span></div>
    <div class="window-controls" aria-hidden="true"><span>−</span><span>□</span><span>×</span></div></header>
  <main>
    <section class="intro"><h1>${title}</h1><p>${text}</p>
      <div class="actions"><button class="primary">${glyph('open')} Open PDF</button><button class="secondary">${glyph('create')} Create PDF</button></div></section>
    <section class="catalog" aria-label="PDF tools">
      <div class="tool-bar"><nav aria-label="Tool categories">${controls}</nav>
        <div class="tool-find"><label>${glyph('search')}<input aria-label="Search tools" placeholder="Search tools"></label>
          <button class="favorites" aria-label="Favorites">${glyph('favorite')}<span>Favorites</span></button></div>
      </div>
      ${grouped ? `<div class="index-grid">${order.map(([group, entries]) =>
        `<section class="group ${tools[entries[0]][2]}"><h2><i></i>${group}</h2>${entries.map(card).join('')}</section>`).join('')}</div>`
        : key === 'launcher'
          ? `<div class="tools quick">${order.slice(0, 4).map(card).join('')}</div>
            <h2 class="more-title">More tools</h2><div class="tools">${order.slice(4).map(card).join('')}</div>`
          : `<div class="tools">${order.map(card).join('')}</div>`}
    </section>
  </main>
  </body></html>`
}

const styles = `
*{box-sizing:border-box}body{margin:0;font-family:"Segoe UI",Arial,sans-serif;color:var(--ink);background:var(--bg)}
button,input{font:inherit;color:inherit}button{cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
header{height:58px;display:flex;align-items:center;justify-content:space-between;padding:0 0 0 27px;background:var(--bar);color:var(--bar-ink);border-bottom:1px solid var(--line)}
.identity{display:flex;align-items:center;gap:10px;font-size:16px;letter-spacing:-.2px}.identity b{font-weight:700}
.brand-icon{width:28px;height:29px;position:relative;display:grid;place-items:center;border-radius:8px;background:var(--brand-chip);color:var(--brand-icon-ink)}
.brand-icon i{width:13px;height:16px;border:1.8px solid currentColor;border-radius:2px;transform:skewY(-8deg);border-right-width:4px}
.window-controls{display:flex;align-items:stretch;height:100%;font-family:"Segoe UI",sans-serif;font-size:15px}.window-controls span{min-width:46px;display:grid;place-items:center}.window-controls span:last-child{font-size:19px}
h1,h2,p{margin:0}.intro{text-align:center;padding:35px 24px 29px;background:var(--intro)}
.intro h1{font:var(--title);letter-spacing:var(--tracking);color:var(--ink);line-height:1.08}
.intro p{margin-top:11px;font-size:16px;color:var(--muted)}
.actions{display:flex;justify-content:center;align-items:center;gap:10px;margin-top:22px}
.actions button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:43px;padding:0 17px;border-radius:var(--control-radius);font-weight:650;font-size:14px}
.actions svg{width:20px;height:20px}.primary{color:white;background:var(--accent);border:1px solid var(--accent);box-shadow:0 2px 4px var(--button-shadow)}
.secondary{border:1px solid var(--line);background:#fff}
.primary:hover{filter:brightness(.91)}.secondary:hover{background:var(--hover)}
.catalog{max-width:var(--catalog-width);margin:0 auto;padding:0 24px 30px}
.tool-bar{display:flex;align-items:center;justify-content:space-between;gap:14px;min-height:69px;margin-bottom:var(--bar-gap)}
.tool-bar nav,.tool-find{display:flex;align-items:center;gap:7px}.tool-find{gap:9px}
.filter,.favorites,.tool-find label{border-radius:var(--control-radius);border:1px solid var(--line);background:white;min-height:35px;padding:0 12px;font-size:13px;font-weight:600}
.filter:hover,.favorites:hover{background:var(--hover)}
.filter.selected{background:var(--selected);color:var(--selected-ink);border-color:var(--selected-border)}
.tool-find label{display:flex;align-items:center;gap:7px;font-weight:400}
.tool-find input{max-width:135px;border:0;background:none;padding:0;min-height:27px}
.tool-find svg,.favorites svg{width:17px;height:17px}.favorites{display:flex;align-items:center;gap:7px}
.tools,.index-grid{display:grid;gap:var(--grid-gap);grid-template-columns:repeat(var(--columns),minmax(0,1fr))}
.tool{position:relative;display:flex;flex-direction:var(--card-dir);align-items:var(--card-align);gap:var(--card-gap);text-align:left;padding:var(--card-pad);min-height:var(--card-height);width:100%;border-radius:var(--card-radius);border:1px solid var(--line);background:var(--card-bg);box-shadow:var(--shadow);transition:box-shadow 120ms,border-color 120ms}
.tool:hover{box-shadow:0 5px 13px #2b234319;border-color:var(--category)}
.tool strong{display:block;font-size:var(--tool-title);font-weight:650;letter-spacing:-.19px}.tool small{display:block;color:var(--muted);font-size:13px;line-height:1.42;margin-top:5px}
.tool-icon{position:relative;display:grid;place-items:center;width:var(--icon-size);height:var(--icon-size);color:var(--category);isolation:isolate;flex:none}
.tool-icon svg{z-index:1;width:var(--glyph-size);height:var(--glyph-size)}
.organize{--category:#b94b37;--wash:#f9ddd4;--layer:#f0b199}
.convert{--category:#5b46a4;--wash:#e9dfff;--layer:#c9b6f2}
.optimize{--category:#157459;--wash:#d9f4e5;--layer:#9ed9c1}
.edit{--category:#a44474;--wash:#f8e2ed;--layer:#e9b4ce}
.protect{--category:#946012;--wash:#faecc8;--layer:#f2d286}
[data-design="gallery"]{
  --bg:#faf7f4;--intro:linear-gradient(180deg,#fbebe4,#faf7f4);--bar:#fff;--bar-ink:#211a19;--line:#eaded7;
  --ink:#2c2524;--muted:#655d5a;--accent:#a83627;--brand-chip:#a83627;--brand-icon-ink:#fff;--hover:#fdf0e9;
  --button-shadow:#9e362422;--selected:#3d302d;--selected-ink:#fff;--selected-border:#3d302d;
  --title:750 45px/1.1 "Segoe UI Variable Display","Segoe UI",sans-serif;--tracking:-1.8px;
  --catalog-width:1324px;--bar-gap:4px;--columns:5;--grid-gap:13px;--control-radius:9px;--card-radius:13px;
  --card-dir:column;--card-align:flex-start;--card-gap:10px;--card-pad:15px 16px 15px;--card-height:148px;
  --tool-title:17px;--icon-size:43px;--glyph-size:25px;--card-bg:#fff;--shadow:0 2px 4px #502c1510;
}
[data-design="gallery"] .tool-icon::before,[data-design="gallery"] .tool-icon::after{content:"";position:absolute;border-radius:7px;width:32px;height:34px;inset:4px auto auto 4px;background:var(--layer);transform:rotate(-9deg)}
[data-design="gallery"] .tool-icon::after{background:var(--wash);inset:6px auto auto 9px;transform:rotate(7deg);border:1px solid color-mix(in srgb,var(--category) 20%,transparent)}
[data-design="gallery"] .tool-icon svg{transform:translate(2px,2px)}
[data-design="index"]{
  --bg:#f5f6ee;--intro:#eef2e6;--bar:#fbfcf7;--bar-ink:#163628;--line:#dbe4d7;
  --ink:#183429;--muted:#475d50;--accent:#215c45;--brand-chip:#215c45;--brand-icon-ink:#fff;--hover:#eaf2e8;
  --button-shadow:#1e4f3021;--selected:#e2eddf;--selected-ink:#1f523e;--selected-border:#b8ccbc;
  --title:400 49px/1.1 Georgia,serif;--tracking:-2px;
  --catalog-width:1324px;--bar-gap:10px;--columns:4;--grid-gap:16px;--control-radius:6px;--card-radius:8px;
  --card-dir:row;--card-align:center;--card-gap:11px;--card-pad:12px;--card-height:110px;
  --tool-title:15.5px;--icon-size:42px;--glyph-size:26px;--card-bg:#fff;--shadow:0 2px 4px #2534230c;
}
[data-design="index"] .intro{padding-top:36px;padding-bottom:29px;border-bottom:1px solid #e4eadd}
[data-design="index"] .organize{--category:#b44f37;--wash:#f8e6dd;--layer:#f0b199}
[data-design="index"] .convert{--category:#46568d;--wash:#e5e8f7;--layer:#bcc6e9}
[data-design="index"] .optimize{--category:#216a4e;--wash:#dfede2;--layer:#a1c9ae}
[data-design="index"] .edit,[data-design="index"] .protect{--category:#885625;--wash:#f5ead4;--layer:#dfbe87}
[data-design="index"] .tool-icon{border-radius:8px;background:var(--category);color:#fff}
[data-design="index"] .tool-icon::before{content:"";position:absolute;inset:4px 4px 16px 15px;border-radius:4px;background:var(--wash);opacity:.28}
.group{min-width:0;display:grid;gap:10px;align-content:start}
.group h2{display:flex;align-items:center;gap:9px;font:500 22px/1.2 Georgia,serif;padding:6px 4px 11px;border-bottom:2px solid var(--layer);color:var(--ink)}
.group h2 i{width:7px;height:7px;border-radius:50%;background:var(--category)}
[data-design="launcher"]{
  --bg:#f7f6fc;--intro:#f1eef9;--bar:#30233f;--bar-ink:#fbf8ff;--line:#e3deed;
  --ink:#2c1c3a;--muted:#62576e;--accent:#693690;--brand-chip:#e9c8fe;--brand-icon-ink:#462b59;--hover:#f2ebfa;
  --button-shadow:#4c257822;--selected:#e9def5;--selected-ink:#57237e;--selected-border:#d9c8e7;
  --title:700 44px/1.1 "Trebuchet MS","Segoe UI",sans-serif;--tracking:-1.6px;
  --catalog-width:1280px;--bar-gap:15px;--columns:4;--grid-gap:14px;--control-radius:8px;--card-radius:13px;
  --card-dir:row;--card-align:center;--card-gap:13px;--card-pad:16px 15px;--card-height:104px;
  --tool-title:17px;--icon-size:47px;--glyph-size:28px;--card-bg:#fff;--shadow:0 3px 6px #38254c0a;
}
[data-design="launcher"] .intro{padding-top:42px;padding-bottom:35px;border-bottom:1px solid #e9e2f4}
[data-design="launcher"] .tool-bar{border-bottom:1px solid var(--line);min-height:65px}
[data-design="launcher"] .filter{background:none;border-color:transparent}
[data-design="launcher"] .filter.selected{border-color:var(--selected-border);background:var(--selected)}
[data-design="launcher"] .quick .tool{background:color-mix(in srgb,var(--wash) 49%,white);border-color:color-mix(in srgb,var(--category) 22%,white);min-height:136px}
[data-design="launcher"] .quick .tool-icon{background:var(--category);color:#fff}
[data-design="launcher"] .more-title{font-size:17px;font-weight:650;margin:17px 0 9px}
[data-design="launcher"] .tool-icon{border-radius:50%;background:var(--wash)}
[data-design="launcher"] .tool-icon::before{content:"";position:absolute;right:-2px;bottom:-1px;border-radius:50%;width:19px;height:19px;background:var(--layer);border:2px solid white}
[data-design="launcher"] .organize{--category:#994233;--wash:#ffe6df;--layer:#f7a99a}
[data-design="launcher"] .convert{--category:#5941a7;--wash:#e9e1ff;--layer:#bcabf0}
[data-design="launcher"] .optimize{--category:#247569;--wash:#def4ed;--layer:#9cd9cb}
[data-design="launcher"] .edit{--category:#963e81;--wash:#f8e6f3;--layer:#e4a4cf}
[data-design="launcher"] .protect{--category:#835412;--wash:#f8ebc9;--layer:#e7ca7f}
@media(prefers-reduced-motion:reduce){.tool{transition:none}}
`

const browser = await chromium.launch({ executablePath: chrome })
try {
  for (const [key, design] of Object.entries(concepts)) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    // The artwork is self-contained even when the browser can reach the internet.
    await page.route('**/*', route => route.abort())
    await page.setContent(markup(key, design))
    const dimensions = await page.locator('.tool').evaluateAll(cards => cards.map(card => {
      const { x, y, width, height } = card.getBoundingClientRect()
      return { x, y, width, height, title: card.querySelector('strong').textContent }
    }))
    assert.equal(dimensions.length, key === 'gallery' ? 15 : 12)
    assert(dimensions.every(box => box.x >= 0 && box.y >= 0 && box.x + box.width <= 1440 && box.y + box.height <= 900))
    await page.screenshot({ path: join(target, `${key}.png`), scale: 'css' })
    console.log(`${key}: 1440 × 900, ${dimensions.length} fully visible tools`)
    await page.close()
  }
} finally {
  await browser.close()
}
