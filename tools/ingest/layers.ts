import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from 'playwright-core'
import type { Material } from '../../engine/edit.ts'
import type { Layer, Piece } from '../../engine/ui.ts'
import { materialId, named } from './pieces.ts'

const PRIVATE = '[data-private],input[type=password],input[autocomplete=one-time-code]'

async function hidden<T>(page: Page, selector: string, capture: () => Promise<T>) {
  const restore = await page.evaluateHandle(selector => {
    const saved = [...document.querySelectorAll<HTMLElement | SVGElement>(selector)].map(el => {
      const css = el.getAttribute('style')
      el.style.setProperty('transition', 'none', 'important')
      el.style.setProperty('opacity', '0', 'important')
      el.getAttribute('style')
      return { el, css }
    })
    return () => {
      for (const { el, css } of saved) {
        if (css === null) el.removeAttribute('style')
        else el.setAttribute('style', css)
      }
    }
  }, selector)
  try {
    return await capture()
  } finally {
    await restore.evaluate(undo => undo())
    await restore.dispose()
  }
}

type Clip = { x: number; y: number; width: number; height: number }
export type Labels = NonNullable<Material['controls']>

function visibleContext({ clip, scale, path }: { clip: Clip; scale: number; path: string }) {
  const root = document.querySelector(path)!
  const controls: Labels = []
  const targetsToLift: { path: string; label: string; box: Labels[number]['box'] }[] = []
  const details: Labels = []
  const seen = new Set<string>()
  const buttons = 'button, a[href], [role=button], [role=link]'
  const states = 'input[type=range], input[type=checkbox], input[type=radio], select, output, [aria-checked], [aria-pressed], [aria-selected=true], [aria-valuenow], [aria-valuetext]'
  const targets = `${buttons}, ${states}`
  const excluded = 'nav, footer, body > header, [role=navigation], [role=banner], [role=contentinfo], [hidden], [aria-hidden=true], [inert], [data-private], [contenteditable], [role=textbox], textarea, input:not([type=range],[type=checkbox],[type=radio])'
  const px = (n: number) => Math.round(n * scale)
  const boxOf = (el: Element, r: DOMRect): Labels[number]['box'] | null => {
    const x = r.x - clip.x, y = r.y - clip.y
    if (x < 0 || y < 0 || x + r.width > clip.width || y + r.height > clip.height) return null
    if (r.width < 6 || r.height < 6 || el.closest(excluded)) return null
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null
    if (!el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))) return null
    return [px(x), px(y), px(r.width), px(r.height)]
  }
  const add = (list: Labels, label: string, box: Labels[number]['box']) => {
    const key = label.toLowerCase()
    if (!label || label.length > 48 || list.length === 8 || seen.has(key)) return false
    seen.add(key)
    list.push({ label, box })
    return true
  }
  const clean = (s: string) => s.trim().replace(/\s+/g, ' ')
  const words = new Map<Element, string>()
  const text: (Labels[number] & { el: Element })[] = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const el = node.parentElement!
    if (el.closest('script, style, select, svg, textarea')) continue
    const label = clean(node.textContent!)
    if (!label) continue
    range.selectNodeContents(node)
    const box = boxOf(el, range.getBoundingClientRect())
    if (!box) continue
    const owner = el.closest(`${targets}, label`)
    if (owner) words.set(owner, words.has(owner) ? words.get(owner) + ' ' + label : label)
    else if (/[\p{L}\p{N}]/u.test(label) && parseFloat(getComputedStyle(el).fontSize) >= 10) text.push({ label, box, el })
  }
  const fields = [...root.querySelectorAll<HTMLElement>(targets)]
  if (root instanceof HTMLElement && root.matches(targets)) fields.unshift(root)
  for (const el of fields) {
    const rect = el.getBoundingClientRect()
    const box = boxOf(el, rect)
    if (!box || el.closest(':disabled, [aria-disabled=true]')) continue
    let name = el.ariaLabel ? clean(el.ariaLabel) : ''
    if (el.ariaLabelledByElements) {
      name = el.ariaLabelledByElements.map(node => words.has(node) ? words.get(node) :
        text.filter(t => node.contains(t.el)).map(t => t.label).join(' ')).join(' ').trim()
    }
    const content = words.has(el) ? words.get(el)! : ''
    if (el.matches(buttons)) {
      const label = content ? content : name
      if (label.length <= 36 && add(controls, label, box) && el !== root) {
        const under = document.elementsFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
        if (!under.some(item => !el.contains(item) && !item.contains(el) && item.matches(targets))) {
          const route = []
          for (let node = el; node !== root; node = node.parentElement!) {
            route.unshift(':nth-child(' + ([...node.parentElement!.children].indexOf(node) + 1) + ')')
          }
          targetsToLift.push({ path: path + ' > ' + route.join(' > '), label, box })
        }
      }
    }
    if (!el.matches(states)) continue
    let label = name
    let value = el.ariaValueText ? el.ariaValueText : el.ariaValueNow
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLOutputElement) {
      if (!label) label = [...el.labels!].map(l => words.get(l)).join(' ').trim()
      if (el instanceof HTMLOutputElement) value = content
      else if (el instanceof HTMLSelectElement) value = [...el.selectedOptions].map(o => o.label).join(', ')
      else if (el.type === 'range') value = el.ariaValueText ? el.ariaValueText : el.value
      else value = el.checked ? 'on' : 'off'
    } else {
      const check = el.ariaChecked ? el.ariaChecked : el.ariaPressed
      if (check === 'true' || check === 'false') value = check === 'true' ? 'on' : 'off'
      if (el.ariaSelected === 'true') value = 'selected'
      if (!label) label = content
    }
    if (value && (label || !['on', 'off', 'selected'].includes(value))) {
      add(details, clean(label === value || label.endsWith(' ' + value) ? label : `${label} ${value}`), box)
      seen.add(label.toLowerCase())
      seen.add(value.toLowerCase())
    }
  }
  for (const { label, box } of text) add(details, label, box)
  return { controls, details, targetsToLift }
}

