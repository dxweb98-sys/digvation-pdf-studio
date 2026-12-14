const catalog = window.studioToolCatalog
const byId = id => document.getElementById(id)
const groups = [...new Set(catalog.map(tool => tool.group))]
const favorites = new Set()
const recent = []
let category = 'All categories'
let list = 'Catalog'
let returnFocus

function element(tag, text, className) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  if (className) node.className = className
  return node
}

function button(text, action, className) {
  const node = element('button', text, className)
  node.type = 'button'
  node.addEventListener('click', action)
  return node
}

const statusLabels = {
  PLANNED: 'Planned',
  BLOCKED: 'Security gate pending',
  IMPLEMENTED: 'Implementation in progress',
  VALIDATED: 'Validated for recorded scope',
}

for (const name of ['All categories', ...groups]) {
  const control = button(name, () => {
    category = name
    for (const sibling of byId('categories').children) {
      sibling.setAttribute('aria-pressed', String(sibling === control))
    }
    renderCatalog()
  })
  control.setAttribute('aria-pressed', String(name === category))
  byId('categories').append(control)
}

function makeCard(tool) {
  const card = element('article', undefined, 'tool-card')
  const title = element('div', undefined, 'card-title')
  const heading = element('h3')
  const open = button(tool.name, () => showTool(tool, open), 'tool-open')
  heading.append(open)
  const favorite = button('', () => {
    if (favorites.has(tool.id)) favorites.delete(tool.id)
    else favorites.add(tool.id)
    if (list === 'Favorites' && !favorites.has(tool.id)) {
      renderCatalog()
      document.querySelector('[data-list="Favorites"]').focus()
    } else updateFavorite()
  }, 'favorite')
  function updateFavorite() {
    const selected = favorites.has(tool.id)
    favorite.textContent = selected ? '★' : '☆'
    favorite.setAttribute('aria-label', `Favorite ${tool.name}`)
    favorite.setAttribute('aria-pressed', String(selected))
  }
  updateFavorite()
  title.append(heading, favorite)
  const status = element('span', statusLabels[tool.status], 'tool-status')
  status.dataset.status = tool.status
  card.append(title, element('p', tool.description), status)
  return card
}

function renderCatalog() {
  const query = byId('search').value.trim().toLowerCase()
  const source = list === 'Recent tools'
    ? recent.map(id => catalog.find(tool => tool.id === id))
    : catalog
  const matching = source.filter(tool =>
    (list !== 'Favorites' || favorites.has(tool.id)) &&
    (category === 'All categories' || category === tool.group) &&
    `${tool.name} ${tool.group} ${tool.description}`.toLowerCase().includes(query),
  )
  const container = byId('tool-results')
  container.replaceChildren()
  byId('results-count').textContent = `${matching.length} ${matching.length === 1 ? 'tool' : 'tools'}`
  if (!matching.length) {
    const message = query ? 'No tools match the current search and filters.'
      : list === 'Favorites' ? 'Favorite a tool to find it here.'
        : list === 'Recent tools' ? 'Open a tool preview to add it here.' : 'No tools match the current filters.'
    container.append(element('p', message, 'secondary-card'))
    return
  }
  const order = list === 'Recent tools' ? ['Recent tools'] : groups
  for (const group of order) {
    const members = list === 'Recent tools' ? matching : matching.filter(tool => tool.group === group)
    if (!members.length) continue
    const section = element('section', undefined, 'catalog-group')
    const cards = element('div', undefined, 'card-grid')
    cards.append(...members.map(makeCard))
    section.append(element('h2', group), cards)
    container.append(section)
  }
}

