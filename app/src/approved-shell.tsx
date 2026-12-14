import { isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, FilterButton } from './design-components'
import { feature } from './feature-registry'
import { StudioIcon } from './fluent-icons'
import type { Route } from './reference-ui'

const assets = import.meta.glob<string>('./assets/approved/*.png', { eager: true, import: 'default', query: '?url' })
function graphic(name: string) { return assets[`./assets/approved/${name}.png`] }

export type Theme = 'light' | 'dark'
function ChromeIcon({ theme, index }: { theme: Theme; index: number }) {
  return <svg width="20" height="20" viewBox={`${index * 40} 0 40 40`} aria-hidden="true" focusable="false">
    <image href={graphic(`fluent-chrome-${theme}`)} width="440" height="40" />
  </svg>
}
type Recent = { id: string; title: string; size: number }
type SelectRoute = (route: Route) => void

export function ShellDialog({ title, children, dismiss, closeLabel = 'Close' }: {
  title: string; children: ReactNode; dismiss: () => void; closeLabel?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { dialog.current?.showModal() }, [])
  return <dialog ref={dialog} className="approved-dialog" aria-label={title} onClose={dismiss}>
    <h2>{title}</h2>{children}
    <form method="dialog" className="dialog-actions"><Button type="submit">{closeLabel}</Button></form>
  </dialog>
}

export function ApprovedHeader({ route, select, theme, toggleTheme, close, report, legacySearch }: {
  route: Route; select: SelectRoute; theme: Theme; toggleTheme: () => void; close: () => void; report: (status: string) => void
  legacySearch: { query: string; setQuery: (value: string) => void }
}) {
  const [settings, setSettings] = useState(false)
  const native = isTauri()
  function windowAction(action: 'minimize' | 'toggleMaximize') {
    if (native) void getCurrentWindow()[action]().catch(() => report('The window could not be changed.'))
  }
  return <header className="approved-header">
    <button className="approved-brand" aria-label="Digvation PDF Studio home" onClick={() => select('home')}>
      <img src={graphic(`lockup-${theme}`)} alt="Digvation" width="132" height="36" /><span>PDF Studio</span>
    </button>
    <nav className="approved-nav" aria-label="Workspace">
      <button aria-current={route === 'home' ? 'page' : undefined} onClick={() => select('home')}><ChromeIcon theme={theme} index={route === 'home' ? 0 : 2} />Home</button>
      <button aria-current={route === 'studio' ? 'page' : undefined} onClick={() => select('studio')}><ChromeIcon theme={theme} index={route === 'studio' ? 3 : 1} />Studio</button>
    </nav>
    <div className="titlebar-drag" data-tauri-drag-region />
    {route !== 'home' && route !== 'studio' && <label className="legacy-shell-search">
      <StudioIcon name="Find" size={18} />
      <input id="studio-global-search" type="search" aria-label="Search tools and drafts" maxLength={120}
        placeholder="Search tools, documents, or features…" value={legacySearch.query}
        onChange={event => { legacySearch.setQuery(event.target.value); select('tools') }} />
    </label>}
    <div className="approved-window-actions">
      <button className="shell-theme" aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'} onClick={toggleTheme}>
        <ChromeIcon theme={theme} index={4} />
      </button>
      <button className="shell-settings" aria-label="Settings" onClick={() => setSettings(true)}><ChromeIcon theme={theme} index={5} /></button>
      <div className="system-buttons" aria-label="Window controls">
        <button aria-label="Minimize window" disabled={!native} onClick={() => windowAction('minimize')}><ChromeIcon theme={theme} index={6} /></button>
        <button aria-label="Maximize or restore window" disabled={!native} onClick={() => windowAction('toggleMaximize')}><ChromeIcon theme={theme} index={7} /></button>
        <button aria-label="Close window" disabled={!native} onClick={close}><ChromeIcon theme={theme} index={8} /></button>
      </div>
    </div>
    {settings && <ShellDialog title="Settings" dismiss={() => setSettings(false)}>
      <p>Theme</p><Button onClick={toggleTheme}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</Button>
      <nav className="settings-destinations" aria-label="Other workspaces">
        <Button onClick={() => { setSettings(false); select('tools') }}>All Tools</Button>
        <Button onClick={() => { setSettings(false); select('activity') }}>Activity</Button>
      </nav>
    </ShellDialog>}
  </header>
}

