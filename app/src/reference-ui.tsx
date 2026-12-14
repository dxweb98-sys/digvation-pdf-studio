import { useState, type ReactNode } from 'react'
import digvationLogo from './assets/digvation-logo.png'
import { Icon, type IconName } from './icons'
import { feature, features, featureActions, popularFeatures, type Feature, type FeatureEntry, type Tone } from './feature-registry'
import { Button, EmptyState, FilterButton, IconTile } from './design-components'
import './reference.css'

export { Icon, type IconName }
const directories = ['home', 'tools', 'studio', 'activity'] as const
type Directory = typeof directories[number]
export type Route = Directory | 'results' | { tool: Feature; grouped?: boolean }
const navigation = { home: 'Home', tools: 'All Tools', studio: 'Studio', activity: 'Activity' }

const groups = [
  { category: 'Organize', title: 'Organize PDF', icon: 'folder', tone: 'red', ids: ['PT-010', 'PT-011', 'PT-012', 'PT-013'] },
  { category: 'Convert', title: 'Convert from PDF', icon: 'convert', tone: 'green', ids: ['PT-022', 'PT-023', 'PT-024', 'PT-025'], vertical: true },
  { category: 'Optimize', title: 'Optimize PDF', icon: 'compress', tone: 'blue', ids: ['PT-042', 'PT-045', 'PT-019', 'PT-048'] },
  { category: 'Edit', title: 'Edit PDF', icon: 'edit', tone: 'purple', ids: ['PT-087'] },
  { category: 'Security', title: 'PDF security', icon: 'security', tone: 'blue', ids: ['PT-063', 'PT-067'] },
  { category: 'OCR', title: 'Recognize text', icon: 'ocr', tone: 'teal', ids: ['PT-071'] },
] satisfies { category: string; title: string; icon: IconName; tone: Tone; ids: string[]; vertical?: boolean }[]

const categoryIcons: [string, IconName][] = [
  ['All Tools', 'tools'], ['Organize', 'studio'], ['Convert', 'convert'], ['Optimize', 'compress'],
  ['Edit', 'edit'], ['Security', 'security'], ['OCR', 'ocr'], ['More', 'more'],
]
const moreCategories = ['Workspace', 'Automation', 'Optional AI']

type Recent = { id: string; title: string }
type Selection = { route: Route; select: (route: Route) => void }

export function ReferenceHeader({ route, select, theme, toggleTheme, search, setSearch }: Selection & {
  theme: string; toggleTheme: () => void; search: string; setSearch: (text: string) => void
}) {
  const section = typeof route === 'object' ? 'tools' : route === 'results' ? 'activity' : route
  return <header className="reference-header">
    <button className="brand" aria-label="Digvation PDF Studio home" onClick={() => select('home')}>
      <img src={digvationLogo} alt="Digvation" /><i /><b>PDF Studio</b>
    </button>
    <nav aria-label="Workspace">{directories.map(name => <button key={name} onClick={() => select(name)}
      className={'navitem' + (section === name ? ' active' : '')} aria-current={section === name ? 'page' : undefined}>
      <Icon name={name} />{navigation[name]}
    </button>)}</nav>
    <div className="headright">
      <label className="search"><Icon name="search" size={18} />
        <input id="studio-global-search" type="search" aria-label="Search tools and drafts" maxLength={120}
          placeholder="Search tools, documents, or features…" value={search}
          onChange={event => { setSearch(event.target.value); select('tools') }} /><kbd>Ctrl + K</kbd>
      </label>
      <button className="theme" onClick={toggleTheme} aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
        <Icon name={theme === 'dark' ? 'moon' : 'sun'} size={22} />
      </button>
    </div>
  </header>
}

function ToolCard({ card, select, vertical, grouped, description }: {
  card: Feature; select: Selection['select']; vertical?: boolean; grouped?: boolean; description?: string
}) {
  const { view, actions } = featureActions(card.entry)
  const open = () => {
    if (view === 'Studio' || view === 'Activity' || view === 'Results') {
      select(card.entry === 'studio' ? 'studio' : card.entry === 'activity' ? 'activity' : 'results')
      return
    }
    select({ tool: card, grouped })
  }
  return <button className={'toolcard' + (vertical ? ' vertical' : '')} onClick={open} title={actions[0]} data-capability={card.id}>
    <IconTile icon={card.icon} tone={card.tone} /><div><h3>{grouped ? card.group?.title : card.title}</h3>
      <p>{description ?? (grouped ? card.group?.description : card.description)}</p></div>
  </button>
}