const configurations = {
  'Merge PDF': ['File order', ['As selected', 'Alphabetical']],
  'Split PDF': ['Split mode', ['Page ranges', 'Selected pages']],
  'Rotate pages': ['Rotation', ['90° clockwise', '180°', '90° counterclockwise']],
  'Resize pages': ['Paper size', ['A4', 'Letter', 'Custom']],
  'Target file size': ['Target size', ['1 MiB', '5 MiB', '10 MiB']],
  'Offline multilingual OCR': ['Recognition languages', ['English and Indonesian', 'English', 'Indonesian']],
  'PDF to PDF/A': ['Validation profile', ['PDF/A-2b']],
  'Certificate-based signing': ['Credential selection', ['Select certificate at signing review']],
}

const groupConfigurations = {
  Organize: ['Selection', ['All pages', 'Selected pages']],
  'Convert from PDF': ['Output quality', ['Document preset', 'Custom review']],
  'Convert to PDF': ['Page fitting', ['Fit content', 'Match source']],
  Optimization: ['Profile', ['Balanced', 'High quality', 'Preserve appearance']],
  'Editing and authoring': ['Apply to', ['Current page', 'Selected pages']],
  'Security and integrity': ['Review', ['Inspect and confirm']],
  'Document intelligence': ['Language', ['English and Indonesian', 'English', 'Indonesian']],
  Automation: ['Processing order', ['As selected', 'One operation at a time']],
  'PDF Studio': ['Active view', ['Project editor', 'Review workspace']],
}

const jobMessages = {
  Ready: 'Review inputs, configuration and destination before submitting.',
  Queued: 'Waiting for a compatible worker.',
  Running: 'Preview of page processing progress.',
  Canceled: 'The job stopped before publication. Completed batch outputs stay available.',
  Error: 'The selected sample is incompatible with the requested profile. The source is unchanged.',
  Complete: 'The validated derivative appears in the selected destination.',
}

function jobStatus(state) {
  const panel = element('div', undefined, 'job-status')
  panel.dataset.state = state
  panel.setAttribute('role', 'status')
  panel.append(element('strong', state), element('p', jobMessages[state]))
  if (state === 'Running') {
    const progress = element('progress')
    progress.max = 100
    progress.value = 42
    progress.setAttribute('aria-label', 'Illustrative progress')
    panel.append(progress, button('Cancel preview state', () => panel.replaceWith(jobStatus('Canceled'))))
  }
  return panel
}

function showTool(tool, trigger) {
  returnFocus = trigger
  const existing = recent.indexOf(tool.id)
  if (existing !== -1) recent.splice(existing, 1)
  recent.unshift(tool.id)
  byId('workflow-title').textContent = tool.name
  const body = byId('workflow-body')
  body.replaceChildren()
  const input = element('section')
  const samples = element('div', undefined, 'drop-preview')
  samples.append(
    element('strong', 'File selection'),
    element('p', 'The production design reserves this area for selecting or dropping local files.'),
    button('Use sample files', () => {
      const entries = element('ul', undefined, 'sample-list')
      entries.append(element('li', 'Atrium report.pdf · sample'), element('li', 'Appendix.pdf · sample'))
      samples.replaceChildren(entries)
    }),
  )
  input.append(element('h3', 'Inputs'), samples)

  const config = element('section')
  const [labelText, choices] = configurations[tool.name] ?? groupConfigurations[tool.group]
  const configLabel = element('label', labelText)
  configLabel.htmlFor = 'tool-option'
  const choice = element('select')
  choice.id = 'tool-option'
  for (const value of choices) choice.append(element('option', value))
  config.append(element('h3', 'Configuration'), configLabel, choice)

  const preview = element('section')
  const comparison = element('div', undefined, 'compare-preview')
  for (const [label, file] of [['Source', 'Atrium report.pdf'], ['Expected output', 'New derivative']]) {
    const block = element('div', file)
    block.prepend(element('span', label))
    comparison.append(block)
  }
  preview.append(element('h3', 'Review'), comparison, element('p', 'Source files remain read-only.', 'muted'))

  const destination = element('section')
  const where = element('p', 'No destination selected.')
  destination.append(element('h3', 'Destination'), where, button('Use example destination', () => {
    where.textContent = 'Documents / Studio exports · example only'
  }))

  const job = element('section')
  const stateLabel = element('label', 'Example job state')
  stateLabel.htmlFor = 'job-state'
  const states = element('select')
  states.id = 'job-state'
  for (const name of Object.keys(jobMessages)) states.append(element('option', name))
  const live = element('div')
  const update = () => live.replaceChildren(jobStatus(states.value))
  states.addEventListener('change', update)
  update()
  job.append(element('h3', 'Queue and result'), stateLabel, states, live)
  body.append(input, config, preview, destination, job)
  byId('workflow').showModal()
  byId('workflow-title').focus()
}