type Raster = { id: string; x: number; y: number; w: number; h: number; bytes: Buffer }

function isolate(selectors: string) {
  return 'html,body{background:transparent!important} *:not(:is(' + selectors + '),:is(' + selectors + ') *){visibility:hidden!important} :is(' + selectors + '){visibility:visible!important}'
}

export async function captureComponent(page: Page, dir: string, id: string, selector: string,
  { parts = {}, padding = 0 }: { parts?: Record<string, string>; padding?: number } = {}) {
  named(id)
  if (!Number.isInteger(padding) || padding < 0) throw new Error('padding needs a nonnegative integer')
  const targets = Object.entries(parts).map(([name, sub]) => {
    named(name)
    if (name === 'back') throw new Error('back is reserved for the component')
    return { name, path: `:is(${selector}) :is(${sub})` }
  })
  const layers = [{ name: 'back', path: selector }, ...targets]
  const clips = await page.evaluate(async ({ layers, padding, exclude }) => {
    await document.fonts.ready
    const chosen: Element[] = []
    return layers.map(({ name, path }) => {
      const matches = document.querySelectorAll(path)
      if (matches.length !== 1) throw new Error(`${name} needs one match for ${path}, got ${matches.length}`)
      const el = matches[0]
      if (el.closest(exclude) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        throw new Error(`${name} must be visible and public`)
      if (chosen.some(other => other.contains(el) || el.contains(other))) throw new Error(`${name} overlaps a selected DOM branch`)
      if (name !== 'back') chosen.push(el)
      const r = el.getBoundingClientRect()
      const x = Math.floor(r.left) - padding, y = Math.floor(r.top) - padding
      const right = Math.ceil(r.right) + padding, bottom = Math.ceil(r.bottom) + padding
      if (!r.width || !r.height || x < 0 || y < 0 || right > innerWidth || bottom > innerHeight)
        throw new Error(`${name} needs a visible box inside the viewport including padding`)
      return { x, y, width: right - x, height: bottom - y }
    })
  }, { layers, padding, exclude: PRIVATE })
  const images: Raster[] = []
  for (const [i, { name, path }] of layers.entries()) {
    const clip = clips[i]
    const hide = i === 0 ? [PRIVATE, ...targets.map(target => target.path)].join(',') : PRIVATE
    const bytes = await hidden(page, hide, () => page.screenshot({
      clip, style: isolate(path), omitBackground: true, animations: 'disabled', caret: 'hide',
    }))
    images.push({ id: name, x: clip.x - clips[0].x, y: clip.y - clips[0].y, w: clip.width, h: clip.height, bytes })
  }
  return saveLayers(dir, id, images)
}

async function separate(page: Page, blank: Page, clip: Clip, original: Buffer, targets: ReturnType<typeof visibleContext>['targetsToLift']) {
  const w = original.readUInt32BE(16), h = original.readUInt32BE(20)
  const selectors = targets.map(t => t.path).join(',')
  const style = isolate(selectors)
  const back = await hidden(page, selectors, () => page.screenshot({ clip, animations: 'disabled' }))
  const front = await page.screenshot({ clip, animations: 'disabled', style, omitBackground: true })
  const result = await blank.evaluate(async ({ frames, boxes, w, h }) => {
    const images = await Promise.all(frames.map(async src => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + src
      await img.decode()
      return img
    }))
    if (images.some(im => im.width !== w || im.height !== h)) return null
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(images[0], 0, 0)
    const expected = ctx.getImageData(0, 0, w, h).data
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(images[2], 0, 0)
    const overlay = ctx.getImageData(0, 0, w, h).data
    ctx.drawImage(images[1], 0, 0)
    const plate = ctx.getImageData(0, 0, w, h).data
    const owner = new Uint8Array(w * h)
    const bounds = boxes.map(([x, y, width, height]) => ({ left: x, top: y, right: x + width, bottom: y + height, pixels: 0, changed: false }))
    let misses = 0
    for (let i = 0; i < owner.length; i++) {
      const k = i * 4
      const x = i % w, y = Math.floor(i / w)
      const change = Math.max(Math.abs(expected[k] - plate[k]), Math.abs(expected[k + 1] - plate[k + 1]), Math.abs(expected[k + 2] - plate[k + 2]))
      if (!overlay[k + 3]) {
        if (change <= 6) continue
        if (!boxes.some(([l, t, width, height]) => x >= l && x < l + width && y >= t && y < t + height)) {
          misses++
          continue
        }
      }
      let alpha = overlay[k + 3] / 255
      for (let c = k; c < k + 3; c++) {
        const delta = expected[c] - plate[c]
        if (delta > 0) alpha = Math.max(alpha, delta / (255 - plate[c]))
        if (delta < 0) alpha = Math.max(alpha, -delta / plate[c])
      }
      overlay[k + 3] = alpha * 255
      for (let c = k; c < k + 3; c++) overlay[c] = plate[c] + (expected[c] - plate[c]) / alpha
      let best = Infinity, id = 0
      for (let n = 0; n < boxes.length; n++) {
        const [l, t, width, height] = boxes[n]
        const dx = Math.max(l - x, x + 1 - l - width, 0)
        const dy = Math.max(t - y, y + 1 - t - height, 0)
        const distance = dx * dx + dy * dy
        if (distance < best) {
          best = distance
          id = n
        }
      }
      owner[i] = id + 1
      const b = bounds[id]
      b.left = Math.min(b.left, x)
      b.top = Math.min(b.top, y)
      b.right = Math.max(b.right, x + 1)
      b.bottom = Math.max(b.bottom, y + 1)
      b.pixels++
      if (change > 6) b.changed = true
    }
    if (bounds.some(b => !b.changed) || misses > bounds.reduce((sum, b) => sum + b.pixels, 0) / 200) return null
    return bounds.map(({ left, top, right, bottom }, index) => {
      const [cx, cy, width, height] = boxes[index]
      const px = Math.max(cx - left, right - cx - width)
      const py = Math.max(cy - top, bottom - cy - height)
      const x0 = cx - px, y0 = cy - py
      canvas.width = width + 2 * px
      canvas.height = height + 2 * py
      const crop = ctx.createImageData(canvas.width, canvas.height)
      for (let y = top; y < Math.min(bottom, h); y++) for (let x = left; x < Math.min(right, w); x++) {
        const i = y * w + x
        if (owner[i] !== index + 1) continue
        const k = ((y - y0) * canvas.width + x - x0) * 4
        for (let c = 0; c < 4; c++) crop.data[k + c] = overlay[i * 4 + c]
      }
      ctx.putImageData(crop, 0, 0)
      return { x: x0, y: y0, w: canvas.width, h: canvas.height, png: canvas.toDataURL().split(',')[1] }
    })
  }, { frames: [original, back, front].map(b => b.toString('base64')), w, h, boxes: targets.map(t => t.box) })
  if (!result) return null
  const used = new Set(['back'])
  return [
    { id: 'back', x: 0, y: 0, w, h, bytes: back },
    ...result.map(({ png, ...area }, i) => ({ ...area, id: materialId(targets[i].label, used), bytes: Buffer.from(png, 'base64') })),
  ]
}