function GroupHeading({ title, icon, action, label = 'View all' }: {
  title: string; icon: ReactNode; action?: () => void; label?: string
}) {
  return <div className="grouphead"><h2>{icon}{title}</h2>{action && <button className="reference-link" onClick={action}>
    {label}<Icon name="arrow" size={16} />
  </button>}</div>
}

function RecentCards({ recent, open }: { recent: Recent[]; open: (id: string) => void }) {
  const draft = feature('PT-003')
  return recent.length ? <div className="recentgrid">{recent.map(item => <button className="recent" key={item.id} onClick={() => open(item.id)}>
    <IconTile icon={draft.icon} tone={draft.tone} size="file" /><div><b>{item.title}</b><p>Local draft</p></div>
  </button>)}</div> : <div className="reference-empty"><p>Documents you work on will appear here.</p></div>
}

export function Home({ select, recent, open, create }: { select: Selection['select']; recent: Recent[]; open: (id: string) => void; create: () => void }) {
  return <main className="reference-main">
    <div className="hero"><div><div className="eyebrow">DIGVATION PDF STUDIO</div>
      <h1>Everything PDF.<br /><span>In one place.</span></h1>
      <p>Open, create, convert, and organize your documents.<br />All the tools you need, right on your device.</p>
      <div className="actions">
        <Button disabled title="PDF import is unavailable in this build."><Icon name="folder" size={18} />Open PDF</Button>
        <Button primary onClick={create} title="Start an editable draft. PDF export is unavailable in this build."><Icon name="plus" size={18} />Create PDF</Button>
      </div>
      <small className="availability-text">PDF import and export are unavailable in this build.</small>
    </div><div className="heroart" aria-hidden="true"><div className="artback" /><div className="artpaper"><div className="pdf-tag">PDF</div>
      <div className="artlines" /><div className="artlines short" /><div className="artlines" /><div className="artchart"><i /><i /><i /><i /></div></div>
      <div className="artsmall"><Icon name="check" size={24} /></div></div></div>
    <GroupHeading title="Popular tools" icon={<IconTile icon="star" tone="gold" size="group" />} action={() => select('tools')} label="View all tools" />
    <div className="toolgrid six">{popularFeatures.map(card => <ToolCard key={card.id} card={card} select={select} vertical
      description={card.id === 'PT-010' ? 'Combine PDFs into one' : card.id === 'PT-042' ? 'Make PDF files smaller' : undefined} />)}</div>
    <section className="group">
      <GroupHeading title="Recent files" icon={<Icon name="activity" size={22} />} />
      <RecentCards recent={recent} open={open} />
    </section>
  </main>
}

