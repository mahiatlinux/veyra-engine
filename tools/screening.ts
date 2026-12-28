import { cutFrames, inPlay, type Beat, type Header } from '../engine/film.ts'
import type { Survey } from '../engine/survey.ts'

type Screen = { beats: Beat[]; frame: readonly number[]; detail: boolean }
type Observation = { t: number; message: string }

const REVIEW_STEPS = 18

export function hypeReview({ table, readable, findings }: Pick<Survey, 'table' | 'readable' | 'findings'>, header: Header, edges?: number[]) {
  const notes: string[] = []
  const still = findings.filter(f => f.rule === 'held-type').sort((a,b) => a.t - b.t)
  const examples = still.filter((f,i) => !i || f.t - still[i-1].t > 1).slice(0,4)
  if (examples.length) notes.push(examples.map(f => `${f.t.toFixed(1)}s ${f.message}`).join(' ') + ' Is the pause earning its time? Could a word take the action into the next view while the rest stays readable?')
  const reads = readable.filter(r => inPlay(header, r.t) && r.box[3] - r.box[1] > 76).toSorted((a,b) => a.t - b.t)
  for (let i = 2; i < reads.length; i++) {
    const run = reads.slice(i - 2, i + 1)
    const [a,b,c] = run.map(r => r.t)
    if (b - a < .35 || c - b < .35 || c - a > 6) continue
    const spread = (project: (box: number[]) => number) => {
      const values = run.map(r => project(r.box))
      return Math.max(...values) - Math.min(...values)
    }
    if (spread(([x,,r]) => (x+r)/2) > 140 || spread(([,y,,b]) => (y+b)/2) > 86 || spread(([,y,,b]) => Math.log(b-y)) > .36) continue
    const cadence = Math.abs((b-a)-(c-b)) < .15 ? ' at even intervals' : ''
    notes.push(`${a.toFixed(1)} to ${c.toFixed(1)}s. Three similar sized lines land in the same area${cadence}. Does the repetition build, or does the eye keep starting over?`)
    break
  }
  if (edges) {
    let best = 0, peak = -1
    for (let i = 8; i + 5 <= edges.length; i++) {
      if (!inPlay(header, i / 10)) continue
      const low = Math.max(...edges.slice(i, i+5))
      if (low >= .019) continue
      const earlier = edges.slice(i-8, i-1).sort((a,b) => a-b)[3]
      if (earlier - low <= .022) continue
      let end = i + 5
      while (end < edges.length && edges[end] < .02 && inPlay(header, end / 10)) end++
      if (end - i > best) {
        best = end - i
        peak = i
      }
    }
    if (best >= 10) notes.push(`${(peak/10).toFixed(1)}s. Detail at the edges drops sharply. Check if the open space is deliberate and what still connects the two shots.`)
  }
  const locked = findings.find(f => f.rule === 'local-motion' && inPlay(header, f.t))
  if (locked) notes.push(locked.message)
  let run = 0, longest = 0, end = 0
  for (const { t, fast, medium, slow } of table) {
    if (!inPlay(header, t) || (fast > 0 && medium + slow > 0)) {
      run = 0
      continue
    }
    run++
    if (run > longest) {
      longest = run
      end = t + .1
    }
  }
  if (longest >= REVIEW_STEPS) {
    const from = end - longest / 10
    notes.push(`Wide ${from.toFixed(1)} to ${end.toFixed(1)}s has the longest stretch without a fast tracked move overlapping a slower one. Check the picture. Does the pause build tension, or could a different layer take the lead sooner?`)
  }
  return notes.join('\n')
}

