import assert from 'node:assert/strict'
import test from 'node:test'
import { documentFromText, documentText, textOffsetToPosition, webLink } from '../src/draft-document.ts'

test('a draft preserves Unicode, blank paragraphs and search offsets', () => {
  const text = '🌿\n\nRésumé\n'
  const document = documentFromText(text)
  const offset = text.indexOf('Résumé')
  const start = textOffsetToPosition(document, offset)
  const end = textOffsetToPosition(document, offset + 'Résumé'.length)
  assert.equal(document.childCount, 4)
  assert.equal(documentText(document), text)
  assert.equal(document.textBetween(start, end), 'Résumé')
})

test('an authored web link is canonical HTTPS without credentials', () => {
  assert.equal(webLink(' https://Example.com/résumé '), 'https://example.com/r%C3%A9sum%C3%A9')
  assert.equal(webLink('http://example.com/'), null)
  assert.equal(webLink('https://name:secret@example.com/'), null)
  assert.equal(webLink('https://example.com/\nother'), null)
})
