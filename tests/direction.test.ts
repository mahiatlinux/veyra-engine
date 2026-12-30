import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import still from './still/film.ts'
import { survey } from '../engine/survey.ts'
import { World } from '../engine/world.ts'
import { selectPresets } from '../tools/direction.ts'
import { face } from '../tools/fonts.ts'
import { hypeReview } from '../tools/screening.ts'

test('presets blend in order, with a separate review for each intent', () => {
  const style = selectPresets(['launch-hype', 'showcase', 'launch-hype'])
  assert.deepEqual(style.names, ['launch-hype', 'showcase'])
  assert.match(style.guidance, /brief overrides every preset/)
  assert.match(style.guidance, /Mix typefaces freely.*Avoid defaulting to italics.*requested.*scene/)
  assert.match(style.guidance, /launch-hype.*\nshowcase/)
  assert.match(style.review, /rush.*recognise the app/)
  assert.deepEqual(selectPresets([]), { names: [], guidance: '', review: '' })
  assert.throws(() => selectPresets(['constructor']), /Unknown preset/)
  assert.throws(() => selectPresets(['clean', 'unknown']), /Unknown preset/)
})

test('directors can combine techniques and consult the wider study library separately', () => {
  const run = (...names: string[]) => execFileSync(process.execPath, ['film', 'skills', ...names], { encoding: 'utf8', stdio: 'pipe' })
  const index = run().trim().split('\n')
  const names = index.map(s => s.split(' | ')[0])
  assert.deepEqual(names, [
    'scope', 'rebuild', 'framing', 'camera', 'focus', 'timing', 'type', 'click', 'touch', 'state', 'input',
    'handoff', 'edit', 'form', 'depth', 'physics', 'material', 'footage', 'sound', 'finish', 'sources', 'studies',
  ])
  assert.match(index.join('\n'),/bold, distinct gestures.*quieter brief.*deliberate pattern/)
  assert.match(index.join('\n'),/each display phrase.*recurring motif/)
  const blend = run('focus', 'type', 'sound')
  assert.match(blend, /Mix typefaces freely.*Avoid defaulting to italics/)
  assert.match(blend, /shutterBoost/)
  assert.match(blend, /aperture:24/)
  assert.match(blend, /word.set/)
  assert.match(blend, /glyphs.stagger/)
  assert.match(blend, /w.drops/)
  assert.doesNotMatch(blend, /room.drop|camera.moveTo/)
  const scope = run('scope')
  const studies = run('studies')
  const archive: {lesson:string}[] = JSON.parse(readFileSync(new URL('../guide/edits.json', import.meta.url), 'utf8'))
  assert.deepEqual(studies.trim().split('\n').slice(3), archive.map(s => s.lesson))
  assert.equal(new Set(archive.map(s => s.lesson)).size, archive.length)
  assert.doesNotMatch(studies,/\.mp4|https?:|[0-9]:[0-9]|agentica|Venmo|Liquid AI|Orbit|Butterfly through type/i)
  assert.match(scope, /full launch.*focused brief/)
  assert.match(scope, /Match the pace separately/)
  const examples = run('touch', 'input', 'touch')
  assert.equal(examples.match(/press[(]chip/g)!.length, 1)
  assert.match(examples, /typeIn[(]line/)
  assert.doesNotMatch(examples, /wrendesk|Riffle|click-mouse/)
  assert.throws(() => run('constructor'), /Unknown skill/)
})

test('the source command reads only the three originals and passages match their scripts', () => {
  const run = (...args: string[]) => execFileSync(process.execPath, ['film', ...args], { encoding: 'utf8', stdio: 'pipe' })
  const passages = run('skills', 'sources')
  const films = ['agentica-hype-native', 'agentica-hype-sol', 'agentica-native']
  assert.deepEqual([...passages.matchAll(/^films\/([^/]+)\/film\.ts$/gm)].map(match => match[1]), films)
  for (const film of films) {
    const source = run('source', film)
    assert.equal(source, readFileSync(new URL(`../films/${film}/film.ts`, import.meta.url), 'utf8'))
    const section = passages.split(`films/${film}/film.ts\n`)[1].split('\n\n')[0]
    const spans = [...section.matchAll(/^Lines (\d+)-(\d+)$/gm)]
    assert.ok(spans.length > 0)
    for (const [label, start, end] of spans)
      assert.ok(section.includes([label, ...source.split('\n').slice(Number(start) - 1, Number(end))].join('\n')))
  }
  for (const name of ['agentica-hype-native-2', '../agentica-native', 'constructor'])
    assert.throws(() => run('source', name), /Unknown source/)
})

test('the preset menu and blend preview run without a model', () => {
  const run = (...args: string[]) => execFileSync(process.execPath, ['film', ...args], { encoding: 'utf8', stdio: 'pipe' })
  const lines = run('presets').trim().split('\n')
  const names = lines.map(line => line.split(' ')[0])
  assert.deepEqual(names, ['launch-hype', 'showcase', 'informative', 'simple', 'clean', 'cinematic', 'editorial', 'playful'])
  assert.equal(new Set(names.map(name => selectPresets([name]).review)).size, names.length)
  const blend = run('presets', 'simple', 'clean')
  assert.match(blend, /simple.*\nclean/)
  assert.match(blend, /single image.*busiest handoff/)
  assert.throws(() => run('presets', 'invalid'), /Unknown preset/)
  assert.throws(() => run('final', 'A film', '--preset', 'clean'), /Use --preset with proof/)
  assert.throws(() => run('constructor'), /Unknown command/)
})

function reviewHeader() {
  const beat = { ...still.header.beats[0], hold: false }
  return { ...still.header, duration: 8, beats: [{ ...beat, to: 2.31 }, { ...beat, from: 2.31, to: 8 }] }
}

test('hype review locates the longest gap between overlapping speeds and respects holds and the closing read', () => {
  const header = reviewHeader()
  const table = Array.from({ length: 80 }, (_, i) => ({
    t: i / 10, changing: ['control', 'label'], fast: 1, medium: 0, slow: 1,
  }))
  assert.equal(hypeReview({ table, readable: [], findings: [] }, header), '')
  for (const row of table.slice(0, 19)) Object.assign(row, { fast: 0, slow: 2 })
  for (const row of table.slice(23, 45)) Object.assign(row, { fast: 2, slow: 0 })
  for (const row of table.slice(58)) Object.assign(row, { fast: 0, slow: 2 })
  assert.match(hypeReview({ table, readable: [], findings: [] }, header), /2.3 to 4.5s/)
  header.beats[1].hold = true
  assert.match(hypeReview({ table, readable: [], findings: [] }, header), /0.0 to 1.9s/)
  header.beats[0].hold = true
  assert.equal(hypeReview({ table, readable: [], findings: [] }, header), '')
})

test('changes in opacity and gentle drift leave a headline in place, moving letters and deliberate pauses clear the note', () => {
  const header = reviewHeader()
  const w = new World({ ...header, beats: [], downbeats: [], format:'16:9' }, new Map([['title',face('launchsans500')]]))
  const line = w.text('Open', { font:'title', size:480 }).add({x:t=>12*t, opacity:t=>-.1+.1*Math.sin(10*t)})
  const inspect = () => survey(w, header, new Map())
  assert.match(hypeReview(inspect(),header), /Open.*barely travels/)
  for (const beat of header.beats) beat.hold = true
  assert.equal(inspect().findings.some(f=>f.rule==='held-type'),false)
  for (const beat of header.beats) beat.hold = false
  line.glyphs.add({y:(t,e)=>110*Math.sin(14*t+e.u*Math.PI)})
  const moved = inspect()
  assert.equal(moved.findings.some(f=>f.rule==='held-type'),false)
  assert.ok(moved.table.some(row=>row.fast))
})

test('hype notes identify repeated reads and loss of surrounding detail without changing the grade', () => {
  const header = reviewHeader()
  const readable = [1,2,3].map((t,i) => ({t, id:String(i), box:[-400,-80,400,80] as [number,number,number,number]}))
  const edges = Array.from({length:80}, (_,i) => i < 32 ? .14 : .002)
  const survey = { readable, table:[], findings:[] }
  const notes = hypeReview(survey, header, edges)
  assert.match(notes, /same area at even intervals/)
  assert.match(notes, /3.2s. Detail/)
  readable[1].box = [-430,150,430,490]
  assert.equal(hypeReview(survey, header, edges.map(() => .01)), '')
})
