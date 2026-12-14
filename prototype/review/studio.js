const main = document.querySelector('#main')
const dialog = document.querySelector('#dialog')
const navigation = document.querySelector('#navigation')
const escape = value => String(value).replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
))
const button = (label, action, style = '', disabled = false) =>
  `<button type="button" data-action="${action}" class="${style}"${disabled ? ' disabled' : ''}>${label}</button>`
const icon = name => `<span class="file-icon" aria-hidden="true">${name}</span>`
const samples = {
  field: { name: 'Atlas field notes.pdf', title: 'Atlas field notes', pages: 3, size: '8.4 MB', description: 'Site observations and access routes from the April survey.' },
  drawings: { name: 'Site drawings.pdf', title: 'Site drawings', pages: 2, size: '3.2 MB', description: 'An architectural drawing set for the proposed access route.' },
  scan: { name: 'Survey scans.pdf', title: 'Survey scans', pages: 4, size: '6.1 MB', description: 'A scanned survey with notes in English and Indonesian.' },
  broken: { name: 'Incomplete report.pdf', pages: 0, size: '12 KB', description: 'Sample damaged PDF for testing recovery.' },
}
const tasks = {
  merge: { name: 'Merge PDF', description: 'Combine PDFs in the order you choose.', action: 'Merge PDFs', result: 'Atlas packet.pdf', min: 2 },
  compress: { name: 'Compress PDF', description: 'Make a PDF smaller while keeping the quality you need.', action: 'Compress PDF', result: 'Atlas field notes - smaller.pdf', min: 1 },
  convert: { name: 'Convert PDF', description: 'Export a PDF to the format you need next.', action: 'Convert PDF', result: 'Atlas field notes', min: 1 },
  ocr: { name: 'Make PDF searchable', description: 'Use OCR to make scanned text selectable and searchable.', action: 'Recognize text', result: 'Survey scans - searchable.pdf', min: 1 },
}
const formats = { 'Word (.docx)': 'docx', 'PNG images (.zip)': 'zip', 'Plain text (.txt)': 'txt' }
const routes = { home: 'Home', tools: 'All Tools', studio: 'Studio', activity: 'Activity' }
const workflowAliases = new Map([['Merge PDF', 'merge'], ['Compress PDF', 'compress'],
  ['Configurable PDF compression', 'compress'], ['PDF to editable Word', 'convert'],
  ['PDF to PNG', 'convert'], ['PDF to plain text', 'convert'],
  ['Offline multilingual OCR', 'ocr'], ['Multilingual offline OCR', 'ocr'], ['Searchable PDF generation', 'ocr']])
const catalog = window.studioToolCatalog
const taskChoices = ['field', 'drawings', 'scan', 'broken']
const documents = new Map()
const recents = []
const favorites = new Set()
const usedTools = []
const jobs = []
const view = { toolQuery: '', group: 'All categories', list: 'All tools', document: null, task: null }
let route = 'home'
let timer
let focusReturn
let nextDocument = 1

function go(next) {
  if (location.hash === '#' + next) render(true)
  else location.hash = next
}

function announce(message) {
  document.querySelector('#notice').textContent = message
}

function sheet(title, description, options = {}) {
  const editable = options.editable ? ' class="edit-part" contenteditable="plaintext-only" role="textbox" spellcheck="false"' : ''
  return `<article class="sheet" aria-label="Document page">
    ${options.blank ? '' : '<p class="paper-meta">Atlas Survey Studio · Site record</p>'}
    <h2${editable}${options.editable ? ' data-edit="title" aria-label="Document title"' : ''}>${escape(title)}</h2>
    <p class="paper-intro ${options.editable ? 'edit-part' : ''}"${options.editable ? ' contenteditable="plaintext-only" role="textbox" spellcheck="false" data-edit="description" aria-label="Document paragraph"' : ''} style="font-weight:${options.bold ? 700 : 400};text-align:${options.alignment || 'left'}">${escape(description)}</p>
    ${options.note ? `<p class="mark">Note: ${escape(options.note)}</p>` : ''}
    ${options.blank ? '' : `<div class="blueprint" role="img" aria-label="Synthetic floor plan"><div class="diagram"><i></i></div></div>
    <h3>Site observations</h3>
    <table><thead><tr><th scope="col">Area</th><th scope="col">Observation</th></tr></thead><tbody>
      <tr><td>North access</td><td>Clear at morning survey</td></tr><tr><td>Courtyard</td><td>Drainage review needed</td></tr>
    </tbody></table>`}
  </article>`
}

function commonTools() {
  return Object.entries(tasks).map(([id, tool]) => `<li><a class="row-link" href="#${id}">${tool.name}<span class="end" aria-hidden="true">›</span></a></li>`).join('')
}