const descriptions = {
  Home: 'Resume a project or choose a task.',
  'All Tools': 'Find a tool and preview its workflow with sample files.',
  'PDF Studio': 'A dedicated workspace for professional authoring and review.',
  'Recent Files': 'Return to recently opened sources and authored projects.',
  Workflows: 'Review a sequential processing recipe before submitting files.',
  'Processing Queue': 'Review examples of progress, cancellation and completion.',
  Settings: 'Review local application preferences.',
}

function showView(name, navigate) {
  for (const control of document.querySelectorAll('[data-view]')) {
    if (control.dataset.view === name) control.setAttribute('aria-current', 'page')
    else control.removeAttribute('aria-current')
  }
  byId('view-title').textContent = name
  byId('view-description').textContent = descriptions[name]
  const alternate = byId('secondary-view')
  byId('catalog').hidden = name !== 'All Tools'
  alternate.hidden = name === 'All Tools'
  if (name === 'All Tools') renderCatalog()
  else {
    const content = element('div', undefined, 'secondary-card')
    if (name === 'PDF Studio') {
      content.append(element('h2', 'Studio design'), element('p', 'Typography, paragraph reflow, object selection and PDF review stay in Studio.'))
      const link = element('a', 'Open the existing PDF Studio prototype')
      link.href = 'index.html'
      content.append(link)
    } else if (name === 'Workflows') {
      const steps = element('ol')
      for (const step of ['Merge PDF', 'Compress PDF', 'Verify and save derivative']) steps.append(element('li', step))
      content.append(element('h2', 'Example recipe'), steps)
    } else if (name === 'Processing Queue') {
      content.append(element('h2', 'Example processing job'), jobStatus('Running'))
    } else if (name === 'Settings') {
      content.append(element('h2', 'Appearance'), button('Switch preview theme', toggleTheme))
    } else if (name === 'Recent Files') {
      content.append(element('h2', 'No documents opened'), element('p', 'This preview keeps the file list empty. Tool workflows offer synthetic samples.'))
    } else {
      content.append(element('h2', 'Choose a tool'), button('Browse All Tools', () => showView('All Tools', true)))
    }
    alternate.replaceChildren(content)
  }
  if (navigate) byId('view-title').focus()
}

function toggleTheme() {
  const root = document.documentElement
  const dark = root.dataset.dsMode !== 'dark'
  root.dataset.dsMode = dark ? 'dark' : 'light'
  byId('theme').textContent = dark ? 'Light mode' : 'Dark mode'
}

for (const control of document.querySelectorAll('[data-view]')) {
  control.addEventListener('click', () => showView(control.dataset.view, true))
}
for (const control of document.querySelectorAll('[data-list]')) {
  control.addEventListener('click', () => {
    list = control.dataset.list
    for (const sibling of document.querySelectorAll('[data-list]')) {
      sibling.setAttribute('aria-pressed', String(sibling === control))
    }
    renderCatalog()
  })
}
byId('search').addEventListener('input', renderCatalog)
byId('theme').addEventListener('click', toggleTheme)
byId('close-workflow').addEventListener('click', () => byId('workflow').close())
byId('workflow').addEventListener('close', () => returnFocus?.focus())
renderCatalog()
