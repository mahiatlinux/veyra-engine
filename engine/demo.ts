import type { Edit } from './edit.ts'
import type { Beat } from './film.ts'
import { fromOklab, toHex, toOklab } from './motion/color.ts'
import { keystrokes, noise } from './motion/signals.ts'
import type { Area } from './proof.ts'
import type { Actor, World } from './world.ts'

const tasks = /\b(tasks?|to[- ]?dos?|reminders?|action items?|checklists?|projects?|follow[- ]?ups?)\b/i

function copy(edit: Edit) {
  return edit.header.beats.map((b) => b.words).join(' ')
}

function highlight(accent: string) {
  const [light, a, b] = toOklab(accent)
  return toHex(fromOklab([Math.max(light, 0.78), a, b, 1]))
}

function recorder(w: World, bar: Actor, edit: Edit, from: number, end: number, still: boolean) {
  const { ink, paper } = edit
  const tint = highlight(edit.accent)
  const button = w.shape({ parent: bar, x: -228, w: 86, h: 86, radius: 43, fill: tint })
  w.shape({ parent: button, w: 32, h: 32, radius: 9, fill: ink })
  const speech = noise(4.5, edit.header.seed)
  for (let i = 0; i < 29; i++) {
    const phase = (i - 14) / 14
    const wave = w.shape({ parent: bar, x: -35 + phase * 126, w: 5.6, h: 8, radius: 3, fill: phase > 0.6 ? paper : tint })
    wave.add({ h: (t) => {
      const at = Math.min(t, end) - i * 0.048
      return (1 - phase ** 2) * (14 + 64 * Math.abs(speech(at))) * (0.68 + 0.32 * Math.sin(11 * at + i))
    } })
  }
  w.text((t) => '0:' + String(Math.floor(Math.min(end, Math.max(t, from)) - from)).padStart(2, '0'),
    { parent: bar, slots: 4, x: 185, font: 'mono', wght: 510, size: 36, color: paper })
  if (!still) button.to({ scale: 0.81 }, { at: end - 0.1, time: 0.13 }).to({ scale: 1 }, { at: end, time: 0.23 })
}

function week(w: World, bar: Actor, edit: Edit, from: number, end: number, still: boolean) {
  const { ink, paper, accent } = edit
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  const selection = w.shape({ parent: bar, x: -246, w: 76, h: 108, radius: 31, fill: highlight(accent) })
  const span = end - from
  const move = Math.min(0.48, span * 0.4)
  const select = still ? from - 0.5 : from + span * 0.44
  selection.to({ x: 82 }, { at: select, time: move, bounce: 0.03 })
  for (const [i, day] of days.entries()) {
    const style = { parent: bar, x: (i - 3) * 82, font: 'ui', color: i ? paper : ink }
    const letter = w.text(day, { ...style, y: -25, size: 26, wght: 520 })
    const number = w.text(String(10 + i), { ...style, y: 19, size: 39, tracking: -0.03, wght: 625 })
    if (i === 0 || i === 4) w.all(letter, number).to({ color: i ? ink : paper }, { at: select + i * move * 0.12, time: move * 0.29 })
  }
  return still ? from : select + move * 0.69
}