function home() {
  const recentRows = recents.map(id => {
    const doc = documents.get(id)
    return `<li><button class="row-link" data-action="resume:${id}">${icon(doc.authored ? 'DOC' : 'PDF')}<span>${escape(doc.name)}<small>${doc.authored ? 'Editable document' : `${doc.order.length} pages`}</small></span><span class="end" aria-hidden="true">›</span></button></li>`
  }).join('')
  return `<div class="frame">
    <section class="hero" aria-labelledby="home-title">
      <div><h1 id="home-title">Work with PDFs</h1>
        <p>Open a PDF to review or organize it, create a document, or start with a tool.</p>
        <div class="actions">${button('Open PDF', 'open', 'primary')}${button('New document', 'new')}</div>
        <p><small>Use the included sample files to try this design.</small></p>
      </div>
      <div class="hero-art" aria-hidden="true"><div class="paper-stack">
        ${sheet('Atlas field notes', 'Survey of north access and courtyard')}
      </div></div>
    </section>
    <div class="home-lists">
      <section aria-labelledby="recent-title"><div class="section-heading"><h2 id="recent-title">Recent files</h2></div>
        ${recentRows ? `<ul class="list">${recentRows}</ul>` : `<p class="muted">Files you open appear here.</p>
        ${button('Open sample PDF', 'open-direct:field', 'quiet')}`}
      </section>
      <section aria-labelledby="common-title"><div class="section-heading"><h2 id="common-title">Common tools</h2><a href="#tools">Browse all tools</a></div>
        <ul class="list">${commonTools()}</ul>
      </section>
    </div>
  </div>`
}

const groups = ['All categories', 'Common tools', ...new Set(catalog.map(tool => tool.group))]
function tools() {
  return `<div class="frame">
    <section class="intro"><h1>All Tools</h1><p>Find a task by name or browse by category.</p></section>
    <div class="filter" aria-label="Filter tools">
      <input type="search" id="tool-search" aria-label="Search tools" placeholder="Search tools" value="${escape(view.toolQuery)}">
      <select id="tool-group" aria-label="Tool category">${groups.map(group =>
        `<option${group === view.group ? ' selected' : ''}>${escape(group)}</option>`).join('')}</select>
      <select id="tool-list" aria-label="Tool list">${['All tools', 'Favorites', 'Recently used'].map(list =>
        `<option${list === view.list ? ' selected' : ''}>${list}</option>`).join('')}</select>
    </div>
    <p class="muted" id="tool-count" role="status"></p>
    <div id="tool-results"></div>
  </div>`
}

function renderTools() {
  const query = view.toolQuery.trim().toLowerCase()
  const common = Object.entries(tasks).filter(([, tool]) => !catalog.some(item => item.name === tool.name)).map(([key, tool]) => ({
    id: key, name: tool.name, group: 'Common tools', description: tool.description,
  }))
  const merge = catalog.find(tool => tool.name === 'Merge PDF')
  const featured = view.group === 'All categories' || view.group === 'Common tools'
  const source = featured ? [{ ...merge, group: 'Common tools' }, ...common, ...catalog.filter(tool => tool !== merge)] : catalog
  const rows = source.filter(tool =>
    (view.group === 'All categories' || tool.group === view.group) &&
    (view.list !== 'Favorites' || favorites.has(tool.id)) &&
    (view.list !== 'Recently used' || usedTools.includes(tool.id)) &&
    `${tool.name} ${tool.description}`.toLowerCase().includes(query))
  document.querySelector('#tool-count').textContent = `${rows.length} ${rows.length === 1 ? 'tool' : 'tools'}`
  document.querySelector('#tool-results').innerHTML = rows.length ? [...new Set(rows.map(tool => tool.group))].map(group =>
    `<section class="tool-section"><h2>${escape(group)}</h2><div class="tool-grid">${rows.filter(tool => tool.group === group).map(tool => {
      const key = tasks[tool.id] ? tool.id : workflowAliases.get(tool.name)
      const format = tool.name === 'PDF to PNG' ? 'png' : tool.name === 'PDF to plain text' ? 'text' : ''
      return `<div class="tool-line">${key
        ? `<a class="tool-link" href="#${key}${format ? '/' + format : ''}" data-used="${tool.id}">${escape(tool.name)}</a><small>Try with samples</small>`
        : `<span class="tool-unavailable">${escape(tool.name)} <small>· Unavailable in preview</small></span>`}
        ${key ? `<button type="button" class="quiet icon" data-action="favorite:${tool.id}" aria-label="Favorite ${escape(tool.name)}" aria-pressed="${favorites.has(tool.id)}">${favorites.has(tool.id) ? '★' : '☆'}</button>` : ''}</div>`
    }).join('')}</div></section>`).join('') : '<p class="tool-section">No matching tools. Try another search or category.</p>'
}

