import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { EditorState } from 'prosemirror-state'
import { WorkspaceAutosave, type SaveStatus } from './autosave'
import { Activity, ToolCatalog, ToolPage, type Route } from './reference-ui'
import { ApprovedHeader, ApprovedHome, ShellDialog, type Theme } from './approved-shell'
import { Button } from './design-components'
import { StudioIcon, type StudioIconName } from './fluent-icons'
import { StudioRibbon, studioModes, type StudioMode, type Zoom } from './studio-controls'
import { RichDraft, type RichDraftHandle } from './rich-draft'
import {
  findDraftMatches, moveDraftHistory, recordDraftEdit, updateWorkspace,
  MAX_DRAFTS, type Draft, type DraftHistory, type Workspace,
} from './workspace'
import './design-tokens.css'
import './studio.css'
import './approved-design.css'

function draftName(draft: Draft) {
  return draft.title.trim() || 'Untitled draft'
}

type Snapshot = { revision: number; workspace: Workspace }
const emptyWorkspace: Workspace = { drafts: [], active: null }
const emptyHistory: DraftHistory = { past: [], future: [] }
const saveMessages = {
  saved: 'Drafts saved on this device.',
  saving: 'Saving drafts…',
  failed: 'Drafts could not be saved.',
  conflict: 'Another window saved this workspace. Copy any unsaved text before reopening.',
}

