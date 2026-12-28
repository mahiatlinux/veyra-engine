import type { Layer } from '../../engine/ui.ts'

export type RawFont = { family: string; weight: number; italic: boolean; stack: string }
export type RawLayer = Layer & { rawFont?: RawFont; raster?: { kind: 'svg' | 'img' | 'canvas' | 'css'; data: string; w: number; h: number } }
export type Found = { path: string; name: string; x: number; y: number; w: number; h: number; radius: number; score: number }
export type Control = { name: string; x: number; y: number; left: number; top: number }

export function walk(rootPath: string): { w: number; h: number; layers: RawLayer[] } {
  const root = document.querySelector(rootPath)
  if (!root) throw new Error(`nothing matches ${rootPath}`)
  const origin = root.getBoundingClientRect()
  const layers: RawLayer[] = []
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const pen = probe.getContext('2d', { willReadFrequently: true })!
  const hex = (css: string, under = 'transparent'): string => {
    pen.clearRect(0, 0, 1, 1)
    for (const c of [under, css]) {
      pen.fillStyle = c
      pen.fillRect(0, 0, 1, 1)
    }
    const d = pen.getImageData(0, 0, 1, 1).data
    return `#${[...d].map((v) => v.toString(16).padStart(2, '0')).join('')}`
  }
  const opaque = (c: string) => !c.endsWith('00')
  const round = (v: number) => Math.round(v * 100) / 100

  const pathOf = (el: Element): string => {
    const parts: string[] = []
    for (let e: Element | null = el; e && e !== root; e = e.parentElement) parts.unshift(`${e.tagName.toLowerCase()}${[...e.parentElement!.children].indexOf(e)}`)
    return parts.join('.') || 'root'
  }

  const visit = (el: Element, parent: string | null, inherited: number): void => {
    const s = getComputedStyle(el)
    if (s.display === 'none') return
    const shown = s.visibility !== 'hidden'
    const r = el.getBoundingClientRect()
    const opacity = inherited * Number(s.opacity)
    const at = { x: round(r.x - origin.x), y: round(r.y - origin.y), w: round(r.width), h: round(r.height) }
    const id = pathOf(el)
    let holder = parent
    const inside = r.width > 0.5 && r.height > 0.5 && at.x < origin.width && at.y < origin.height && at.x + at.w > 0 && at.y + at.h > 0
    if (shown && inside && opacity > 0.01) {
      const tag = el.tagName.toLowerCase()
      if (tag === 'svg' || tag === 'img' || tag === 'canvas' || tag === 'video') {
        let data = ''
        let kind: 'svg' | 'img' | 'canvas' = 'canvas'
        if (tag === 'svg') {
          const copy = el.cloneNode(true) as SVGElement
          const olds = [el, ...el.querySelectorAll('*')]
          const news = [copy, ...copy.querySelectorAll('*')] as SVGElement[]
          olds.forEach((o, i) => {
            const c = getComputedStyle(o)
            for (const k of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'color', 'fill-rule', 'stroke-dasharray']) news[i].style.setProperty(k, c.getPropertyValue(k))
          })
          copy.setAttribute('width', String(r.width))
          copy.setAttribute('height', String(r.height))
          copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
          data = copy.outerHTML
          kind = 'svg'
        } else if (tag === 'img') {
          data = (el as HTMLImageElement).currentSrc
          kind = 'img'
        } else {
          const c = document.createElement('canvas')
          const source = el as HTMLCanvasElement | HTMLVideoElement
          c.width = source instanceof HTMLVideoElement ? source.videoWidth : source.width
          c.height = source instanceof HTMLVideoElement ? source.videoHeight : source.height
          c.getContext('2d')!.drawImage(source, 0, 0)
          data = c.toDataURL('image/png')
        }
        const radius = Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2)
        if (data) layers.push({ id, parent, kind: 'image', ...at, opacity, clips: false, box: { fill: '#00000000', radius }, raster: { kind, data, w: r.width, h: r.height } })
        return
      }
      const fill = hex(s.backgroundColor)
      const gradient = /linear-gradient/.test(s.backgroundImage) ? (s.backgroundImage.match(/(rgba?|oklch|oklab|color|lab|lch|hsla?)\([^()]*\)|#[0-9a-f]{3,8}/gi) ?? []) : []
      const picture = /url\("?([^")]+)"?\)/.exec(s.backgroundImage)
      const border = [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth].map(parseFloat)
      const stroke = hex(s.borderTopColor)
      const framed = border.every((b) => b > 0) && opaque(stroke)
      const shadow = /(rgba?\([^)]*\)|oklch\([^)]*\)|color\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/g
      const lift = [...s.boxShadow.matchAll(shadow)].filter((m) => opaque(hex(m[1])) && parseFloat(m[4]) > 0).reduce((m, k) => Math.max(m, parseFloat(k[4])), 0)
      const spills = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
      const clips = /hidden|clip|auto|scroll/.test(s.overflowX + s.overflowY) && (spills || parseFloat(s.borderTopLeftRadius) > 0)
      const corners = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map((v) => Math.min(parseFloat(v) * (v.endsWith('%') ? r.width / 100 : 1), r.width / 2, r.height / 2))
      const radius = Math.max(...corners)
      if (opaque(fill) || gradient.length > 1 || framed || lift > 0 || picture || (clips && id !== 'root') || id === 'root') {
        const angle = /(-?[\d.]+)deg/.exec(s.backgroundImage)
        layers.push({
          id, parent, kind: 'box', ...at, opacity, clips,
          box: {
            fill: gradient.length > 1 ? hex(gradient[0], s.backgroundColor) : fill,
            ...(gradient.length > 1 ? { fill2: hex(gradient.at(-1)!, s.backgroundColor), gradAngle: (angle ? parseFloat(angle[1]) : 180) - 90 } : {}),
            radius: round(radius),
            ...(radius > 0 && corners.some((c) => c !== radius) ? { corners: corners.map((c) => round(c / radius)) as [number, number, number, number] } : {}),
            ...(framed ? { stroke, strokeWidth: border[0] } : {}),
            ...(lift > 0 ? { elev: round(Math.min(60, lift * 0.6)) } : {}),
          },
        })
        holder = id
        border.forEach((b, i) => {
          if (framed || b <= 0) return
          const c = hex([s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor][i])
          if (!opaque(c)) return
          const line = [{ ...at, h: b }, { ...at, x: at.x + at.w - b, w: b }, { ...at, y: at.y + at.h - b, h: b }, { ...at, w: b }][i]
          layers.push({ id: `${id}.edge${i}`, parent: holder, kind: 'box', ...line, opacity, clips: false, box: { fill: c, radius: 0 } })
        })
        if (picture && !gradient.length) layers.push({ id: `${id}.bg`, parent: holder, kind: 'image', ...at, opacity, clips: false, box: { fill: '#00000000', radius: round(radius) }, raster: { kind: 'img', data: new URL(picture[1], location.href).href, w: r.width, h: r.height } })
      }
      const field = el as HTMLInputElement
      if (/^(input|textarea)$/.test(tag) && !/checkbox|radio|range|hidden|file/.test(field.type)) {
        const words = field.value || field.placeholder
        const size = parseFloat(s.fontSize)
        if (words) layers.push(textLayer(`${id}.value`, words, { x: at.x + parseFloat(s.paddingLeft) + border[3], y: at.y + at.h / 2 - size * 0.6, w: at.w, h: size * 1.2 }, s, field.value ? s.color : getComputedStyle(el, '::placeholder').color, holder, opacity))
      }
    }
    el.childNodes.forEach((n, i) => {
      if (n.nodeType === Node.TEXT_NODE && shown && opacity > 0.01) lines(n as Text, `${id}.t${i}`, s, holder, opacity)
      else if (n.nodeType === Node.ELEMENT_NODE) visit(n as Element, holder, opacity)
    })
    if (el.shadowRoot) for (const c of el.shadowRoot.children) visit(c, holder, opacity)
  }

  const textLayer = (id: string, words: string, box: { x: number; y: number; w: number; h: number }, s: CSSStyleDeclaration, color: string, parent: string | null, opacity: number): RawLayer => {
    const size = parseFloat(s.fontSize)
    const cased = s.textTransform === 'uppercase' ? words.toUpperCase() : s.textTransform === 'lowercase' ? words.toLowerCase() : s.textTransform === 'capitalize' ? words.replace(/\b\w/g, (c) => c.toUpperCase()) : words
    return {
      id, parent, kind: 'text', x: round(box.x), y: round(box.y), w: round(box.w), h: round(box.h), opacity, clips: false,
      text: { string: cased, font: '', size, color: hex(color), tracking: round((parseFloat(s.letterSpacing) || 0) / size * 1000) / 1000 },
      rawFont: { family: s.fontFamily.split(',')[0].replace(/["']/g, '').trim(), weight: Number(s.fontWeight), italic: s.fontStyle === 'italic', stack: s.fontFamily },
    }
  }

  const lines = (node: Text, id: string, s: CSSStyleDeclaration, parent: string | null, opacity: number): void => {
    const all = node.data
    if (!all.trim()) return
    const range = document.createRange()
    let line: { from: number; to: number; box: DOMRect } | null = null
    const done: { from: number; to: number; box: DOMRect }[] = []
    for (let i = 0; i < all.length; i++) {
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const r = range.getClientRects()[0]
      if (!r || (r.width === 0 && !all[i].trim())) continue
      if (line && Math.abs(r.top - line.box.top) < r.height * 0.5) line.to = i + 1
      else {
        line = { from: i, to: i + 1, box: r }
        done.push(line)
      }
    }
    done.forEach((l, k) => {
      const part = all.slice(l.from, l.to)
      const trimmed = part.trim().replace(/\s+/g, ' ')
      if (!trimmed) return
      range.setStart(node, l.from + part.length - part.trimStart().length)
      range.setEnd(node, l.to - part.length + part.trimEnd().length)
      const r = range.getBoundingClientRect()
      const box = { x: r.x - origin.x, y: r.y - origin.y, w: r.width, h: r.height }
      if (box.x + box.w < 0 || box.y + box.h < 0 || box.x > origin.width || box.y > origin.height || box.w < 1) return
      layers.push(textLayer(`${id}.${k}`, trimmed, box, s, s.webkitTextFillColor || s.color, parent, opacity))
    })
  }

  visit(root, null, 1)
  return { w: round(origin.width), h: round(origin.height), layers }
}

export function scout(limit: number): Found[] {
  const found: (Found & { el: Element })[] = []
  const cssPath = (el: Element): string => {
    const parts: string[] = []
    for (let e: Element | null = el; e && e !== document.documentElement; e = e.parentElement) parts.unshift(`${CSS.escape(e.tagName.toLowerCase())}:nth-child(${[...e.parentElement!.children].indexOf(e) + 1})`)
    return `html > ${parts.join(' > ')}`
  }
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    if (el.closest('[data-private]')) continue
    if (r.width < 120 || r.height < 36 || r.width > 1100 || r.height > 900) continue
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.1) continue
    const filled = !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || s.backgroundImage !== 'none'
    const framed = parseFloat(s.borderTopWidth) > 0 || s.boxShadow !== 'none'
    const round = parseFloat(s.borderTopLeftRadius) > 3
    if (!((filled || framed) && (round || framed))) continue
    const text = el instanceof HTMLElement ? el.innerText.trim() : ''
    const controls = el.querySelectorAll('button, input, select, a, [role=button], [role=switch], [role=tab]').length
    const art = el.querySelectorAll('img, svg, canvas, video').length
    const variety = Math.min(text.length, 160) / 160 + Math.min(controls, 6) / 5 + Math.min(art, 6) / 5
    if (text.length < 2 && art === 0) continue
    const heading = el.querySelector('h1,h2,h3,h4,[role=heading]')
    const name = el.getAttribute('aria-label')
    const label = el.querySelector('[data-private]') ? el.tagName.toLowerCase()
      : name !== null ? name : heading instanceof HTMLElement ? heading.innerText : text.split('\n')[0]
    const size = r.width * r.height
    found.push({ el, path: cssPath(el), name: label.slice(0, 40), x: r.x, y: r.y, w: r.width, h: r.height, radius: parseFloat(s.borderTopLeftRadius), score: variety * (size > 12000 ? 1 : 0.6) * (size > 500000 ? 0.6 : 1) })
  }
  found.sort((a, b) => b.score - a.score)
  const kept: typeof found = []
  const looks = new Map<string, number>()
  for (const f of found) {
    const look = `${f.el.tagName}${f.el.className}${Math.round(f.w / 40)}`
    const twins = looks.get(look) ?? 0
    const nested = kept.some((k) => (k.el.contains(f.el) || f.el.contains(k.el)) && Math.min(k.w * k.h, f.w * f.h) / Math.max(k.w * k.h, f.w * f.h) > 0.55)
    if (nested || twins >= 2) continue
    looks.set(look, twins + 1)
    kept.push(f)
    if (kept.length >= limit) break
  }
  return kept.map(({ el: _, ...f }) => f)
}

