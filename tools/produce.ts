import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Piece, Take } from '../engine/ui.ts'
import { FRAMES, type Format } from '../engine/world.ts'
import { type materials, sourceList } from './ingest/material.ts'
import { sheet } from './render.ts'
import { detailTimes, hypeReview, pace, screen, transitionRows } from './screening.ts'
import { Stage } from './stage.ts'

export const formats = Object.keys(FRAMES) as Format[]
export const tagOf = (format: Format) => format.replace(':', 'x')

export function describeSources(dir: string, inputs: Awaited<ReturnType<typeof materials>>) {
  const sources = sourceList(inputs)
  return sources.map((m) => {
    const data = [m.kind, m.id, `${m.w}x${m.h}`, `focus xywh ${m.focus.map(Math.round)}`]
    if (m === inputs.logo) data.push('logo')
    if (m.radius) data.push(`corner radius ${Math.round(m.radius)}`)
    if (m.base) data.push(`base ${m.base}`)
    if (m.palette) {
      const colors = m.palette.filter(c => c !== m.base)
      if (colors.length) data.push(`swatches ${colors.join(' ')}`)
    }
    if (m.controls) for (const c of m.controls) data.push(`${c.label} ${c.box}`)
    if (m.details) for (const d of m.details) data.push(`visible ${d.label} ${d.box}`)
    if (m.kind === 'piece') {
      const piece = JSON.parse(readFileSync(join(dir, m.path), 'utf8')) as Piece
      const controls = piece.layers[0].id === 'back' && piece.layers.every(l => l.kind === 'image')
      if (controls) data.push('Real pixel layers. back excludes controls. Centers local to piece.')
      for (const l of piece.layers) {
        const label = l.text ? l.text.string.trim().replace(/\s+/g, ' ').slice(0, 60) : l.kind
        const center = controls ? ` center ${l.x + (l.w - m.w) / 2},${l.y + (l.h - m.h) / 2}` : ''
        data.push(`${l.id} ${[l.x, l.y, l.w, l.h].map(Math.round)} ${label}${center}`)
      }
    }
    if (m.kind === 'take') {
      const take = JSON.parse(readFileSync(join(dir, m.path, 'take.json'), 'utf8')) as Take
      data.push(`${take.sharp.toFixed(2)} pixels per window unit, ${take.shots.length} frames at 60fps, ${(take.shots.length / 60).toFixed(2)}s`)
      if (m.timeline) data.push(...m.timeline.map(line => line.trim()))
    }
    const budget = Math.min(1800, Math.floor(9000 / sources.length))
    let result = data[0]
    for (const part of data.slice(1)) {
      if (result.length + part.length + 3 > budget) break
      result += ' | ' + part
    }
    return result
  })
}

const PREVIEW_SCALE = 1 / 6

export async function proof(dir: string, times: number[], hype = false) {
  const stage = await Stage.open(dir, '16:9', PREVIEW_SCALE)
  try {
    const { beats, duration } = stage.info.header
    const keys = times.length ? times : beats.map(b => (b.from + b.to) / 2)
    if (!keys.length || !keys.every(t => Number.isFinite(t) && t >= 0 && t < duration))
      throw new Error(`proof needs beat markers or times in [0, ${duration})`)
    const pages = await stage.workers(formats.slice(1), PREVIEW_SCALE)
    const reports = await Promise.all(pages.map(async (page, i) => {
      const format = formats[i]
      const { survey, errors, concerns } = await page.evaluate(screen, { beats, frame: FRAMES[format], detail: i === 0 })
      const tag = tagOf(format)
      const out = join(dir, 'work', `proof-${tag}.png`)
      const measure = i === 0 && !times.length
      const lines: string[] = []
      if (measure) {
        const { values, edges } = await page.evaluate(() => window.stage.activity())
        const { summary, pauses } = pace(values, stage.info.header)
        concerns.push(...pauses)
        lines.push(summary)
        if (hype) {
          const passage = hypeReview(survey, stage.info.header, edges)
          if (passage) lines.push(passage)
        }
      }
      const palette = await sheet({ page }, keys, Math.min(i === 1 ? 6 : 4, keys.length), 4, out, i === 0 ? 'palette' : 'strip')
      const issues = [...errors, ...concerns]
      lines.unshift(`${format} ${errors.length} errors. ${concerns.length} concerns. ${out}`)
      if (palette) lines.push('Sampled colours, largest area first. ' + palette)
      for (const f of issues.slice(0, 5)) lines.push(`${f.t.toFixed(2)}s ${f.message}`)
      if (measure) {
        const transitions = transitionRows(stage.info.header).map(times => ({ times, label: times[3].toFixed(2) + 's' }))
        const contacts = survey.contacts.map(c => ({ times: c.times, label: c.id + ' ' + c.at.toFixed(2) + 's' }))
        for (const [name, rows] of Object.entries({ contacts, transitions })) {
          for (let k = 0; k < rows.length; k += 10) {
            const batch = rows.slice(k, k + 10)
            const path = join(dir, 'work', `proof-${name}-${tag}-${1 + k / 10}.png`)
            await sheet({ page }, batch.flatMap(r => r.times), 6, 10, path)
            lines.push(`${path} rows cross ${batch.map(r => r.label).join(', ')}`)
          }
        }
      }
      if (i === 0 || issues.length) {
        const detail = detailTimes(survey, duration, issues.map(f => f.t))
        if (detail.length) {
          const strip = join(dir, 'work', `proof-motion-${tag}.png`)
          await sheet({ page }, detail, 6, 12, strip)
          lines.push(`${strip} rows start at ${detail.filter((_, k) => k % 6 === 0).map(t => t.toFixed(2)).join(', ')}s`)
        }
      }
      return lines.join('\n')
    }))
    return [`Poses in seconds ${keys.map(t => t.toFixed(2)).join(', ')}`, ...reports].join('\n')
  } finally {
    await stage.close()
  }
}
