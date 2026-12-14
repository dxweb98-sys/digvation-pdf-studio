import { Button } from './design-components'
import { StudioIcon, type StudioIconName } from './fluent-icons'

export const studioModes = ['Read', 'Review', 'Organize', 'Edit'] as const
export type StudioMode = typeof studioModes[number]
export type Zoom = 75 | 100 | 125 | 150 | 'fit'

const editTools = ['Select', 'Edit text', 'Add text', 'Image', 'Shape', 'Table', 'Link'] as const
const reviewTools = ['Select', 'Highlight', 'Underline', 'Comment', 'Draw', 'Forms'] as const
const organizeTools = ['Page grid', 'Move up', 'Move down', 'Rotate', 'Crop', 'Extract', 'More'] as const
const editingShortcuts = ['Highlight', 'Draw', 'Comment', 'Forms', 'Page grid'] as const
const utilityTools = ['Undo', 'Redo', 'Find', 'Fit page'] as const

export function CommandButton({ name, label, active, run, buttonRef }: {
  name: StudioIconName; label?: string; active?: boolean; run?: () => void
  buttonRef?: React.Ref<HTMLButtonElement>
}) {
  return <button ref={buttonRef} className="studio-command" type="button" disabled={!run} aria-pressed={active}
    aria-label={label ?? name} title={!run ? `${name} is unavailable for this document and build.` : undefined} onClick={run}>
    <StudioIcon name={name} /><span>{name}</span>
  </button>
}

export function StudioRibbon({ mode, active, actions, findRef, propertiesRef, openProperties, tools, publication }: {
  mode: StudioMode; active: boolean; actions: Partial<Record<StudioIconName, () => void>>
  findRef: React.Ref<HTMLButtonElement>; propertiesRef: React.Ref<HTMLButtonElement>
  openProperties: () => void; tools: () => void; publication: () => void
}) {
  const primary = mode === 'Edit' ? editTools : mode === 'Review' ? reviewTools : mode === 'Organize' ? organizeTools : ['Select', 'Page grid'] as const
  const chosen = mode === 'Edit' ? 'Edit text' : mode === 'Organize' ? 'Page grid' : 'Select'
  const exportLabel = mode === 'Edit' ? 'Export PDF' : 'Save a copy'
  return <div className="approved-ribbon" aria-label="Workspace actions" role="group" data-mode={mode}>
    <div className="ribbon-primary">{primary.map(name => <CommandButton key={name} name={name} active={name === chosen}
      run={actions[name]} />)}</div>
    {mode === 'Edit' && <div className="ribbon-review">{editingShortcuts.map(name =>
      <CommandButton key={name} name={name} run={actions[name]} />)}</div>}
    <div className="ribbon-utilities">{utilityTools.map(name => <CommandButton key={name} name={name}
      label={name === 'Find' ? 'Find in draft' : undefined} buttonRef={name === 'Find' ? findRef : undefined} run={actions[name]} />)}</div>
    <div className="narrow-ribbon" aria-label="Compact workspace actions">
      <button className="narrow-icon" aria-label="Select" onClick={actions.Select} disabled={!actions.Select}><StudioIcon name="Select" /></button>
      <button className="narrow-edit" onClick={actions['Edit text']} disabled={!actions['Edit text']}><StudioIcon name="Edit text" />Edit</button>
      <button className="narrow-icon" aria-label="Image" disabled><StudioIcon name="Image" /></button>
      <Button ref={propertiesRef} onClick={openProperties} disabled={!active}><StudioIcon name="Inspector" />Properties</Button>
      <Button onClick={tools}><StudioIcon name="Tools" />Tools</Button>
    </div>
    <Button className="ribbon-publish" primary disabled={!active} onClick={publication}>
      <StudioIcon name={exportLabel} />{exportLabel}
    </Button>
  </div>
}