export function controls(): Control[] {
  const seen: (Control & { el: Element })[] = []
  for (const el of document.querySelectorAll('button, a[href], input, textarea, select, summary, [role=button], [role=tab], [role=menuitem], [role=option], [role=switch], [role=checkbox], [role=link], [role=combobox], [contenteditable=true]')) {
    const r = el.getBoundingClientRect()
    if (r.width < 6 || r.height < 6 || r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) continue
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.1 || s.pointerEvents === 'none') continue
    const [x, y] = [Math.min(innerWidth - 1, Math.max(0, r.x + r.width / 2)), Math.min(innerHeight - 1, Math.max(0, r.y + r.height / 2))]
    const top = document.elementFromPoint(x, y)
    if (!top || !(el.contains(top) || top.contains(el))) continue
    if (seen.some((k) => k.el.contains(el) || el.contains(k.el))) continue
    const field = el as HTMLInputElement
    const said = (el.getAttribute('aria-label') ?? el.getAttribute('title') ?? field.placeholder ?? '') || (el as HTMLElement).innerText?.trim().split('\n')[0] || ''
    const kind = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.getAttribute('contenteditable') ? 'field' : el.tagName === 'A' ? 'link' : (el.getAttribute('role') ?? el.tagName.toLowerCase())
    seen.push({ el, name: `${kind} "${said.slice(0, 36)}"`, x, y, left: Math.max(0, r.x), top: Math.max(0, r.y) })
    if (seen.length >= 60) break
  }
  return seen.map(({ el: _, ...c }) => c)
}
