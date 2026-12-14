import assert from 'node:assert/strict'
import test from 'node:test'
import { findDraftMatches, moveDraftHistory, recordDraftEdit, updateWorkspace } from '../src/workspace.ts'

const empty = { drafts: [], active: null }

test('draft edit history supports undo, redo and branching', () => {
  const first = { id: 'draft', title: 'Title', text: 'first' }
  const second = { ...first, text: 'second' }
  const history = recordDraftEdit({ past: [], future: [] }, first)
  const undo = moveDraftHistory(history, second, false)
  assert.deepEqual(undo.next, first)
  assert.deepEqual(moveDraftHistory(undo.history, first, true).next, second)
  assert.deepEqual(recordDraftEdit(undo.history, first).future, [])
})
test('find returns literal case-insensitive ranges in textarea coordinates', () => {
  const text = '🌿 [É] and [é]'
  assert.deepEqual(findDraftMatches(text, '[é]'), [{ start: 3, end: 6 }, { start: 11, end: 14 }])
  assert.deepEqual(findDraftMatches(text, ''), [])
  assert.deepEqual(findDraftMatches(text, 'missing'), [])
})

test('switches drafts without losing their separate text', () => {
  const first = updateWorkspace(empty, { type: 'create', id: 'first' })
  const edited = updateWorkspace(first, { type: 'edit', id: 'first', changes: { text: 'First document' } })
  const second = updateWorkspace(edited, { type: 'create', id: 'second' })
  const selected = updateWorkspace(second, { type: 'select', id: 'first' })
  assert.equal(selected.active, 'first')
  assert.deepEqual(selected.drafts.map(draft => draft.text), ['First document', ''])
  assert.equal(first.drafts[0].text, '')
})

test('closing a draft selects its neighbor or clears the workspace', () => {
  const first = updateWorkspace(empty, { type: 'create', id: 'first' })
  const second = updateWorkspace(first, { type: 'create', id: 'second' })
  const remaining = updateWorkspace(second, { type: 'close', id: 'second' })
  assert.equal(remaining.active, 'first')
  assert.deepEqual(updateWorkspace(remaining, { type: 'close', id: 'first' }), empty)
})