export function pace(samples: number[], header: Header) {
  const pauses: Observation[] = []
  let start = 0
  for (let i = 0; i <= samples.length; i++) {
    const t = i / 10
    if (i < samples.length && samples[i] < 0.04 && inPlay(header, t)) continue
    if (i - start >= REVIEW_STEPS) pauses.push({ t: start / 10, message: `Little visible change from ${(start/10).toFixed(1)} to ${t.toFixed(1)}s. Check the read. Can the next action start earlier?` })
    start = i + 1
  }
  const share = (limit: number) => Math.round(100 * samples.filter(v => v >= limit).length / Math.max(1, samples.length))
  return { pauses, summary: `Wide, 100 ms steps. At least 4% of the image changes in ${share(.04)}% of steps, at least 12% in ${share(.12)}%, at least 25% in ${share(.25)}%.` }
}

export function screen({ beats, frame: [width, height], detail }: Screen) {
  const survey = window.stage.survey()
  const errors = survey.findings.filter(f => f.severity === 'error').map(f => ({ t: f.t, message: f.message }))
  const concerns: Observation[] = survey.findings
    .filter(f => f.rule === 'soft-screen' || f.rule === 'ui-contact' || detail && (f.rule === 'repeated-entry' || f.rule === 'static-changes'))
    .map(f => ({ t: f.t, message: f.message }))
  if (detail) {
    const caps = survey.spans.filter(s => s.cap > .055 && s.to - s.from > .18 && !/[a-z]/.test(s.words) && s.words.replace(/[^A-Z]/g, '').length >= 5)
    if (caps.length) concerns.push({ t: caps[0].from, message: `Check casing on ${caps.slice(0, 4).map(s => s.words).join(', ')}. Use sentence case except for required product or user copy.` })
  }
  const pages: { t: number; id: string }[] = []
  const view = (t: number) => {
    const { seen } = window.stage.look(t)
    const actors = new Map(seen.map(a => [a.id, a]))
    const visible = new Map<string, { size: number; actor: typeof seen[number] }>()
    const contents: string[] = []
    for (const a of seen) {
      if (a.kind === 'group' || !a.inFront || a.words === '') continue
      const [x, y, r, b] = a.box
      const w = Math.min(width / 2, r) - Math.max(-width / 2, x)
      const h = Math.min(height / 2, b) - Math.max(-height / 2, y)
      if (w <= 0 || h <= 0) continue
      const chain = [a.id]
      let node = a
      while (node.parent && actors.has(node.parent)) {
        node = actors.get(node.parent)!
        chain.push(node.id)
      }
      if (node.parent) continue
      const size = w * h / (width * height)
      for (const id of chain) {
        const other = visible.get(id)
        if (!other || size > other.size) visible.set(id, { size, actor: a })
      }
      if (size > 0.001 && (a.words !== undefined || a.image)) contents.push(JSON.stringify([a.id, a.words, a.shot]))
    }
    return { actors, visible, contents: contents.join() }
  }
  const check = (ids: string[], t: number, role: string) => {
    const { actors, visible } = view(t)
    for (const id of ids) if (!visible.has(id)) {
      const actor = actors.get(id)
      errors.push({ t, message: `${role} ${id} outside ${width}x${height} or hidden${actor ? ' (box ' + actor.box + ')' : ''}.` })
    }
    return visible
  }
  const range = (values: number[]) => Math.max(...values) - Math.min(...values)
  const turns = (values: number[], min: number) => {
    let last = values[0], way = 0, count = 0
    for (const v of values) {
      if (Math.abs(v - last) < min) continue
      if ((v - last) * way < 0) count++
      way = Math.sign(v - last)
      last = v
    }
    return count
  }
  for (const [k, b] of beats.entries()) {
    const mid = (b.from + b.to) / 2
    const visible = check(b.focus, mid, 'focus')
    if (k && b.carries.length) {
      const span = Math.min(0.08, (b.from - beats[k - 1].from) / 2, (b.to - b.from) / 2)
      check(b.carries, b.from - span, 'carry')
      check(b.carries, b.from + span, 'carry')
    }
    if (!detail || b.hold || b.to - b.from < 1.4) continue
    const focus = visible.get(b.focus[0])
    if (!focus) continue
    const { id, words } = focus.actor
    const margin = Math.min((b.to - b.from) * 0.23, 0.55)
    const moments = survey.table.filter(r => r.t >= b.from + margin && r.t <= b.to - margin)
    const track: (typeof focus.actor)[] = []
    let contents: string | undefined
    for (const { t } of moments) {
      const sample = view(t)
      const subject = sample.visible.get(id)
      if (!subject || contents !== undefined && sample.contents !== contents) break
      track.push(subject.actor)
      contents = sample.contents
    }
    if (track.length !== moments.length) continue
    const x = track.map(a => (a.box[0] + a.box[2]) / 2)
    const y = track.map(a => (a.box[1] + a.box[3]) / 2)
    const sizes = track.map(a => a.edge)
    const angles = track.map(a => a.angle)
    if (range(x) > width * 0.09 || range(y) > height * 0.09 || range(sizes) > Math.max(...sizes) * 0.16 || range(angles) > 14) continue
    const [axis, reversals] = Object.entries({
      rotation: turns(angles, 0.5), horizontal: turns(x, 4), vertical: turns(y, 4), width: turns(sizes, 6),
    }).sort((a, b) => b[1] - a[1])[0]
    if (reversals >= 3) concerns.push({ t: mid, message: `${id} reverses ${reversals} times (${axis}) while framing, text and footage stay similar. Replace idle rocking with a change in the task or a clean hold.` })
    if (words && track.length >= 10) pages.push({ t: mid, id })
  }
  if (pages.length >= 3 && pages.length >= beats.length * 0.6) concerns.push({
    t: pages[0].t, message: `The subjects ${pages.map(p => p.id).join(', ')} read like stationary headlines. Their framing barely changes. Show the operation inside the frame. Preserve required copy and change what the words do.`,
  })
  return { survey, errors, concerns }
}