function showDialog(title, body) {
  if (!dialog.open) {
    focusReturn = document.activeElement
    dialog.showModal()
  }
  dialog.innerHTML = `<div class="dialog-header"><h2 id="dialog-title" tabindex="-1">${title}</h2>${button('Close', 'close-dialog', 'quiet')}</div><div class="dialog-body">${body}</div>`
  dialog.querySelector('h2').focus()
}

function chooseFiles(mode) {
  const list = taskChoices.map(id => {
    const sample = samples[id]
    const subtitle = sample.pages ? `${sample.pages} pages · ${sample.size}` : 'Recovery example'
    return `<li>${mode === 'open'
      ? `<button class="row-link" data-action="open-direct:${id}">${icon('PDF')}<span>${sample.name}<small>${subtitle}</small></span></button>`
      : `<label class="row-link"><input type="${view.task.key === 'merge' ? 'checkbox' : 'radio'}" name="sample-file" value="${id}"${view.task.files.includes(id) ? ' checked' : ''}><span>${sample.name}<small>${subtitle}</small></span></label>`}</li>`
  }).join('')
  showDialog(mode === 'open' ? 'Open PDF' : 'Select files', `<p>Choose from the synthetic files included in this preview.</p>
    <ul class="list">${list}</ul>${mode === 'open' ? '' : `<div class="actions">${button('Use selected files', 'use-files', 'primary')}</div><p id="picker-error" class="danger" role="alert"></p>`}`)
}

function openDocument(id) {
  const item = samples[id]
  if (id === 'broken') {
    showDialog('This PDF is incomplete', `<p>Its pages could not be read. Choose a complete copy or try a different file.</p><div class="actions">${button('Choose another file', 'open', 'primary')}</div>`)
    return
  }
  if (!documents.has(id)) documents.set(id, {
    ...item, order: Array.from({ length: item.pages }, (_, i) => ({ id: i + 1, rotation: 0 })),
    page: 0, zoom: 100, mode: 'read', panel: '', note: '', history: [], future: [],
  })
  if (dialog.open) dialog.close()
  resumeDocument(id)
}

function resumeDocument(id) {
  view.document = id
  if (recents.includes(id)) recents.splice(recents.indexOf(id), 1)
  recents.unshift(id)
  go('studio')
}

function newDocument() {
  const id = 'draft-' + nextDocument++
  documents.set(id, {
    name: 'Untitled document', title: 'Untitled document', description: 'Start writing here.',
    order: [{ id: 1, rotation: 0 }], page: 0, zoom: 100, authored: true, mode: 'format',
    panel: '', bold: false, alignment: 'left', note: '', history: [], future: [],
  })
  resumeDocument(id)
}

function thumbnail(page, index, selected) {
  return `<button type="button" class="thumb" data-action="page:${index}" aria-label="Page ${index + 1}, source page ${page.id}" aria-current="${selected}">
    <span class="mini-paper paper-variant-${(page.id - 1) % 3}" style="transform:rotate(${page.rotation}deg)" aria-hidden="true"><i></i><i></i><i></i></span><span>${index + 1}</span>
  </button>`
}