export function ToolCatalog({ select, query, recent, open }: { select: Selection['select']; query: string; recent: Recent[]; open: (id: string) => void }) {
  const [category, setCategory] = useState('All Tools')
  const filter = query.trim().toLowerCase()
  const searchMatches = features.filter(card => [card.title, card.name, card.description, card.group?.title]
    .some(value => value?.toLowerCase().includes(filter)))
  const matchedDrafts = recent.filter(item => item.title.toLowerCase().includes(filter))
  return <main className="reference-main">
    <div className="intro compact"><div><h1>All Tools</h1><p>Explore 80+ tools to work with your PDFs.</p></div>
      <select className="btn category-select" aria-label="Tool category" value={category} onChange={event => setCategory(event.target.value)}>
        {categoryIcons.map(([name]) => <option key={name} value={name}>{name === 'All Tools' ? 'All categories' : name}</option>)}
      </select></div>
    <nav className="pills catalog-filters" aria-label="Tool categories">{categoryIcons.map(([name, icon]) =>
      <FilterButton key={name} active={category === name} onClick={() => setCategory(name)}>
        <Icon name={icon} size={16} />{name}
      </FilterButton>)}</nav>
    {filter ? <>
      {matchedDrafts.length > 0 && <section className="group"><GroupHeading title="Drafts" icon={<Icon name="file" />} /><RecentCards recent={matchedDrafts} open={open} /></section>}
      <section className="group"><GroupHeading title="Matching tools" icon={<Icon name="search" />} />
        {searchMatches.length ? <div className="toolgrid">{searchMatches.map(card => <ToolCard key={card.id} card={card} select={select}
          grouped={Boolean(card.group?.title.toLowerCase() === filter)} />)}</div>
          : <p>No tools match your search.</p>}</section>
    </> : category === 'More' ? <div className="toolgrid">{features.filter(card => moreCategories.includes(card.category))
      .map(card => <ToolCard key={card.id} card={card} select={select} />)}</div>
      : groups.filter(group => category === 'All Tools' ? ['Organize', 'Convert', 'Optimize'].includes(group.category) : group.category === category)
        .map(group => <section className="group" key={group.title}>
          <GroupHeading title={group.title} icon={<IconTile icon={group.icon} tone={group.tone} size="group" />}
            action={category === 'All Tools' ? () => setCategory(group.category) : undefined} />
          <div className="toolgrid">{group.ids.map(feature).map(card => <ToolCard key={card.id} card={card} select={select}
            grouped={Boolean(card.group)} vertical={group.vertical} />)}
          {category !== 'All Tools' && features.filter(card => card.category === category && !group.ids.includes(card.id))
            .map(card => <ToolCard key={card.id} card={card} select={select} vertical={group.vertical} />)}</div>
        </section>)}
  </main>
}

const options: Partial<Record<FeatureEntry, { title: string; items: [string, string?][]; action: string; format?: string }>> = {
  merge: { title: 'Merge options', items: [['Keep original size'], ['A4 (Standard)'], ['Fit to same size']], action: 'Merge PDF' },
  compress: { title: 'Compression level', items: [['Extreme', 'Smallest size, lower image quality'], ['Recommended', 'Balanced quality and file size'], ['Low', 'Higher quality, larger file size']], action: 'Compress PDF' },
  word: { title: 'Conversion options', items: [['Editable text', 'Preserve text and document structure where supported'], ['Plain text', 'Export without page formatting']], action: 'Convert to Word', format: 'Word document (.docx)' },
  excel: { title: 'Conversion options', items: [['Excel workbook (.xlsx)', 'Extract recognized tables']], action: 'Convert to Excel', format: 'Excel workbook (.xlsx)' },
  slides: { title: 'Conversion options', items: [['PowerPoint presentation (.pptx)']], action: 'Convert to PowerPoint', format: 'PowerPoint presentation (.pptx)' },
  images: { title: 'Conversion options', items: [['JPG'], ['PNG'], ['TIFF']], action: 'Convert to image', format: 'JPEG image (.jpg)' },
  ocr: { title: 'Recognition options', items: [['Searchable PDF', 'Keep page appearance and add a text layer'], ['Extract text', 'Save recognized text separately']], action: 'Run OCR' },
}

