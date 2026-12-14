import { Schema, type DOMOutputSpec, type MarkSpec, type Node } from 'prosemirror-model'

export const fonts = ['Segoe UI', 'Arial', 'Georgia', 'Consolas'] as const
export const sizes = ['9', '10', '11', '12', '14', '16', '18', '22', '28', '36', '48'] as const
export const colors = ['Ink', 'Blue', 'Green', 'Red', 'Purple'] as const
export const backgrounds = ['Yellow', 'Mint', 'Lavender'] as const
export const letterSpacings = ['0', '0.25', '0.5', '1'] as const
export const alignments = ['left', 'center', 'right', 'justify'] as const
export const lineSpacings = ['1.2', '1.5', '2'] as const
export const paragraphSpacings = ['0', '6', '12'] as const
export const toggles = ['bold', 'italic', 'underline', 'strike'] as const
export const styleValues = { font: fonts, size: sizes, color: colors, background: backgrounds, tracking: letterSpacings }
export const paragraphValues = { align: alignments, line: lineSpacings, after: paragraphSpacings }
export type Style = keyof typeof styleValues
export type ParagraphProperty = keyof typeof paragraphValues
export type DraftPosition = { anchor: number; head: number; scrollTop: number }
export type DraftDocument = {
  type: 'doc'
  content: {
    type: 'paragraph'
    attrs?: Partial<Record<ParagraphProperty, string | null>>
    content?: {
      type: 'text'
      text: string
      marks?: ({ type: typeof toggles[number] } | { type: Style | 'link'; attrs: { value: string } })[]
    }[]
  }[]
}

const MAX_TEXT = 32768
const MAX_DOCUMENT_BYTES = 144 * 1024
const textEncoder = new TextEncoder()

export function webLink(input: string) {
  if (input.length > 2048 || /[\u0000-\u001f\u007f]/.test(input)) return null
  try {
    const url = new URL(input.trim())
    if (url.protocol === 'https:' && url.hostname && !url.username && !url.password && url.href.length <= 2048) return url.href
  } catch {
    return null
  }
  return null
}

function validateChoice(values: readonly string[], nullable = false) {
  return (value: unknown) => {
    if (nullable && value === null) return
    if (typeof value !== 'string' || !values.includes(value)) throw new RangeError('Unsupported formatting value')
  }
}

function valueMark(key: string, values: readonly string[]): MarkSpec {
  return {
    attrs: { value: { validate: validateChoice(values) } },
    parseDOM: [{
      tag: `span[data-${key}]`,
      getAttrs(element) {
        const value = element.getAttribute('data-' + key)
        return value !== null && values.includes(value) ? { value } : false
      },
    }],
    toDOM: mark => ['span', { ['data-' + key]: mark.attrs.value }, 0],
  }
}

export const draftSchema = new Schema({
  nodes: {
    doc: { content: 'paragraph+' },
    paragraph: {
      content: 'text*',
      parseDOM: [{ tag: 'p' }],
      attrs: {
        align: { default: null, validate: validateChoice(alignments, true) },
        line: { default: null, validate: validateChoice(lineSpacings, true) },
        after: { default: null, validate: validateChoice(paragraphSpacings, true) },
      },
      toDOM(node): DOMOutputSpec {
        const attrs = Object.fromEntries(Object.entries(node.attrs)
          .filter(([, value]) => value !== null).map(([key, value]) => ['data-' + key, value]))
        return ['p', attrs, 0]
      },
    },
    text: { inline: true },
  },
  marks: {
    bold: { parseDOM: [{ tag: 'strong' }], toDOM: () => ['strong', 0] },
    italic: { parseDOM: [{ tag: 'em' }], toDOM: () => ['em', 0] },
    underline: { parseDOM: [{ tag: 'u' }], toDOM: () => ['u', 0] },
    strike: { parseDOM: [{ tag: 's' }], toDOM: () => ['s', 0] },
    ...Object.fromEntries(Object.entries(styleValues).map(([key, values]) => [key, valueMark(key, values)])),
    link: {
      attrs: { value: { validate(value) {
        if (typeof value !== 'string' || webLink(value) !== value) throw new RangeError('Invalid web link')
      } } },
      parseDOM: [{ tag: 'span[data-web-link]', getAttrs(element) {
        const value = webLink(element.getAttribute('data-web-link') ?? '')
        return value ? { value } : false
      } }],
      toDOM: mark => ['span', { 'data-web-link': mark.attrs.value, title: mark.attrs.value }, 0],
    },
  },
})

export function documentFromText(text: string) {
  return draftSchema.node('doc', null, text.split(/\r\n?|\n/).map(line =>
    draftSchema.node('paragraph', null, line ? draftSchema.text(line) : undefined),
  ))
}

export function documentText(doc: Node) {
  const paragraphs: string[] = []
  doc.forEach(node => paragraphs.push(node.textContent))
  return paragraphs.join('\n')
}

export function fitsDraftDocument(doc: Node) {
  return documentText(doc).length <= MAX_TEXT &&
    textEncoder.encode(JSON.stringify(doc.toJSON())).length <= MAX_DOCUMENT_BYTES
}

export function textOffsetToPosition(doc: Node, offset: number) {
  let remaining = Math.max(0, offset)
  for (let index = 0, position = 1; index < doc.childCount; index++) {
    const paragraph = doc.child(index)
    const length = paragraph.textContent.length
    if (remaining <= length) return position + remaining
    remaining -= length + 1
    position += paragraph.nodeSize
  }
  return doc.content.size - 1
}