function note(w: World, parent: Actor, edit: Edit, beats: Beat[], change: number, still: boolean) {
  const { ink, paper, accent, header } = edit
  const voice = edit.demo === 'voice'
  const task = !voice || tasks.test(copy(edit))
  const from = beats[0].from
  const to = beats.at(-1)!.to
  const extract = beats.find(b => b.from > from && tasks.test(b.words))
  if (voice && extract) change = extract.from
  const done = beats.find(b => b.from > change && /\b(done|finish(?:ed)?|complete[ds]?|check(?:ed)? (?:it |them )?off|tick(?:ed)? (?:it |them )?off)\b/i.test(b.words))
  const schedule = voice && task && beats.find(b => b.from > change && (!done || b.from < done.from) &&
    /\b(dates?|calendar|schedule[ds]?|scheduling|deadlines?|due|pick a day|choose a day)\b/i.test(b.words))
  const sheet = w.shape({ parent, w: 688, h: 364, y: -26, radius: 46, fill: paper, elev: 26 })
  const style = { parent: sheet, font: 'ui', color: ink, align: 'left' }
  const title = 'Book the studio'
  const date = schedule ? 'At 3 pm' : 'Friday at 3 pm'
  const typed = w.text(title, { ...style, size: 65, tracking: -0.035, wght: 610, x: -285, y: -78 })
  const time = w.text(date, { ...style, size: 54, tracking: -0.035, wght: 465, x: -285, y: 4 })
  const finish = task ? change : to
  if (!still) {
    const keys = keystrokes(title + date, 0, 1, header.seed)
    const span = finish - from
    const when = (i: number) => from + Math.min(span * 0.16, 0.22) + span * 0.76 * keys[i] / keys.at(-1)!
    for (const [index, text] of [typed, time].entries()) {
      const offset = index * title.length
      text.set({ typed: 0 }, from - 0.5)
      for (let i = 0; i < text.content(0).length; i++) text.set({ typed: i + 1 }, when(i + offset))
      const cursor = w.shape({ parent: sheet, x: -277, y: index ? 6 : -78, w: 5, h: 66, radius: 3, fill: accent, opacity: 0 })
      cursor.set({ opacity: 1 }, index ? when(offset) : from).set({ opacity: 0 }, index ? finish : when(title.length))
        .add({ x: (t) => text.caret(t)[0] })
    }
    sheet.set({ scale: 0.01, opacity: 0, y: 0 }, from - 0.5)
      .to({ scale: 1, y: -26, opacity: 1 }, { at: from, time: 0.42 })
  }
  const panel = { parent, y: 135, w: 600, h: 128, fill: ink, fill2: '#343338', gradMix: 1, stroke: '#ffffff44', strokeWidth: 2, elev: 20 }
  const bar = w.shape({ ...panel, radius: voice ? 64 : 40 })
  if (voice) recorder(w, bar, edit, from, finish, still)
  else week(w, bar, edit, from, finish, still)
  if (still) bar.set({ opacity: 0 }, finish)
  else bar.set({ y: 0, scale: 1.13 }, from - 0.5).to({ y: 135, scale: 1 }, { at: from + 0.08, time: 0.56 })
    .to({ y: 185, scale: 0.02, opacity: 0 }, { at: finish, time: 0.4, bounce: 0 }).set({ opacity: 0 }, finish + 0.5)
  if (!task) return
  const box = w.shape({ parent: sheet, x: -253, y: 6, w: 68, h: 68, radius: 34, fill: paper, stroke: ink, strokeWidth: 5, scale: 0.001 })
  const tick = w.shape({ parent: box, points: [[[-16, 0], [-4, 12], [18, -13]]], open: true, fill: '#00000000', stroke: paper, strokeWidth: 7, trimTo: 0 })
  const move = { at: change, time: 0.53, bounce: 0.04 }
  typed.to({ x: -187, y: -25 }, move)
  time.to({ x: -187, y: 47, scale: 0.82, ax: 0, color: '#66666a' }, move)
  sheet.to({ h: 234, y: 0 }, move)
  box.to({ scale: 1 }, { ...move, at: change + 0.06, bounce: 0.17 })
  if (schedule) {
    const { from: open, to: close } = schedule
    const picker = w.shape({ ...panel, radius: 40, opacity: 0 })
    const picked = week(w, picker, edit, open, close, still)
    const friday = 'Friday at 3 pm'
    time.say(picked, friday).set({ typed: friday.length }, picked)
    if (still) {
      picker.set({ opacity: 1 }, open).set({ opacity: 0 }, close)
      sheet.set({ y: -55 }, open).set({ y: 0 }, close)
    } else {
      const enter = { at: open - 0.08, time: 0.41, bounce: 0.04 }
      const leave = { at: close - 0.14, time: 0.32, bounce: 0 }
      sheet.to({ y: -55 }, enter).to({ y: 0 }, leave)
      picker.set({ y: 194, scale: 0.64 }, open - 0.2).to({ y: 135, scale: 1, opacity: 1 }, enter)
        .to({ y: 185, scale: 0.7, opacity: 0 }, leave)
      time.kick({ y: -110 }, picked)
      w.cue(picked, 'click-tap-soft', { gain: -5 })
    }
    if (!done) return
  }
  const at = done ? done.from + Math.min(0.3, (done.to - done.from) * 0.26) : change + (to - change) * 0.47
  if (still && done) {
    box.set({ scale: 1, fill: ink }, done.from)
    tick.set({ trimTo: 1 }, done.from)
    return
  }
  box.to({ scale: 0.8 }, { at: at - 0.09, time: 0.14 }).to({ scale: 1, fill: ink }, { at, time: 0.23 })
  tick.to({ trimTo: 1 }, { at: at + 0.03, time: 0.24 })
  if (!still) w.cue(at, 'click-button-soft', { gain: -3 })
}

