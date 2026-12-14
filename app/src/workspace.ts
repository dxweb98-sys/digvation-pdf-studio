import type { DraftDocument, DraftPosition } from './draft-document'

export type Draft = {
  id: string
  title: string
  text: string
  document?: DraftDocument
  editorPosition?: DraftPosition
}

export type Workspace = {
  drafts: Draft[]
  active: string | null
}

export const MAX_DRAFTS = 32

export type DraftHistory = { past: Draft[]; future: Draft[] }
const HISTORY_LIMIT = 16

export function recordDraftEdit(history: DraftHistory, previous: Draft): DraftHistory {
  return { past: [...history.past, previous].slice(-HISTORY_LIMIT), future: [] }
}

export function moveDraftHistory(history: DraftHistory, current: Draft, redo: boolean) {
  const next = (redo ? history.future : history.past).at(-1)
  if (!next) return null
  return {
    next,
    history: redo
      ? { past: [...history.past, current], future: history.future.slice(0, -1) }
      : { past: history.past.slice(0, -1), future: [...history.future, current] },
  }
}

export function findDraftMatches(text: string, query: string) {
  if (!query) return []
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return Array.from(text.matchAll(new RegExp(escaped, 'giu')), match => ({
    start: match.index,
    end: match.index + match[0].length,
  }))
}

type Action =
  | { type: 'create'; id: string }
  | { type: 'select'; id: string }
  | { type: 'edit'; id: string; changes: Partial<Omit<Draft, 'id'>> }
  | { type: 'close'; id: string }

export function updateWorkspace(workspace: Workspace, action: Action): Workspace {
  switch (action.type) {
    case 'create':
      if (workspace.drafts.length >= MAX_DRAFTS || workspace.drafts.some(draft => draft.id === action.id)) return workspace
      return {
        drafts: [...workspace.drafts, { id: action.id, title: '', text: '' }],
        active: action.id,
      }
    case 'select':
      return workspace.active !== action.id && workspace.drafts.some(draft => draft.id === action.id)
        ? { ...workspace, active: action.id } : workspace
    case 'edit': {
      const current = workspace.drafts.find(draft => draft.id === action.id)
      if (!current) return workspace
      return {
        ...workspace,
        drafts: workspace.drafts.map(draft =>
          draft === current ? { ...draft, ...action.changes } : draft,
        ),
      }
    }
    case 'close': {
      const position = workspace.drafts.findIndex(draft => draft.id === action.id)
      if (position < 0) return workspace
      const drafts = workspace.drafts.filter(draft => draft.id !== action.id)
      const next = drafts[Math.min(position, drafts.length - 1)]
      return { drafts, active: workspace.active === action.id ? next?.id ?? null : workspace.active }
    }
  }
}