function studio() {
  const doc = documents.get(view.document)
  if (!doc) return `<div class="frame intro"><h1>Studio</h1><p>Open a PDF to review it, or start an editable document.</p>
    <div class="actions">${button('Open PDF', 'open', 'primary')}${button('New document', 'new')}</div></div>`
  const current = doc.order[doc.page]
  const reading = doc.mode !== 'pages'
  const panel = doc.panel === 'find' ? `<div class="document-panel"><label>Find in document <input type="search" id="doc-search"></label> <span id="find-status" role="status"></span></div>`
    : doc.panel === 'note' ? `<div class="document-panel"><label>Note <input id="note-text" maxlength="140"></label> ${button('Add note', 'add-note', 'primary')}</div>`
    : ''
  return `<div class="workspace">
    ${documents.size > 1 ? `<div class="tab-list" aria-label="Open documents">${[...documents].map(([id, item]) =>
      `<button data-action="resume:${id}" aria-current="${id === view.document}">${escape(item.name)}</button>`).join('')}</div>` : ''}
    <div class="doc-bar"><h1>${escape(doc.name)}</h1><small>${doc.authored ? 'Editable document' : 'Sample PDF'}</small>
      ${button('Open PDF', 'open', 'quiet')}${button('Save a copy', 'save-document', 'primary end')}</div>
    <div class="tool-bar" aria-label="Document tools">
      ${(doc.authored ? ['Format', 'Pages'] : ['Read', 'Annotate', 'Pages']).map(label =>
        `<button class="quiet" data-action="mode:${label.toLowerCase()}" aria-pressed="${doc.mode === label.toLowerCase()}">${label}</button>`).join('')}
      ${doc.mode === 'format' ? `<button data-action="bold" aria-pressed="${doc.bold}">Bold paragraph</button>
        <label class="format-option">Alignment <select id="alignment">${['left', 'center', 'right'].map(alignment =>
          `<option value="${alignment}"${doc.alignment === alignment ? ' selected' : ''}>${alignment[0].toUpperCase() + alignment.slice(1)}</option>`).join('')}</select></label>`
        : doc.mode === 'pages' ? `${button('Move left', 'move-page:-1', '', doc.page === 0)}
          ${button('Move right', 'move-page:1', '', doc.page === doc.order.length - 1)}${button('Rotate', 'rotate')}`
        : doc.mode === 'annotate' ? button('Add note', 'panel:note') : button('Find', 'panel:find')}
      ${doc.mode !== 'read' ? `${button('Undo', 'undo', 'quiet', !doc.history.length)}${button('Redo', 'redo', 'quiet', !doc.future.length)}` : ''}
    </div>
    ${panel}
    <div class="doc-area">
      ${reading ? `<aside class="pages-rail" aria-label="Page thumbnails"><h2>Pages</h2>
        ${doc.order.map((page, i) => thumbnail(page, i, i === doc.page)).join('')}</aside>` : ''}
      <section class="desk" aria-label="${reading ? 'Document canvas' : 'Page organizer'}" tabindex="0" style="--paper-width:${Math.round(522 * doc.zoom / 100)}px">
        ${reading ? sheet(current.id === 1 ? doc.title : doc.title + ' · Page ' + current.id, doc.description,
          { editable: doc.authored, bold: doc.bold, alignment: doc.alignment, note: doc.note, blank: doc.authored })
          : `<div class="organizer">${doc.order.map((page, i) =>
            `<div class="page-tile">${thumbnail(page, i, i === doc.page)}<small>Source page ${page.id}${page.rotation ? ` · ${page.rotation}°` : ''}</small></div>`).join('')}</div>`}
      </section>
    </div>
    <div class="view-status"><div class="actions">
      ${button('Previous', 'go-page:-1', 'quiet', !doc.page)}<span>Page ${doc.page + 1} of ${doc.order.length}</span>
      ${button('Next', 'go-page:1', 'quiet', doc.page === doc.order.length - 1)}</div>
      <div class="actions">${button('−', 'zoom:-25', 'icon quiet', !reading || doc.zoom <= 75).replace('data-action', 'aria-label="Zoom out" data-action')}
        <span>${doc.zoom}%</span>${button('+', 'zoom:25', 'icon quiet', !reading || doc.zoom >= 150).replace('data-action', 'aria-label="Zoom in" data-action')}</div>
    </div>
  </div>`
}

function initialTask(key) {
  return { key, files: [], state: 'select', progress: 0, compression: 'Balanced', size: '', format: 'Word (.docx)', language: 'English + Indonesian', ocrOutput: 'Searchable PDF', advanced: false }
}

function configure(task) {
  if (task.key === 'compress') return `<fieldset class="options"><legend>Compression</legend>
    ${['Balanced', 'Smaller file', 'Higher quality'].map(level => `<label class="choice"><input type="radio" name="compression" value="${level}"${level === task.compression ? ' checked' : ''}> ${level}</label>`).join('')}</fieldset>
    <details${task.advanced ? ' open' : ''}><summary>Advanced options</summary><label class="config-label">Target size in MB (optional)
      <input id="target-size" type="number" min="1" max="100" value="${escape(task.size)}" aria-describedby="target-help"></label>
      <small id="target-help">The result may be larger than the target.</small></details>`
  if (task.key === 'convert') return `<label class="config-label">Output format
    <select id="format">${Object.keys(formats).map(format => `<option${format === task.format ? ' selected' : ''}>${format}</option>`).join('')}</select></label>`
  if (task.key === 'ocr') return `<label class="config-label">Document language
    <select id="language">${['English + Indonesian', 'English', 'Indonesian'].map(language =>
      `<option${language === task.language ? ' selected' : ''}>${language}</option>`).join('')}</select></label>
    <details${task.advanced ? ' open' : ''}><summary>Advanced options</summary><label class="config-label">Output
    <select id="ocr-output">${['Searchable PDF', 'Plain text'].map(output =>
      `<option${output === task.ocrOutput ? ' selected' : ''}>${output}</option>`).join('')}</select></label></details>`
  return '<p class="muted">Files are merged from first to last.</p>'
}

