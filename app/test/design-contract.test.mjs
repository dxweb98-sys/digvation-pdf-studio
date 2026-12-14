import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'

const root = new URL('../../', import.meta.url)
const read = name => readFile(new URL(name, root), 'utf8')

test('the feature registry preserves all approved identifiers, names, and statuses', async () => {
  const approved = [...(await read('PDF_TOOLS.md')).matchAll(/^\| (PT-\d+) \| ([^|]+) \| ([^|]+) \|/gm)]
    .map(([, id, name, status]) => [id, name.trim(), status.trim()])
  const features = JSON.parse(await read('app/src/features.json'))
  assert.equal(approved.length, 92)
  assert.deepEqual(features.map(({ id, name, status }) => [id, name, status]), approved)
  assert.equal(new Set(features.map(feature => feature.title)).size, 92)
  const iconSource = await read('app/src/icons.tsx')
  const tokens = await read('app/src/design-tokens.css')
  for (const feature of features) {
    assert(feature.description.length >= 12, feature.id)
    assert(new RegExp(`(?:^  ${feature.icon}:|'${feature.icon}')`, 'm').test(iconSource), feature.id)
    assert(tokens.includes(`.tone-${feature.tone} {`), feature.id)
    assert(feature.category && feature.entry, feature.id)
    for (const id of feature.group?.members ?? []) assert(features.some(member => member.id === id))
  }
})

test('the bundled logo is the exact PNG embedded in each supplied HTML reference', async () => {
  const bundled = await readFile(new URL('app/src/assets/digvation-logo.png', root))
  const files = await readdir(new URL('source/design/', root))
  let checked = 0
  for (const name of files) {
    const content = await read('source/design/' + name)
    if (!content.startsWith('<!doctype html>')) continue
    const logo = content.match(/data:image\/png;base64,([^"\s]+)/)
    assert(logo, name)
    assert.deepEqual(Buffer.from(logo[1], 'base64'), bundled, name)
    checked++
  }
  assert.equal(checked, 10)
})