export async function captureLayers(page: Page, blank: Page, clip: Clip, path: string) {
  return hidden(page, PRIVATE, async () => {
    const bytes = await page.screenshot({ clip, animations: 'disabled' })
    const scale = bytes.readUInt32BE(16) / clip.width
    const { controls, details, targetsToLift } = await page.evaluate(visibleContext, { clip, scale, path })
    const layers = targetsToLift.length ? await separate(page, blank, clip, bytes, targetsToLift) : null
    const issue = targetsToLift.length && !layers ? 'The controls did not match the original capture. No layers extracted.' : ''
    return { bytes, scale, controls, details, layers, issue }
  })
}

export function saveLayers(dir: string, id: string, images: Raster[]) {
  const { w, h } = images[0]
  mkdirSync(join(dir, 'pieces', id), { recursive: true })
  const layers = images.map(({ bytes, ...area }): Layer => {
    const src = join('pieces', id, area.id + '.png')
    writeFileSync(join(dir, src), bytes)
    return { ...area, image: { src }, parent: null, kind: 'image', opacity: 1, clips: false }
  })
  const piece: Piece = { id, w, h, layers, fonts: {}, states: {} }
  const path = join('pieces', id + '.json')
  writeFileSync(join(dir, path), JSON.stringify(piece, null, 1))
  return { piece, path }
}
