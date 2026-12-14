import assert from 'node:assert/strict'
import test from 'node:test'
import { WorkspaceAutosave } from '../src/autosave.ts'

const workspace = text => ({ active: 'draft', drafts: [{ id: 'draft', title: '', text }] })

test('autosave serializes writes and retains the most recent edit', async () => {
  const writes = []
  let acknowledge
  const observed = []
  const autosave = new WorkspaceAutosave(4, (revision, draft) => {
    writes.push([revision, draft.drafts[0].text])
    if (writes.length === 1) return new Promise(resolve => { acknowledge = resolve })
    return Promise.resolve(revision + 1)
  }, status => observed.push(status))
  const first = autosave.submit(workspace('first'))
  await autosave.submit(workspace('second'))
  await autosave.submit(workspace('third'))
  acknowledge(5)
  await first
  assert.deepEqual(writes, [[4, 'first'], [5, 'third']])
  assert.deepEqual(observed, ['saving', 'saved'])
})

test('autosave retries a transient failure without changing the expected revision', async () => {
  const writes = []
  const observed = []
  const autosave = new WorkspaceAutosave(9, async revision => {
    writes.push(revision)
    if (writes.length === 1) throw 'storage_unavailable'
    return revision + 1
  }, status => observed.push(status))
  await autosave.submit(workspace('recoverable'))
  await autosave.flush()
  assert.deepEqual(writes, [9, 9])
  assert.deepEqual(observed, ['saving', 'failed', 'saving', 'saved'])
})

test('autosave preserves a conflicting local draft without replacing the committed revision', async () => {
  const observed = []
  let writes = 0
  const autosave = new WorkspaceAutosave(2, async () => {
    writes += 1
    throw 'conflict'
  }, status => observed.push(status))
  await autosave.submit(workspace('local draft'))
  await autosave.submit(workspace('later local edit'))
  await autosave.flush()
  assert.equal(writes, 1)
  assert.deepEqual(observed, ['saving', 'conflict'])
})
