import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { baseKeymap, toggleMark } from 'prosemirror-commands'
import { closeHistory, history, redo, redoDepth, undo, undoDepth } from 'prosemirror-history'
import { keymap } from 'prosemirror-keymap'
import type { Mark, MarkType } from 'prosemirror-model'
import { EditorState, Plugin, TextSelection } from 'prosemirror-state'
import { EditorView } from 'prosemirror-view'
import 'prosemirror-view/style/prosemirror.css'
import {
  alignments, backgrounds, colors, documentFromText, documentText, draftSchema, fitsDraftDocument, fonts,
  letterSpacings, lineSpacings, paragraphSpacings, paragraphValues, sizes, styleValues, textOffsetToPosition, toggles, webLink,
  type DraftDocument, type DraftPosition, type ParagraphProperty, type Style,
} from './draft-document'
import type { Draft } from './workspace'
import { Button } from './design-components'
import { StudioIcon } from './fluent-icons'
import type { StudioMode, Zoom } from './studio-controls'

export type RichDraftHandle = {
  undo: (redo: boolean) => void
  select: (start: number, end: number) => void
  focus: () => void
  appendParagraph: () => void
  showPage: () => void
}

type Props = {
  draft: Draft
  sessions: Map<string, EditorState>
  ref: Ref<RichDraftHandle>
  showProperties: boolean
  showPages: boolean
  closePages: () => void
  managePages: () => void
  compactProperties: boolean
  mode: StudioMode
  zoom: Zoom
  closeProperties: () => void
  onChange: (changes: Partial<Omit<Draft, 'id'>>) => void
  onHistory: (undoable: boolean, redoable: boolean) => void
}

const shortcut = {
  'Mod-z': undo, 'Shift-Mod-z': redo, 'Mod-y': redo,
  'Mod-b': toggleMark(draftSchema.marks.bold), 'Mod-i': toggleMark(draftSchema.marks.italic),
  'Mod-u': toggleMark(draftSchema.marks.underline),
}

function capturePosition(view: EditorView, canvas: HTMLElement): DraftPosition {
  const { anchor, head } = view.state.selection
  return { anchor, head, scrollTop: Math.round(canvas.scrollTop) }
}

function markSet(state: EditorState): readonly Mark[] {
  const { selection } = state
  return state.storedMarks ?? (selection.empty ? selection.$from.marks() :
    selection.$from.nodeAfter?.marks ?? selection.$from.marks())
}

const toggleLabels = { bold: 'Bold', italic: 'Italic', underline: 'Underline', strike: 'Strikethrough' }