export function ToolPage({ card, grouped, select }: { card: Feature; grouped?: boolean; select: Selection['select'] }) {
  const title = grouped && card.group ? card.group.title : card.title
  const description = grouped && card.group ? card.group.description : card.description
  const controls = options[card.entry]
  const isMerge = card.entry === 'merge'
  const isCompress = card.entry === 'compress'
  const isOcr = card.entry === 'ocr'
  const outputFormat = controls?.format
  const switchLabel = isMerge ? 'Add page numbers' : isOcr ? 'Auto-rotate pages' : card.entry === 'word' ? 'Preserve images' : ''
  return <main className="reference-main">
    <div className="breadcrumb"><button className="reference-link" onClick={() => select('tools')}><Icon name="back" size={16} />All Tools</button><span>/</span>{title}</div>
    <div className="opbar"><div className="opheading"><IconTile icon={card.icon} tone={card.tone} size="workflow" /><div><h1>{title}</h1><p>{description}</p></div></div>
      {(isMerge || isCompress || isOcr) && <div className="actions">
        <Button disabled><Icon name={isMerge ? 'plus' : 'folder'} size={18} />{isMerge ? 'Add files' : 'Change file'}</Button>
        {isMerge && <Button disabled><Icon name="remove" size={18} />Clear all</Button>}
      </div>}</div>
    {!controls ? <section className="reference-empty"><p>{card.status === 'BLOCKED'
      ? 'This tool is unavailable in this build.' : 'This capability is planned for a future build.'}</p></section> : <>
    <div className="workgrid">
      <section className="workpanel">
        {(isMerge || isCompress || isOcr) && <div className="panelhead"><h2>{isMerge ? 'Selected files' : isOcr ? 'Selected document' : 'Selected file'}</h2><span>0 files</span></div>}
        <div className={'bigdrop unavailable-drop' + (isMerge || isCompress || isOcr ? ' compact-drop' : '')}>
        <EmptyState icon="upload" tone={card.tone} title="No files selected" description="This tool is unavailable in this build.">
          <Button primary disabled><Icon name="folder" size={18} />Choose files</Button>
        </EmptyState>
      </div></section>
      <aside className="tool-options"><h2>{controls.title}</h2>
        {isMerge && <p>Page size</p>}
        {isOcr && <><label htmlFor="ocr-review-language">Document language</label><select id="ocr-review-language" className="field" disabled><option>English + Indonesian</option></select>
          <label htmlFor="ocr-review-pages">Pages</label><select id="ocr-review-pages" className="field" disabled><option>All pages</option></select></>}
        {outputFormat && <><label htmlFor="output-format">Output format</label><select id="output-format" className="field" disabled><option>{outputFormat}</option></select></>}
        {controls.items.map(([label, desc], index) => <label key={label} className="radio">
          <input type="radio" disabled checked={index === (isCompress ? 1 : 0)} readOnly />
          <span><b>{label}</b>{desc && <p>{desc}</p>}</span>
        </label>)}
        {switchLabel && <><hr /><div className="switchrow"><b>{switchLabel}</b><span aria-label={switchLabel} role="switch"
          aria-disabled="true" aria-checked={!isMerge} className={'switch disabled-switch' + (!isMerge ? ' on' : '')} /></div></>}
        {isCompress && <><hr /><b>Advanced settings</b></>}
      </aside>
    </div>
    <div className="jobfooter"><div>No files selected<small>Original files stay unchanged.</small></div><Button primary disabled>
      <Icon name={card.icon} size={18} />{controls.action}
    </Button></div></>}
  </main>
}

export function Activity({ select, results }: { select: Selection['select']; results?: boolean }) {
  const [filter, setFilter] = useState('All tasks')
  if (results) return <main className="reference-main">
    <div className="breadcrumb"><button className="reference-link" onClick={() => select('activity')}><Icon name="back" size={16} />Activity</button><span>/</span>Results</div>
    <section className="result"><IconTile icon={feature('PT-086').icon} tone={feature('PT-086').tone} size="workflow" />
      <h1>No results yet</h1><p>Completed tasks and their files will appear here.</p>
      <Button onClick={() => select('tools')}>Back to All Tools <Icon name="arrow" size={16} /></Button>
    </section>
  </main>
  return <main className="reference-main">
    <div className="intro compact"><div><h1>Activity</h1><p>View recent tasks and document processing.</p></div>
      <Button onClick={() => select('results')}>View results</Button></div>
    <nav className="pills" aria-label="Task statuses">{['All tasks', 'Processing', 'Completed', 'Failed'].map(name => <FilterButton key={name}
      active={name === filter} onClick={() => setFilter(name)}>{name}</FilterButton>)}</nav>
    <div className="activity" role="table" aria-label="Document activity">
      <div className="arow tablehead" role="row">{['Task', 'Status', 'Started', 'Output size'].map(label => <span key={label} role="columnheader">{label}</span>)}</div>
      <div className="arow activity-empty" role="row"><p role="cell">{filter === 'All tasks' ? 'No document processing tasks yet.' : `No ${filter.toLowerCase()} tasks.`}</p></div>
    </div>
  </main>
}
