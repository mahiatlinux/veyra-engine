import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { Typeface } from '../engine/type.ts'
import { FONTS, ROOT } from './paths.ts'

type FontEntry = { id: string; family: string; axes: Record<string, [number, number]> }

const FONT_BOOK = (JSON.parse(readFileSync(join(ROOT, 'assets/fonts.json'), 'utf8')) as { fonts: FontEntry[] }).fonts

const open = new Map<string, Typeface>()

export function face(id: string): Typeface {
  let f = open.get(id)
  if (!f) {
    const path = join(FONTS, `${id}.ttf`)
    if (!existsSync(path)) throw new Error(`Importing this text needs ${id}. Install the font pack with npm run setup -- --fonts.`)
    const data = readFileSync(path)
    f = new Typeface(id, data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer)
    open.set(id, f)
  }
  return f
}

export function covers(f: Typeface, text: string): boolean {
  try {
    f.shape(text, f.settle({}))
    return true
  } catch {
    return false
  }
}

const plain = (name: string) => name.toLowerCase().replace(/(variable|var|vf|\d+pt)$/g, '').replace(/[^a-z0-9]/g, '')

export function standIn(family: string, stack: string, weight: number): string {
  const wanted = plain(family)
  const same = FONT_BOOK.find((f) => plain(f.family) === wanted && ('wght' in f.axes || weight < 600))
  if (same) return same.id
  if (/mono|code|courier|consol|menlo/i.test(stack)) return 'geistmono'
  if (/(^|,|\s)(serif|georgia|times|garamond|tiempos)/i.test(stack) && !/sans/i.test(stack)) return 'newsreader'
  return 'hostgrotesk'
}