export function RichDraft({ draft, sessions, ref, showProperties, showPages, closePages, managePages,
  compactProperties, mode, zoom, closeProperties, onChange, onHistory }: Props) {
  const node = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  const lastPosition = useRef(draft.editorPosition)
  const callbacks = useRef({ onChange, onHistory })
  const [paint, setPaint] = useState<readonly Mark[] | null>(null)
  const [state, setState] = useState<EditorState>()
  const [limit, setLimit] = useState(false)
  const [linkAddress, setLinkAddress] = useState('')
  const [linkError, setLinkError] = useState(false)
  callbacks.current = { onChange, onHistory }

  useLayoutEffect(() => {
    const host = node.current
    const viewport = canvas.current
    if (!host || !viewport) return
    const doc = draft.document ? draftSchema.nodeFromJSON(draft.document) : documentFromText(draft.text)
    const selection = draft.editorPosition && TextSelection.between(
      doc.resolve(Math.min(doc.content.size, draft.editorPosition.anchor)),
      doc.resolve(Math.min(doc.content.size, draft.editorPosition.head)),
    )
    const session = sessions.get(draft.id) ?? EditorState.create({
      doc, selection, plugins: [
        history({ depth: 32 }), keymap(shortcut), keymap(baseKeymap),
        new Plugin({ filterTransaction(tr) {
          if (!tr.docChanged || fitsDraftDocument(tr.doc)) return true
          setLimit(true)
          return false
        } }),
      ],
    })
    let positionTimer: ReturnType<typeof setTimeout> | undefined
    function savePosition() {
      clearTimeout(positionTimer)
      const next = capturePosition(view, viewport!)
      const previous = lastPosition.current
      if (previous?.anchor === next.anchor && previous.head === next.head && previous.scrollTop === next.scrollTop) return
      lastPosition.current = next
      callbacks.current.onChange({ editorPosition: next })
    }
    function queuePosition() {
      clearTimeout(positionTimer)
      positionTimer = setTimeout(savePosition, 240)
    }
    const view = new EditorView(host, {
      state: session,
      attributes: { role: 'textbox', 'aria-label': 'Document text', 'aria-multiline': 'true', spellcheck: 'true' },
      handleDOMEvents: {
        paste(view, event) {
          event.preventDefault()
          const plain = event.clipboardData?.getData('text/plain') ?? ''
          if (plain.length > 32768) { setLimit(true); return true }
          if (plain) view.pasteText(plain, event)
          return true
        },
        drop(_view, event) { event.preventDefault(); return true },
      },
      dispatchTransaction(tr) {
        const previous = view.state
        const next = previous.apply(tr)
        if (next === previous) return
        view.updateState(next)
        sessions.set(draft.id, next)
        setState(next)
        callbacks.current.onHistory(undoDepth(next) > 0, redoDepth(next) > 0)
        if (!next.doc.eq(previous.doc)) {
          setLimit(false)
          clearTimeout(positionTimer)
          const editorPosition = capturePosition(view, viewport!)
          lastPosition.current = editorPosition
          callbacks.current.onChange({ document: next.doc.toJSON() as DraftDocument, text: documentText(next.doc), editorPosition })
        } else if (tr.selectionSet) queuePosition()
      },
    })
    editor.current = view
    setState(session)
    callbacks.current.onHistory(undoDepth(session) > 0, redoDepth(session) > 0)
    viewport.scrollTop = draft.editorPosition?.scrollTop ?? 0
    viewport.addEventListener('scroll', queuePosition)
    return () => {
      viewport.removeEventListener('scroll', queuePosition)
      savePosition()
      editor.current = null
      view.destroy()
    }
  }, [draft.id, sessions])

  useLayoutEffect(() => {
    editor.current?.setProps({ editable: () => mode === 'Edit' })
  }, [draft.id, mode])

  useLayoutEffect(() => {
    const paper = node.current
    const viewport = canvas.current
    if (zoom !== 'fit' || !paper || !viewport) return
    function fit() {
      if (!paper || !viewport) return
      const style = getComputedStyle(viewport)
      const height = viewport.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      const width = viewport.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const scale = Math.min(1, height / paper.offsetHeight, width / paper.offsetWidth)
      if (scale > 0) {
        const quantized = String(Math.max(.10, Math.floor(scale * 100) / 100))
        if (paper.style.zoom !== quantized) paper.style.zoom = quantized
      }
    }
    const observer = new ResizeObserver(fit)
    observer.observe(viewport)
    observer.observe(paper)
    fit()
    return () => { observer.disconnect(); paper.style.removeProperty('zoom') }
  }, [draft.id, zoom])

  useImperativeHandle(ref, () => ({
    undo(isRedo) {
      const view = editor.current
      if (view) (isRedo ? redo : undo)(view.state, view.dispatch)
    },
    select(start, end) {
      const view = editor.current
      if (!view) return
      const { doc, tr } = view.state
      view.focus()
      view.dispatch(tr.setSelection(TextSelection.create(doc, textOffsetToPosition(doc, start), textOffsetToPosition(doc, end))).scrollIntoView())
    },
    focus() { editor.current?.focus() },
    appendParagraph() {
      const view = editor.current
      if (!view || !view.editable) return
      const end = view.state.doc.content.size
      const tr = view.state.tr.insert(end, draftSchema.nodes.paragraph.create())
      view.dispatch(closeHistory(tr.setSelection(TextSelection.near(tr.doc.resolve(end + 1))).scrollIntoView()))
      view.focus()
    },
    showPage() { canvas.current?.scrollTo({ top: 0, left: 0 }) },
  }), [])

  function setMark(key: Style, value: string) {
    const view = editor.current
    if (!view || (value && !(styleValues[key] as readonly string[]).includes(value))) return
    const { from, to, empty } = view.state.selection
    const type = draftSchema.marks[key]
    const mark = value ? type.create({ value }) : null
    const { tr } = view.state
    if (empty) {
      tr.removeStoredMark(type)
      if (mark) tr.addStoredMark(mark)
    } else {
      tr.removeMark(from, to, type)
      if (mark) tr.addMark(from, to, mark)
    }
    view.dispatch(closeHistory(tr))
    view.focus()
  }

  function applyParagraph(key: ParagraphProperty, value: string) {
    const view = editor.current
    if (!view || !(paragraphValues[key] as readonly string[]).includes(value)) return
    const { tr, doc, selection } = view.state
    doc.nodesBetween(selection.from, selection.to, (paragraph, position) => {
      if (paragraph.type !== draftSchema.nodes.paragraph) return
      tr.setNodeMarkup(position, undefined, { ...paragraph.attrs, [key]: value })
      return false
    })
    view.dispatch(closeHistory(tr))
    view.focus()
  }

  function toggle(type: MarkType) {
    const view = editor.current
    if (!view) return
    toggleMark(type)(view.state, tr => view.dispatch(closeHistory(tr)))
    view.focus()
  }

  function applyPaint() {
    const view = editor.current
    if (!view || !paint || view.state.selection.empty) return
    const { from, to } = view.state.selection
    const { tr } = view.state
    for (const key of [...toggles, ...Object.keys(styleValues)]) tr.removeMark(from, to, draftSchema.marks[key])
    for (const mark of paint) tr.addMark(from, to, mark)
    view.dispatch(closeHistory(tr))
    view.focus()
  }

  function applyLink(remove: boolean) {
    const view = editor.current
    if (!view || view.state.selection.empty) return
    const value = remove ? null : webLink(linkAddress)
    if (!remove && !value) { setLinkError(true); return }
    const { from, to } = view.state.selection
    const type = draftSchema.marks.link
    const tr = view.state.tr.removeMark(from, to, type)
    if (value) tr.addMark(from, to, type.create({ value }))
    setLinkError(false)
    setLinkAddress('')
    view.dispatch(closeHistory(tr))
    view.focus()
  }

  const marks = state ? markSet(state) : []
  const value = (key: Style) => marks.find(mark => mark.type === draftSchema.marks[key])?.attrs.value ?? ''
  const attrs = state?.selection.$from.parent.attrs

  return <div className="author-workspace" data-mode={mode}>
    {showPages && mode !== 'Read' && mode !== 'Organize' && <aside className="page-rail" aria-label="Pages">
      <div className="properties-heading"><strong>Pages</strong><button aria-label="Collapse pages" onClick={closePages}>
        <StudioIcon name="Page thumbnails" size={17} /></button></div>
      <Button className="manage-pages" onClick={managePages}><StudioIcon name="Page grid" size={17} />Manage pages</Button>
      <button className="draft-thumbnail" aria-label="Page 1" aria-current="page" onClick={() => canvas.current?.scrollTo({ top: 0 })}>
        <span className="thumbnail-paper" aria-hidden="true">{draft.text.slice(0, 220)}</span><span>1</span>
      </button>
    </aside>}
    <div ref={canvas} className="author-canvas" data-zoom={zoom}>
      <div className="author-page" ref={node} />
    </div>
    {mode === 'Organize' && <section className="draft-page-board" aria-label="Organize pages">
      <h2>Organize pages</h2><p>1 page · Page 1 selected</p>
      <button className="draft-thumbnail" aria-current="page" aria-label="Page 1"><span className="thumbnail-paper" aria-hidden="true">{draft.text.slice(0, 420)}</span><span>1</span></button>
    </section>}
    {mode === 'Organize' && <aside className="text-properties studio-mode-panel" aria-label="Page selection">
      <div className="properties-heading"><strong>Page selection</strong></div>
      <div className="properties-content"><strong>Page 1 of 1</strong><p>PDF page operations are unavailable for local drafts.</p></div>
    </aside>}
    {mode === 'Review' && <aside className="text-properties studio-mode-panel" aria-label="Annotations">
      <div className="properties-heading"><strong>Annotations</strong></div>
      <div className="properties-content"><p>PDF annotations and form filling are unavailable in this build.</p></div>
    </aside>}
    {showProperties && mode === 'Edit' && <aside id="text-properties" className="text-properties"
      data-compact-open={compactProperties} aria-label="Text properties">
      <div className="properties-heading"><strong>Text properties</strong><button aria-label="Close text properties" onClick={closeProperties}>
        <StudioIcon name="Close" size={18} /></button></div>
      <div className="properties-content">
        <label>Font<select aria-label="Font" value={value('font')} onChange={event => setMark('font', event.target.value)}>
          <option value="">Default (Segoe UI)</option>{fonts.map(font => <option key={font}>{font}</option>)}
        </select></label>
        <label>Font size<select aria-label="Font size" value={value('size')} onChange={event => setMark('size', event.target.value)}>
          <option value="">Default</option>{sizes.map(size => <option key={size} value={size}>{size} pt</option>)}
        </select></label>
        <div className="format-actions" role="group" aria-label="Text formatting">
          {toggles.map((key, index) => <button key={key} className={'format-' + key} aria-label={toggleLabels[key]}
            aria-pressed={marks.some(mark => mark.type === draftSchema.marks[key])}
            onMouseDown={event => event.preventDefault()} onClick={() => toggle(draftSchema.marks[key])}>
            <StudioIcon name={(['Bold', 'Italic', 'Underline', 'Strikethrough'] as const)[index]} size={19} /></button>)}
        </div>
        <label>Text color<select aria-label="Text color" value={value('color')} onChange={event => setMark('color', event.target.value)}>
          <option value="">Default</option>{colors.map(color => <option key={color}>{color}</option>)}
        </select></label>
        <div className="paragraph-properties">
          <span>Alignment</span>
          <div className="format-actions" role="group" aria-label="Paragraph alignment">
            {alignments.map(align => <button key={align} aria-label={'Align ' + align} aria-pressed={(attrs?.align ?? 'left') === align}
              onMouseDown={event => event.preventDefault()} onClick={() => applyParagraph('align', align)}>
              {align === 'justify' ? <span className="align-symbol align-justify" aria-hidden="true"><i /><i /><i /></span> :
                <StudioIcon name={align === 'left' ? 'Align left' : align === 'center' ? 'Align center' : 'Align right'} size={19} />}
            </button>)}
          </div>
          <label>Line spacing<select aria-label="Line spacing" value={attrs?.line ?? '1.5'} onChange={event => applyParagraph('line', event.target.value)}>
            {lineSpacings.map(spacing => <option key={spacing}>{spacing}</option>)}
          </select></label>
          <label>Letter spacing<select aria-label="Letter spacing" value={value('tracking') || '0'} onChange={event => setMark('tracking', event.target.value === '0' ? '' : event.target.value)}>
            {letterSpacings.map(spacing => <option key={spacing} value={spacing}>{spacing} pt</option>)}
          </select></label>
        </div>
        <div className="paragraph-properties">
          <label>Background color<select aria-label="Background color" value={value('background')} onChange={event => setMark('background', event.target.value)}>
            <option value="">None</option>{backgrounds.map(color => <option key={color}>{color}</option>)}
          </select></label>
          <div className="format-actions painter" role="group" aria-label="Format painter">
            <button onMouseDown={event => event.preventDefault()} onClick={() => setPaint(marks.filter(mark => mark.type !== draftSchema.marks.link))}>Copy format</button>
            <button disabled={!paint || state?.selection.empty !== false} onMouseDown={event => event.preventDefault()} onClick={applyPaint}>Apply format</button>
          </div>
            <label>After paragraph<select aria-label="After paragraph" value={attrs?.after ?? '6'} onChange={event => applyParagraph('after', event.target.value)}>
              {paragraphSpacings.map(spacing => <option key={spacing} value={spacing}>{spacing} pt</option>)}
            </select></label>
        </div>
        <form className="paragraph-properties" onSubmit={event => { event.preventDefault(); applyLink(false) }}>
          <label>Web link<input id="author-link-input" aria-label="Web link" value={linkAddress} maxLength={2048} placeholder="https://"
            aria-invalid={linkError || undefined} aria-describedby={linkError ? 'author-link-error' : undefined}
            onChange={event => { setLinkAddress(event.target.value); setLinkError(false) }} /></label>
          {linkError && <span id="author-link-error" role="alert">Enter an HTTPS address without credentials.</span>}
          <div className="format-actions painter">
            <button type="submit" disabled={state?.selection.empty !== false || !linkAddress.trim()}>Add link</button>
            <button type="button" disabled={state?.selection.empty !== false || !state.doc.rangeHasMark(state.selection.from, state.selection.to, draftSchema.marks.link)}
              onClick={() => applyLink(true)}>Remove link</button>
          </div>
        </form>
      </div>
    </aside>}
    {limit && <p className="author-limit" role="status">This draft reached its editing limit. Remove some content or continue in a new draft.</p>}
  </div>
}