function Studio({ initial }: { initial: Snapshot | null }) {
  const [workspace, dispatch] = useReducer(updateWorkspace, initial?.workspace ?? emptyWorkspace)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved')
  const lastQueued = useRef(workspace)
  const history = useRef(new Map<string, DraftHistory>())
  const editorSessions = useRef(new Map<string, EditorState>())
  const [undoable, setUndoable] = useState(false)
  const [redoable, setRedoable] = useState(false)
  const [showProperties, setShowProperties] = useState(true)
  const [showPages, setShowPages] = useState(true)
  const [mode, setMode] = useState<StudioMode>('Edit')
  const [zoom, setZoom] = useState<Zoom>(100)
  const [drawer, setDrawer] = useState<'import' | 'tools' | 'pages' | 'file' | 'publication' | null>(null)
  const [compactProperties, setCompactProperties] = useState(false)
  const [route, setRoute] = useState<Route>('home')
  const [globalSearch, setGlobalSearch] = useState('')
  const autosave = useMemo(() => initial && new WorkspaceAutosave(
    initial.revision,
    (revision, workspace) => invoke('save_workspace', { revision, workspace }),
    setSaveStatus,
  ), [initial])
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      return localStorage.getItem('studio.theme') === 'dark' ? 'dark' : 'light'
    } catch {
      return 'light'
    }
  })
  const [status, setStatus] = useState('')
  const [showFind, setShowFind] = useState(false)
  const [query, setQuery] = useState('')
  const [matchIndex, setMatchIndex] = useState(-1)
  const active = workspace.drafts.find(draft => draft.id === workspace.active)
  const activeHistory = active ? history.current.get(active.id) ?? emptyHistory : emptyHistory
  const matches = useMemo(() => findDraftMatches(active?.text ?? '', query), [active?.text, query])
  const closeDialog = useRef<HTMLDialogElement>(null)
  const closeTarget = useRef<Draft | null>(null)
  const newDraftButton = useRef<HTMLButtonElement>(null)
  const titleField = useRef<HTMLInputElement>(null)
  const draftTabs = useRef<HTMLElement>(null)
  const richEditor = useRef<RichDraftHandle>(null)
  const propertiesButton = useRef<HTMLButtonElement>(null)
  const restorePropertiesButton = useRef<HTMLButtonElement>(null)
  const restorePagesButton = useRef<HTMLButtonElement>(null)
  const findButton = useRef<HTMLButtonElement>(null)
  const findInput = useRef<HTMLInputElement>(null)
  const requestedDraft = useRef<string | null>(null)
  const focusToolSearch = useRef(false)

  useEffect(() => {
    if (!autosave || lastQueued.current === workspace) return
    lastQueued.current = workspace
    void autosave.submit(workspace)
  }, [autosave, workspace])

  useEffect(() => {
    if (active?.id && requestedDraft.current === active.id) {
      titleField.current?.focus()
      requestedDraft.current = null
    }
  }, [active?.id])

  useEffect(() => {
    const strip = draftTabs.current
    if (!strip || !active?.id || route !== 'studio') return
    const revealActive = () => {
      const selected = strip.querySelector('.draft-tab.current')
      if (!selected) return
      const viewport = strip.getBoundingClientRect()
      const tab = selected.getBoundingClientRect()
      if (tab.left < viewport.left) strip.scrollLeft += tab.left - viewport.left
      else if (tab.right > viewport.right) strip.scrollLeft += tab.right - viewport.right
    }
    const observer = new ResizeObserver(revealActive)
    observer.observe(strip)
    revealActive()
    return () => observer.disconnect()
  }, [active?.id, route])

  useEffect(() => {
    setMatchIndex(-1)
  }, [active?.id, active?.text, query])

  useEffect(() => {
    if (showFind && route === 'studio') findInput.current?.focus()
  }, [showFind, route])

  useEffect(() => {
    if (route === 'home' && focusToolSearch.current) {
      focusToolSearch.current = false
      document.getElementById('approved-tool-search')?.focus()
    }
  }, [route])

  useEffect(() => {
    function onFindShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey)) return
      if (event.key.toLowerCase() === 'o') {
        event.preventDefault()
        if (!closeDialog.current?.open && !drawer) setDrawer('import')
        return
      }
      if (closeDialog.current?.open || drawer) return
      if (event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (route === 'home') document.getElementById('approved-tool-search')?.focus()
        else if (route === 'studio') {
          focusToolSearch.current = true
          setRoute('home')
        } else document.getElementById('studio-global-search')?.focus()
        return
      }
      if (event.key.toLowerCase() !== 'f' || route !== 'studio' || !active) return
      event.preventDefault()
      setMode(value => value === 'Organize' ? 'Read' : value)
      setShowFind(true)
      findInput.current?.focus()
    }
    window.addEventListener('keydown', onFindShortcut)
    return () => window.removeEventListener('keydown', onFindShortcut)
  }, [active?.id, route, drawer])

  function selectMatch(step: number) {
    if (!matches.length) return
    const index = matchIndex < 0
      ? (step > 0 ? 0 : matches.length - 1)
      : (matchIndex + step + matches.length) % matches.length
    const match = matches[index]
    setMatchIndex(index)
    richEditor.current?.select(match.start, match.end)
  }

  function closeFind() {
    setShowFind(false)
    if (findButton.current?.getClientRects().length) findButton.current.focus()
    else document.querySelector<HTMLButtonElement>('.narrow-ribbon button:last-child')?.focus()
  }

  function createDraft() {
    if (workspace.drafts.length >= MAX_DRAFTS) {
      setRoute('studio')
      setStatus('Close a draft before creating another.')
      return
    }
    const id = crypto.randomUUID()
    requestedDraft.current = id
    setRoute('studio')
    setMode('Edit')
    dispatch({ type: 'create', id })
  }

  function openDraft(id: string) {
    dispatch({ type: 'select', id })
    if (route !== 'studio') setMode('Edit')
    setRoute('studio')
  }

  function editTitle(draft: Draft, title: string) {
    history.current.set(draft.id, recordDraftEdit(history.current.get(draft.id) ?? emptyHistory, draft))
    dispatch({ type: 'edit', id: draft.id, changes: { title } })
  }

  function restoreTitle(redo: boolean) {
    if (!active) return
    const move = moveDraftHistory(activeHistory, active, redo)
    if (!move) return
    history.current.set(active.id, move.history)
    dispatch({ type: 'edit', id: active.id, changes: { title: move.next.title } })
  }

  function closeDraft(id: string) {
    history.current.delete(id)
    editorSessions.current.delete(id)
    dispatch({ type: 'close', id })
  }

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light'
    setTheme(next)
    try {
      localStorage.setItem('studio.theme', next)
    } catch {
      setStatus('Theme changed for this session.')
    }
  }

  function requestClose(draft: Draft) {
    if (!draft.title && !draft.text) {
      closeDraft(draft.id)
      newDraftButton.current?.focus()
      return
    }
    closeTarget.current = draft
    closeDialog.current?.showModal()
  }

  function discardDraft() {
    const draft = closeTarget.current
    closeDialog.current?.close()
    if (!draft) return
    closeDraft(draft.id)
    newDraftButton.current?.focus()
    setStatus(`Closed ${draftName(draft)}.`)
  }

  const recent = [...workspace.drafts].reverse().map(draft => ({
    id: draft.id, title: draftName(draft), size: new TextEncoder().encode(draft.text).byteLength,
  }))

  function closeWindow() {
    if (autosave && (saveStatus !== 'saved' || lastQueued.current !== workspace)) {
      setStatus(saveStatus === 'saving' ? 'Wait for the local draft to finish saving.' : saveMessages[saveStatus])
      if (saveStatus === 'failed') void autosave.flush()
      return
    }
    void getCurrentWindow().close().catch(() => setStatus('The window could not be closed.'))
  }

  function openFind() {
    if (!active) return
    if (mode === 'Organize') setMode('Read')
    setShowFind(true)
    findInput.current?.focus()
  }

  function openProperties() {
    setMode('Edit')
    setShowProperties(true)
    setCompactProperties(matchMedia('(max-width: 740px)').matches)
  }

  function moveZoom(step: number) {
    const levels = [75, 100, 125, 150] as const
    setZoom(levels[Math.min(levels.length - 1, Math.max(0, levels.indexOf(zoom === 'fit' ? 100 : zoom) + step))])
  }

  const editorActions: Partial<Record<StudioIconName, () => void>> = active ? {
    Select: () => richEditor.current?.focus(),
    'Edit text': () => { setMode('Edit'); richEditor.current?.focus() },
    'Add text': () => richEditor.current?.appendParagraph(),
    Link: () => {
      openProperties()
      requestAnimationFrame(() => document.getElementById('author-link-input')?.focus())
    },
    Undo: mode === 'Edit' && undoable ? () => richEditor.current?.undo(false) : undefined,
    Redo: mode === 'Edit' && redoable ? () => richEditor.current?.undo(true) : undefined,
    Find: openFind,
    'Fit page': () => setZoom('fit'),
    'Page grid': () => setMode('Organize'),
  } : {}

  const publishTitle = mode === 'Edit' ? 'Export PDF' : 'Save a copy'
  return (
    <div className="studio approved-shell" data-ds-mode={theme} data-route={typeof route === 'string' ? route : 'tool'}>
      <ApprovedHeader route={route} select={setRoute} theme={theme} toggleTheme={toggleTheme} close={closeWindow} report={setStatus}
        legacySearch={{ query: globalSearch, setQuery: setGlobalSearch }} />
      {route === 'home' && <ApprovedHome theme={theme} query={globalSearch} setQuery={setGlobalSearch}
        select={setRoute} recent={recent} open={openDraft} create={createDraft} />}
      {route === 'tools' && <ToolCatalog select={setRoute} query={globalSearch} recent={recent} open={openDraft} />}
      {typeof route === 'object' && <ToolPage card={route.tool} grouped={route.grouped} select={setRoute} />}
      {(route === 'activity' || route === 'results') && <Activity select={setRoute} results={route === 'results'} />}
      {route === 'studio' && <>
        <div className="studio-document-strip">
          <nav ref={draftTabs} className="tabbar studio-document-tabs" aria-label="Open drafts">
            {workspace.drafts.map(draft => (
              <div className={'draft-tab' + (draft.id === active?.id ? ' current' : '')} key={draft.id}>
                {draft.id === active?.id ? <label className="draft-tab-name"><StudioIcon name="Draft" size={18} />
                  <input ref={titleField} aria-label="Title" maxLength={120} value={draft.title} placeholder="Untitled draft"
                    onChange={event => editTitle(draft, event.target.value)} onKeyDown={event => {
                      if (!(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing) return
                      const key = event.key.toLowerCase()
                      if (key !== 'z' && key !== 'y') return
                      event.preventDefault()
                      restoreTitle(key === 'y' || event.shiftKey)
                    }} />
                </label> : <button onClick={() => openDraft(draft.id)}><StudioIcon name="Draft" size={18} />{draftName(draft)}</button>}
                <button className="draft-close" aria-label={`Close ${draftName(draft)}`} onClick={() => requestClose(draft)}><StudioIcon name="Close" size={14} /></button>
              </div>
            ))}
            <button ref={newDraftButton} className="draft-add" aria-label="New draft"
              disabled={workspace.drafts.length >= MAX_DRAFTS} onClick={createDraft}><StudioIcon name="Zoom in" /></button>
          </nav>
          <span className="studio-saved" role="status" title={autosave ? saveMessages[saveStatus] : undefined}>
            {active && (autosave ? (saveStatus === 'saved' ? 'Saved locally' : saveMessages[saveStatus]) : 'Session draft')}
          </span>
          <nav className="studio-modes" aria-label="Studio modes">
            {studioModes.map(item => <button key={item} type="button" aria-pressed={mode === item} onClick={() => setMode(item)}>{item}</button>)}
          </nav>
          <Button className="studio-file-info" disabled={!active} onClick={() => setDrawer('file')}><StudioIcon name="File info" size={17} />File info</Button>
        </div>
        <StudioRibbon mode={mode} active={Boolean(active)} actions={editorActions} openProperties={openProperties}
          propertiesRef={propertiesButton} findRef={findButton} tools={() => setDrawer('tools')} publication={() => setDrawer('publication')} />
        <main className="workspace workspace-author">
          {active ? (
            <section className="author-studio" key={active.id} aria-label="Draft editor" data-finding={showFind}>
              {showFind && (
                <div className="draft-search" role="search" aria-label="Find in draft"
                  onKeyDown={event => {
                    if (event.key === 'Escape') { event.preventDefault(); closeFind() }
                  }}>
                  <label htmlFor="draft-find">Find in document</label>
                  <div className="draft-search-controls">
                    <input ref={findInput} id="draft-find" type="search" aria-label="Find text" maxLength={120} value={query}
                      onChange={event => setQuery(event.target.value)} onKeyDown={event => {
                        if (event.key === 'Enter') { event.preventDefault(); selectMatch(event.shiftKey ? -1 : 1) }
                      }} />
                    <output aria-live="polite">
                      {query && (matches.length === 0 ? 'No matches' : matchIndex < 0 ? `${matches.length} matches` : `${matchIndex + 1} of ${matches.length}`)}
                    </output>
                    <button aria-label="Previous match" disabled={!matches.length} onClick={() => selectMatch(-1)}><StudioIcon name="Previous match" size={16} /></button>
                    <button aria-label="Next match" disabled={!matches.length} onClick={() => selectMatch(1)}><StudioIcon name="Next match" size={16} /></button>
                    <button aria-label="Close find" onClick={closeFind}><StudioIcon name="Close" size={16} /></button>
                  </div>
                </div>
              )}
              <RichDraft ref={richEditor} draft={active} sessions={editorSessions.current} mode={mode} zoom={zoom}
                showPages={showPages} closePages={() => {
                  setShowPages(false)
                  requestAnimationFrame(() => restorePagesButton.current?.focus())
                }} showProperties={showProperties}
                compactProperties={compactProperties} managePages={() => setMode('Organize')}
                closeProperties={() => {
                  setShowProperties(false)
                  setCompactProperties(false)
                  requestAnimationFrame(() => (restorePropertiesButton.current?.getClientRects().length
                    ? restorePropertiesButton.current : propertiesButton.current)?.focus())
                }}
                onChange={changes => dispatch({ type: 'edit', id: active.id, changes })}
                onHistory={(canUndo, canRedo) => { setUndoable(canUndo); setRedoable(canRedo) }} />
            </section>
          ) : (
            <div className="studio-empty"><p>Create a draft to start writing.</p><Button primary onClick={createDraft}>Create PDF</Button></div>
          )}
        </main>
        <footer className="approved-studio-footer">
          <div className="studio-page-status">
            <span>{active ? 'Page 1 of 1' : 'No document'}</span>
            {active && <><Button ref={restorePagesButton} className="restore-pages" data-visible={showPages && mode !== 'Read'} onClick={() => {
              if (mode === 'Read') setDrawer('pages')
              else if (matchMedia('(max-width: 1160px)').matches) setMode('Organize')
              else setShowPages(true)
            }}><StudioIcon name="Page thumbnails" size={17} /><span className="restore-pages-label">Pages</span>
              <span className="compact-manage-label">{mode === 'Read' ? 'Pages' : 'Manage pages'}</span></Button>
            <div className="narrow-page-moves" aria-label="Page navigation">
              <Button disabled aria-label="Previous page">Prev</Button><Button disabled aria-label="Next page">Next</Button>
            </div></>}
          </div>
          {active && <div className="studio-zoom" aria-label="Document zoom">
            <button aria-label="Zoom out" onClick={() => moveZoom(-1)} disabled={zoom === 75}><StudioIcon name="Zoom out" size={17} /></button>
            <output>{zoom === 'fit' ? 'Fit' : `${zoom}%`}</output>
            <button aria-label="Zoom in" onClick={() => moveZoom(1)} disabled={zoom === 150}><StudioIcon name="Zoom in" size={17} /></button>
          </div>}
          <div className="studio-footer-actions">
            {autosave && saveStatus === 'failed' && <Button onClick={() => { void autosave.flush() }}>Retry save</Button>}
            {active && mode === 'Edit' && !showProperties && <Button ref={restorePropertiesButton} className="restore-properties" onClick={openProperties}><StudioIcon name="Inspector" size={17} />Properties</Button>}
            {active && <button className="fit-page" onClick={() => setZoom('fit')}>Fit page</button>}
            {active && <Button className="narrow-pages" onClick={() => setDrawer('pages')}><StudioIcon name="Page thumbnails" size={17} />Pages</Button>}
          </div>
          {active && <button className="narrow-fit" onClick={() => setZoom(100)}>Fit width</button>}
          <span className="visually-hidden" role="status">{status}</span>
        </footer>
      </>}
      {drawer === 'import' && <ShellDialog title="PDF import is unavailable" dismiss={() => setDrawer(null)}>
        <p>Opening PDFs requires a validated restricted worker. You can create and edit local drafts while PDF import is unavailable.</p>
      </ShellDialog>}
      {drawer === 'tools' && <ShellDialog title="Studio tools" dismiss={() => setDrawer(null)}>
        <div className="studio-tool-menu">{studioModes.map(item => <Button key={item} primary={item === mode}
          onClick={() => { setMode(item); setDrawer(null) }}>{item}</Button>)}
          <Button disabled={!active} onClick={() => { setDrawer(null); openFind() }}>Find</Button>
          <Button disabled={!active || zoom === 75} onClick={() => moveZoom(-1)}>Zoom out</Button>
          <Button disabled={!active || zoom === 150} onClick={() => moveZoom(1)}>Zoom in</Button>
          <Button onClick={toggleTheme}>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</Button>
        </div>
      </ShellDialog>}
      {drawer === 'pages' && active && <ShellDialog title="Pages" dismiss={() => setDrawer(null)}>
        <button className="local-page-choice" aria-current="page" onClick={() => { setDrawer(null); richEditor.current?.showPage() }}>
          <StudioIcon name="Draft" />Page 1</button>
      </ShellDialog>}
      {drawer === 'file' && active && <ShellDialog title="File info" dismiss={() => setDrawer(null)}>
        <p className="dialog-document-name">{draftName(active)}</p>
        <dl className="file-facts"><dt>Source</dt><dd>Local project</dd><dt>Storage</dt><dd>{autosave ? 'On this device' : 'This session'}</dd></dl>
      </ShellDialog>}
      {drawer === 'publication' && active && <ShellDialog title={publishTitle} dismiss={() => setDrawer(null)} closeLabel="Cancel">
        <p className="dialog-document-name">{draftName(active)}</p>
        <dl className="file-facts"><dt>Source</dt><dd>Local project</dd><dt>Format</dt><dd>PDF</dd></dl>
        <h3>Export unavailable</h3><p>PDF export is unavailable in this build. Your draft remains in the local workspace.</p>
        <Button primary disabled>{publishTitle}</Button>
      </ShellDialog>}
      <dialog ref={closeDialog} aria-labelledby="discard-title" onClose={() => { closeTarget.current = null }}>
        <h2 id="discard-title">Discard this draft?</h2>
        <p>Discarding removes the draft and its text from the workspace.</p>
        <div className="dialog-actions">
          <button autoFocus onClick={() => closeDialog.current?.close()}>Keep draft</button>
          <button onClick={discardDraft}>Discard draft</button>
        </div>
      </dialog>
    </div>
  )
}

const root = createRoot(document.getElementById('root')!)
if (isTauri()) {
  root.render(<main className="workspace" role="status">Opening local workspace…</main>)
  invoke<Snapshot>('load_workspace').then(
    initial => root.render(<Studio initial={initial} />),
    () => root.render(
      <main className="workspace">
        <p role="alert">The local workspace could not be opened.</p>
        <button onClick={() => location.reload()}>Retry</button>
      </main>,
    ),
  )
} else {
  root.render(<Studio initial={null} />)
}