function outputName(task) {
  const source = samples[task.files[0]]?.name.replace(/\.pdf$/i, '') || 'Document'
  if (task.key === 'merge') return tasks.merge.result
  if (task.key === 'convert') return source + '.' + formats[task.format]
  if (task.key === 'ocr' && task.ocrOutput === 'Plain text') return source + ' - recognized.txt'
  return source + (task.key === 'compress' ? ' - smaller.pdf' : ' - searchable.pdf')
}

function resultSummary(task) {
  if (task.key === 'merge') return `${task.files.reduce((total, id) => total + samples[id].pages, 0)} pages · ${task.files.length} source files`
  if (task.key === 'compress') {
    const originalSize = parseFloat(samples[task.files[0]].size)
    const scale = { Balanced: .55, 'Smaller file': .39, 'Higher quality': .77 }[task.compression]
    const outputSize = (originalSize * scale).toFixed(1)
    return `${originalSize} MB → ${outputSize} MB${task.size && Number(outputSize) > Number(task.size) ? ' · Target size not reached' : ''}`
  }
  if (task.key === 'ocr') return task.language + ' · ' + task.ocrOutput
  return task.format
}

function taskBody(task, tool) {
  if (task.state === 'running') return `<div class="status-box">
    <h2 tabindex="-1" id="stage-title">${task.progress === 0 ? 'Preparing files' : 'Processing files'}</h2>
    <progress aria-label="Processing progress" max="100" value="${task.progress}"></progress>
    <p id="progress-value">${task.progress}%</p><div class="actions">${button('Cancel', 'cancel')}</div></div>`
  if (task.state === 'canceled') return `<div class="status-box"><h2 tabindex="-1" id="stage-title">Processing canceled</h2>
    <p>Your files and settings are ready to use again.</p><div class="actions">${button('Try again', 'process', 'primary')}${button('Review settings', 'configure')}</div></div>`
  if (task.state === 'error') return `<div class="status-box error-block"><h2 tabindex="-1" id="stage-title">One PDF could not be read</h2>
    <p>Incomplete report.pdf is missing page data. Replace it with a complete copy and try again.</p>
    <div class="actions">${button('Replace file', 'select-files', 'primary')}${button('Review files', 'configure')}</div></div>`
  if (task.state === 'result' || task.state === 'saved') return `<div class="status-box">
    <h2 tabindex="-1" id="stage-title" class="${task.state === 'saved' ? 'success' : ''}">${task.state === 'saved' ? 'Save preview complete' : 'Result ready'}</h2>
    <p class="output-name"><strong>${escape(task.savedName || outputName(task))}</strong></p>
    <p>${escape(resultSummary(task))}</p>
    <p class="muted">${task.state === 'saved' ? 'Preview destination: ' + escape(task.destination) + '. No file was written.' : 'Preview the result or choose where to save a new copy.'}</p>
    <div class="actions">${task.state === 'saved'
      ? button('Start another', 'start-another', 'primary')
      : button('Save a copy', 'save-result', 'primary') + button('Preview result', 'preview-result')}</div></div>`
  if (!task.files.length) return `<div class="drop-target"><h2 tabindex="-1" id="stage-title">Choose your ${task.key === 'merge' ? 'PDFs' : 'PDF'}</h2>
    <p>${task.key === 'merge' ? 'Select at least two sample PDFs.' : 'Select a sample PDF to continue.'}</p>
    ${button('Select files', 'select-files', 'primary')}</div>`
  return `<section class="task-panel"><div class="section-heading"><h2 tabindex="-1" id="stage-title">Selected files</h2>${button('Change files', 'select-files', 'quiet')}</div>
    <ol class="list">${task.files.map((id, i) => `<li class="file-row">${icon('PDF')}<div><strong>${samples[id].name}</strong><small>${samples[id].pages ? `${samples[id].pages} pages · ${samples[id].size}` : 'Sample damaged file'}</small></div>
      ${task.key === 'merge' ? `${button('Up', 'file-up:' + i, 'quiet', i === 0).replace('data-action', `aria-label="Move ${samples[id].name} up" data-action`)}
        ${button('Down', 'file-down:' + i, 'quiet', i === task.files.length - 1).replace('data-action', `aria-label="Move ${samples[id].name} down" data-action`)}` : ''}</li>`).join('')}</ol>
    ${configure(task)}<p id="task-error" class="danger" role="alert"></p>
    <div class="actions">${button(tool.action, 'process', 'primary')}</div>
  </section>`
}