function receipt(w: World, parent: Actor, edit: Edit, from: number, change: number, to: number, still: boolean) {
  const { ink, paper, accent } = edit
  const words = copy(edit)
  const divide = /\bsplits?\b/i.test(words)
  const recurring = !divide && /\bsubscriptions?\b/i.test(words)
  const sheet = w.shape({ parent, w: 608, h: 406, radius: 30, fill: paper, elev: 24 })
  const type = { parent: sheet, font: 'mono', size: 34, wght: 460, color: ink }
  const lines = recurring ? ['Storage', 'Hosting', 'Music'] : ['Pizza', 'Salad', 'Drinks']
  const prices = recurring ? [6, 24, 9] : [36, 12, 18]
  const total = prices.reduce((sum, n) => sum + n)
  const amount = (n: number) => '$' + n + '.00'
  const changed = change + (to - change) * 0.31
  const band = w.shape({ parent: sheet, y: recurring ? 9 : 137, w: 544, h: recurring ? 62 : 88, radius: 12, fill: highlight(accent), sx: 0.001, opacity: 0 })
  band.set({ opacity: 1 }, change).to({ sx: 1 }, { at: change, time: 0.4, bounce: 0 })
  for (const [i, item] of lines.entries()) {
    const y = -121 + i * 65
    const row = w.group({ parent: sheet, y })
    w.text(item, { parent: row, font: 'ui', size: 43, color: ink, wght: 535, tracking: -0.028, align: 'left', x: -236 })
    const value = w.text(amount(prices[i]), { ...type, parent: row, x: 236, align: 'right', slots: 6 })
    if (!still) row.set({ x: -60, opacity: 0 }, from - 0.5)
      .to({ x: 0, opacity: 1 }, { at: from + (change - from) * 0.31 * i, time: 0.4 })
    if (recurring && i === 2) {
      value.say(changed, amount(prices[i] + 3))
      value.kick({ y: -180 }, changed)
    }
  }
  for (let i = -8; i <= 8; i++) w.shape({ parent: sheet, x: i * 30, y: 72, w: 15, h: 2, fill: '#8c8b8a' })
  const label = w.text(recurring ? 'Monthly' : 'Total', { parent: sheet, x: -236, y: 137, align: 'left', font: 'ui', size: 46, tracking: -0.036, wght: 655, color: ink })
  const sum = w.text(amount(total), { ...type, x: 236, y: 137, align: 'right', size: 49, tracking: -0.045, wght: 685 })
  if (!still) sum.set({ opacity: 0 }, from - 0.5).set({ opacity: 1 }, from + (change - from) * 0.62)
    .kick({ y: -150 }, from + (change - from) * 0.62)
  if (divide) label.say(changed, 'Each of 3')
  if (recurring || divide) sum.say(changed, amount(divide ? total / 3 : total + 3))
  if (!still) w.cue(changed, 'click-tap-soft', { gain: -3 })
}

export function demo(w: World, edit: Edit, parent: Actor, areas: Area[], first: number, still: boolean) {
  const beats = edit.header.beats.slice(first, first + areas.length)
  const from = beats[0].from
  const to = beats.at(-1)!.to
  const change = beats.length > 1 ? beats[1].from : from + (to - from) * 0.48
  const root = w.group({ parent, order: 3, opacity: 0 })
  root.set({ opacity: 1 }, still ? from : from - 0.45).set({ opacity: 0 }, still ? to : to + 0.35)
  const body = w.group({ parent: root })
  for (const [i, { x, y, w: width, h: height }] of areas.entries()) {
    const pose = { x, y, scale: Math.min(width / 704, height / 450) }
    const at = beats[i].from
    if (still || !i) root.set(pose, still ? at : at - 0.45)
    else root.to(pose, { at: at - 0.29, time: 0.61, bounce: 0.02 })
  }
  if (!still) body.set({ y: 215, scale: 0.02, rz: 7 }, from - 0.45)
    .to({ y: 0, scale: 1, rz: 0 }, { at: from - 0.24, time: 0.61 })
    .add({ y: (t) => 8 * Math.sin(t * 1.82), rz: (t) => 1.1 * Math.cos(t * 1.44) })
    .to({ y: -245, scale: 0.01, rz: -11 }, { at: to - 0.18, time: 0.48, bounce: 0 })
  if (edit.demo === 'money') receipt(w, body, edit, from, change, to, still)
  else note(w, body, edit, beats, change, still)
}