const categories = ['All tools', 'Edit & organize', 'Convert', 'Optimize & protect'] as const
const cards = [
  ['Edit PDF', 'Edit text and add annotations', 'PT-087', 1],
  ['Create PDF', 'Start a blank document', 'PT-003', 1],
  ['Merge PDF', 'Combine PDFs in your chosen order', 'PT-010', 1],
  ['Split PDF', 'Separate pages into new PDFs', 'PT-011', 1],
  ['Compress PDF', 'Reduce file size for sharing', 'PT-042', 3],
  ['Organize PDF', 'Reorder, rotate or remove pages', 'PT-021', 1],
  ['PDF to Word', 'Export text and layouts to DOCX', 'PT-022', 2],
  ['Word to PDF', 'Save a Word document as PDF', 'PT-032', 2],
  ['PDF to Image', 'Export pages as image files', 'PT-025', 2],
  ['Image to PDF', 'Combine images into a PDF', 'PT-035', 2],
  ['OCR PDF', 'Make scanned text searchable', 'PT-071', 3],
  ['Protect PDF', 'Require a password to open the PDF', 'PT-063', 3],
] as const

export function ApprovedHome({ theme, query, setQuery, recent, select, open, create }: {
  theme: Theme; query: string; setQuery: (value: string) => void; recent: Recent[]; select: SelectRoute
  open: (id: string) => void; create: () => void
}) {
  const [category, setCategory] = useState(0)
  const search = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  const matches = ([title, description, , group]: typeof cards[number]) => {
    const words = `${title} ${description}`.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
    return (category === 0 || category === group) && search.every(term => words.some(word => word.startsWith(term)))
  }
  return <>
    <main className="approved-home">
      <section className="home-launch" aria-labelledby="home-start">
        <div className="home-launch-copy">
          <i aria-hidden="true" />
          <h1 id="home-start">Start with a document</h1>
          <p>Open a local PDF or create a new one.</p>
          <div className="home-launch-actions">
            <Button primary disabled title="PDF import is unavailable until the restricted worker passes SEC-01.">
              <ChromeIcon theme={theme} index={9} />Open PDF
            </Button>
            <Button onClick={create}><ChromeIcon theme={theme} index={10} />Create PDF</Button>
          </div>
        </div>
        <img className="home-folio" src={graphic(`home-folio-${theme}`)} alt="" width="464" height="220" />
      </section>
      <section className="home-tools" aria-labelledby="pdf-tools">
        <h2 id="pdf-tools">PDF tools</h2>
        <div className="home-tool-controls">
          <div className="home-filters" aria-label="Tool categories">{categories.map((name, index) =>
            <FilterButton key={name} active={index === category} onClick={() => setCategory(index)}>{name}</FilterButton>)}</div>
          <label className="home-tool-search"><StudioIcon name="Find" size={18} /><input id="approved-tool-search"
            aria-label="Search tools" type="search" value={query} maxLength={120} placeholder="Search tools"
            onChange={event => setQuery(event.target.value)} /></label>
        </div>
        <div className="home-tool-grid">{cards.map((card, index) => {
          if (!matches(card)) return null
          const [title, description, id] = card
          return <button className="home-tool-card" key={id} data-capability={id}
            onClick={() => id === 'PT-003' ? create() : select({ tool: feature(id) })}>
            <img src={graphic(`tile-${theme}-${index + 1}`)} alt="" width="40" height="40" />
            <span><strong>{title}</strong><small>{description}</small></span>
            <span className="home-card-chevron"><StudioIcon name="Chevron" size={17} /></span>
          </button>
        })}</div>
        {!cards.some(matches) && <p className="home-no-results" role="status">No matching tools.</p>}
      </section>
      <section className="home-recent" aria-labelledby="recent-documents">
        <h2 id="recent-documents">Recent documents</h2>
        <div className="recent-table">
          <table><thead><tr><th>File</th><th>Location</th><th>Last opened</th><th>Size</th></tr></thead>
            <tbody>{recent.slice(0, 3).map(draft => <tr key={draft.id}>
              <td><button onClick={() => open(draft.id)}><StudioIcon name="Draft" size={17} />{draft.title}</button></td>
              <td>Local workspace</td><td>—</td><td>{draft.size.toLocaleString()} B</td>
            </tr>)}</tbody>
          </table>
          {!recent.length && <p>No recent documents. Create a PDF to start a local draft.</p>}
        </div>
      </section>
    </main>
    <footer className="home-footer"><span><StudioIcon name="Protected" />Local workspace</span>
      <span>PDF import unavailable <span aria-hidden="true">·</span> <kbd>Ctrl+O</kbd> Open PDF</span></footer>
  </>
}