function taskView(key) {
  const task = view.task
  const tool = tasks[key]
  const output = task.state === 'result' || task.state === 'saved'
  return `<div class="frame task-frame">
    <div class="breadcrumbs"><a href="#tools">All Tools</a><span aria-hidden="true">›</span><span>${tool.name}</span></div>
    <section class="intro"><h1>${tool.name}</h1><p>${tool.description}</p></section>
    <div class="task-grid"><div id="task-stage">${taskBody(task, tool)}</div>
      <aside class="task-side"><h2>${output ? 'Your new copy' : 'Original files stay intact'}</h2>
        <p class="muted">${output ? 'Your source files remain unchanged.' : 'This preview uses sample files. The real workflow saves a separate copy.'}</p>
        ${task.files.length && !task.files.includes('broken') && (output || task.state === 'configure') && !(output && task.key === 'convert')
          ? sheet(samples[task.files[0]].title, 'Sample first page', { note: output && task.key === 'ocr' ? 'Text recognized in this example.' : '' }) : ''}
      </aside>
    </div>
  </div>`
}

function activity() {
  return `<div class="frame"><section class="intro"><h1>Activity</h1><p>Review the status of tasks run in this preview.</p></section>
    ${jobs.length ? `<ul class="list">${jobs.slice().reverse().map(job => `<li class="file-row">${icon('PDF')}<div><strong>${tasks[job.key].name}</strong><small>${job.label}</small></div></li>`).join('')}</ul>`
      : '<p>No tasks yet. <a href="#tools">Choose a tool</a> to get started.</p>'}</div>`
}

function render(focus = false) {
  navigation.innerHTML = Object.entries(routes).map(([id, label]) =>
    `<a href="#${id}"${id === route || (id === 'tools' && tasks[route]) ? ' aria-current="page"' : ''}>${label}</a>`).join('')
  main.innerHTML = tasks[route] ? taskView(route) : { home, tools, studio, activity }[route]()
  if (route === 'tools') renderTools()
  if (focus) (main.querySelector('h1') || main).focus()
}

function refreshStage() {
  render()
  main.querySelector('#stage-title')?.focus()
}

function routeChange() {
  const [next, profile] = location.hash.slice(1).split('/')
  route = routes[next] || tasks[next] ? next : 'home'
  if (tasks[route]) {
    if (view.task?.key !== route && view.task?.state === 'running') cancel()
    if (view.task?.key !== route) view.task = initialTask(route)
    if (route === 'convert' && profile) view.task.format = profile === 'png' ? 'PNG images (.zip)' : 'Plain text (.txt)'
    if (!usedTools.includes(route)) usedTools.unshift(route)
  }
  render(true)
}

function process() {
  const task = view.task
  const tool = tasks[task.key]
  if (task.files.length < tool.min) {
    document.querySelector('#task-error').textContent = 'Select at least two PDFs to merge.'
    main.querySelector('[data-action="select-files"]').focus()
    return
  }
  const sizeInput = document.querySelector('#target-size')
  if (sizeInput && !sizeInput.reportValidity()) return
  task.state = 'running'
  task.progress = 0
  const job = { key: task.key, label: 'Processing sample files' }
  jobs.push(job)
  task.job = job
  refreshStage()
  timer = setInterval(() => {
    task.progress += 20
    if (route === task.key && task.progress < 100) {
      const indicator = main.querySelector('progress')
      if (indicator) {
        main.querySelector('#stage-title').textContent = 'Processing files'
        indicator.value = task.progress
        main.querySelector('#progress-value').textContent = task.progress + '%'
      }
    }
    if (task.progress < 100) return
    clearInterval(timer)
    task.state = task.files.includes('broken') ? 'error' : 'result'
    job.label = task.state === 'error' ? 'Failed · Incomplete report.pdf' : 'Result ready'
    if (route === task.key) refreshStage()
    announce(job.label)
  }, 510)
}

function cancel() {
  clearInterval(timer)
  view.task.state = 'canceled'
  view.task.job.label = 'Canceled'
}

function save(mode) {
  const doc = documents.get(view.document)
  const name = mode === 'document'
    ? (doc.authored ? doc.title + '.pdf' : doc.name.replace(/\.pdf$/i, ' - reviewed.pdf'))
    : outputName(view.task)
  showDialog('Save a copy', `<p>Choose a preview destination. Your original files stay unchanged.</p>
    <form id="save-form" data-mode="${mode}"><label class="config-label">File name
      <input name="name" value="${escape(name)}" maxlength="100" required></label>
      <label class="config-label">Save to <select name="destination"><option>Documents</option><option>Desktop</option></select></label>
      <p id="save-error" class="danger" role="alert"></p>
      <div class="actions"><button class="primary" type="submit">Save preview</button></div>
    </form>`)
}