export function transitionRows(header: Header) {
  const { fps, duration, beats } = header
  const end = Math.round(duration * fps)
  const cuts = cutFrames(header, fps)
  for (const b of beats.slice(1)) cuts.add(Math.ceil(b.from * fps))
  const points = [0, ...[...cuts].filter(n => n > 0 && n < end).sort((a, b) => a - b), end]
  return points.slice(1, -1).map((frame, i) => {
    const before = Math.min(Math.round(0.36 * fps), frame - points[i] - 1)
    const after = Math.min(Math.round(0.36 * fps), points[i + 2] - frame - 1)
    return [-1 - before, -1 - Math.round(before * 0.4), -1, 0, Math.round(after * 0.4), after].map(d => (frame + d) / fps)
  })
}

export function detailTimes(survey: Survey, duration: number, incidents: number[]) {
  const live = survey.table.filter(row => row.t > 0 && row.t < duration)
  const busiest = live.toSorted((a, b) => b.fast - a.fast || b.medium - a.medium)[0]
  const contacts = survey.sound.cues.filter(c => /click|latch|return/.test(c.sound))
  const moments = [...incidents, ...survey.contacts.map(c => c.at), ...contacts.map(c => c.t), ...survey.sound.cues.map(c => c.t), ...live.filter(r => r.fast).map(r => r.t)]
  const selected: number[] = []
  for (const t of moments) {
    if (t < 0 || t >= duration || selected.some(at => Math.abs(t - at) < Math.max(0.4, duration / 6))) continue
    selected.push(t)
    if (selected.length === 3) break
  }
  if (busiest && (busiest.medium || busiest.fast) && selected.every(t => Math.abs(t - busiest.t) >= 0.4)) selected.push(busiest.t)
  return selected.sort((a, b) => a - b).flatMap(t => {
    const start = Math.max(0, Math.min(t - 0.1, duration - 0.25))
    return Array.from({ length: 6 }, (_, i) => start + i / 24)
  })
}