function snapshot(doc) {
  return { title: doc.title, description: doc.description, note: doc.note, bold: doc.bold, alignment: doc.alignment, order: doc.order.map(page => ({ ...page })), page: doc.page }
}

function remember(doc) {
  doc.history.push(snapshot(doc))
  doc.future.length = 0
}

function refreshControl(action, fallback = action) {
  render()
  const find = id => [...main.querySelectorAll('[data-action]')].find(node => node.dataset.action === id && !node.disabled)
  ;(find(action) || find(fallback) || main).focus()
}

document.addEventListener('click', event => {
  const used = event.target.closest('[data-used]')
  if (used && !usedTools.includes(used.dataset.used)) usedTools.unshift(used.dataset.used)
  const control = event.target.closest('[data-action]')
  if (!control) return
  const [action, argument] = control.dataset.action.split(':')
  const doc = documents.get(view.document)
  const task = view.task
  switch (action) {
    case 'open': chooseFiles('open'); break
    case 'open-direct': openDocument(argument); break
    case 'close-dialog': dialog.close(); break
    case 'new': newDocument(); break
    case 'resume': resumeDocument(argument); break
    case 'favorite':
      if (favorites.has(argument)) favorites.delete(argument)
      else favorites.add(argument)
      renderTools()
      ;(main.querySelector(`[data-action="favorite:${argument}"]`) || document.querySelector('#tool-list')).focus()
      break
    case 'select-files': chooseFiles('task'); break
    case 'use-files': {
      const chosen = [...dialog.querySelectorAll('[name="sample-file"]:checked')].map(input => input.value)
      if (chosen.length < tasks[task.key].min) {
        dialog.querySelector('#picker-error').textContent = task.key === 'merge' ? 'Choose at least two sample PDFs.' : 'Choose a sample PDF.'
        return
      }
      task.files = [...task.files.filter(id => chosen.includes(id)), ...chosen.filter(id => !task.files.includes(id))]
      task.state = 'configure'
      dialog.close()
      refreshStage()
      break
    }
    case 'file-up':
    case 'file-down': {
      const index = Number(argument)
      const next = index + (action === 'file-up' ? -1 : 1)
      ;[task.files[index], task.files[next]] = [task.files[next], task.files[index]]
      refreshControl(action + ':' + next, (action === 'file-up' ? 'file-down:' : 'file-up:') + next)
      break
    }
    case 'process': process(); break
    case 'cancel': cancel(); refreshStage(); break
    case 'configure': task.state = 'configure'; refreshStage(); break
    case 'preview-result':
      showDialog('Result preview', `<p>${escape(outputName(task))} · ${escape(resultSummary(task))}</p>
        <div class="task-side">${sheet('Atlas field notes', 'Synthetic output for design review')}</div>
        <div class="actions">${button('Save a copy', 'save-result', 'primary')}</div>`); break
    case 'save-result': save('task'); break
    case 'start-another': view.task = initialTask(route); refreshStage(); break
    case 'save-document': save('document'); break
    case 'mode':
      doc.mode = argument
      doc.panel = ''
      refreshControl(control.dataset.action)
      break
    case 'panel':
      doc.panel = doc.panel === argument ? '' : argument
      render()
      ;(main.querySelector('.document-panel input') || main.querySelector(`[data-action="panel:${argument}"]`)).focus()
      break
    case 'add-note': {
      const input = document.querySelector('#note-text')
      if (!input.value.trim()) { input.focus(); return }
      remember(doc)
      doc.note = input.value.trim()
      doc.panel = ''
      refreshControl('panel:note')
      announce('Note added to the preview.')
      break
    }
    case 'bold': remember(doc); doc.bold = !doc.bold; refreshControl('bold'); break
    case 'page': doc.page = Number(argument); refreshControl(control.dataset.action); break
    case 'go-page':
      doc.page += Number(argument)
      refreshControl(control.dataset.action, 'go-page:' + -Number(argument))
      break
    case 'zoom':
      doc.zoom += Number(argument)
      refreshControl(control.dataset.action, 'zoom:' + -Number(argument))
      break
    case 'move-page': {
      remember(doc)
      const next = doc.page + Number(argument)
      ;[doc.order[doc.page], doc.order[next]] = [doc.order[next], doc.order[doc.page]]
      doc.page = next
      refreshControl(control.dataset.action, 'page:' + next)
      announce(`Moved to page ${next + 1}.`)
      break
    }
    case 'rotate':
      remember(doc)
      doc.order[doc.page].rotation = (doc.order[doc.page].rotation + 90) % 360
      refreshControl('rotate')
      break
    case 'undo':
    case 'redo': {
      const from = action === 'undo' ? doc.history : doc.future
      const to = action === 'undo' ? doc.future : doc.history
      if (from.length) {
        to.push(snapshot(doc))
        Object.assign(doc, from.pop())
      }
      refreshControl(action, action === 'undo' ? 'redo' : 'undo')
      break
    }
  }
})

document.addEventListener('submit', event => {
  if (event.target.id !== 'save-form') return
  event.preventDefault()
  const form = new FormData(event.target)
  const name = form.get('name').trim()
  const destination = form.get('destination')
  const taskSave = event.target.dataset.mode === 'task'
  const originals = taskSave ? view.task.files.map(id => samples[id].name) : [documents.get(view.document).name]
  if (!name || /[<>:"/\\|?*]/.test(name) || originals.some(source => source.toLowerCase() === name.toLowerCase())) {
    dialog.querySelector('#save-error').textContent = 'Enter a valid name different from the original file.'
    event.target.elements.name.setAttribute('aria-invalid', 'true')
    event.target.elements.name.setAttribute('aria-describedby', 'save-error')
    return
  }
  if (!taskSave) {
    showDialog('Save preview complete', `<p>${escape(name)} · ${escape(destination)}</p><p>No file was written.</p>
      <div class="actions">${button('Back to document', 'close-dialog', 'primary')}</div>`)
    return
  }
  Object.assign(view.task, { state: 'saved', destination, savedName: name })
  view.task.job.label = 'Save preview complete'
  dialog.close()
  refreshStage()
})

dialog.addEventListener('input', event => {
  if (event.target.name !== 'name') return
  dialog.querySelector('#save-error').textContent = ''
  event.target.removeAttribute('aria-invalid')
  event.target.removeAttribute('aria-describedby')
})

main.addEventListener('input', event => {
  const input = event.target
  const task = view.task
  if (input.id === 'tool-search') { view.toolQuery = input.value; renderTools() }
  if (input.id === 'target-size') task.size = input.value
  if (input.id === 'doc-search') {
    const doc = documents.get(view.document)
    const query = input.value.trim().toLowerCase()
    const text = `${doc.title} ${doc.description} ${doc.note}`.toLowerCase()
    document.querySelector('#find-status').textContent = query ? (text.includes(query) ? 'Found in sample document' : 'No matches') : ''
  }
  if (input.dataset.edit) {
    const doc = documents.get(view.document)
    if (!input.dataset.editing) {
      remember(doc)
      input.dataset.editing = 'true'
      main.querySelector('[data-action="undo"]').disabled = false
      main.querySelector('[data-action="redo"]').disabled = true
    }
    doc[input.dataset.edit] = input.textContent
  }
})

main.addEventListener('focusout', event => {
  if (event.target.dataset.edit) delete event.target.dataset.editing
})

main.addEventListener('change', event => {
  const input = event.target
  const task = view.task
  if (input.id === 'tool-group') { view.group = input.value; renderTools() }
  if (input.id === 'tool-list') { view.list = input.value; renderTools() }
  if (input.name === 'compression') task.compression = input.value
  if (input.id === 'format') task.format = input.value
  if (input.id === 'language') task.language = input.value
  if (input.id === 'ocr-output') task.ocrOutput = input.value
  if (input.id === 'alignment') {
    const doc = documents.get(view.document)
    remember(doc)
    doc.alignment = input.value
    render()
    main.querySelector('#alignment').focus()
  }
})
main.addEventListener('toggle', event => {
  if (event.target.tagName === 'DETAILS' && view.task) view.task.advanced = event.target.open
}, true)

dialog.addEventListener('close', () => {
  if (focusReturn?.isConnected) focusReturn.focus()
})
document.querySelector('#theme').addEventListener('click', event => {
  const dark = document.documentElement.dataset.theme !== 'dark'
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  event.currentTarget.textContent = dark ? 'Light mode' : 'Dark mode'
})
document.addEventListener('keydown', event => {
  if (event.ctrlKey && event.key.toLowerCase() === 'o') {
    event.preventDefault()
    chooseFiles('open')
  } else if (event.ctrlKey && event.key.toLowerCase() === 'f' && route === 'studio' && view.document && !dialog.open) {
    event.preventDefault()
    documents.get(view.document).panel = 'find'
    render()
    main.querySelector('#doc-search').focus()
  }
})
window.addEventListener('hashchange', routeChange)
routeChange()
