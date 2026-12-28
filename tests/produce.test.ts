import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { mixColor, pixelSwatches } from '../engine/motion/color.ts'
import type { Score } from '../engine/score/perform.ts'
import { materials } from '../tools/ingest/material.ts'
import { FFMPEG, ROOT, TOOLS } from '../tools/paths.ts'
import { pace, transitionRows } from '../tools/screening.ts'
import { describeSources, proof } from '../tools/produce.ts'

function folder(t: TestContext) {
  const dir = mkdtempSync(join(TOOLS, 'proof-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function writeScore(dir: string, score: Score) {
  writeFileSync(join(dir, 'score.json'), JSON.stringify(score))
}

test('palette sampling separates accents from the field and mixes related tones with alpha', () => {
  assert.equal(mixColor('#000', '#fff', .5), '#636363')
  assert.equal(mixColor('#2546de00', '#2546de', .5), '#2546de80')
  const pixels = [255, 0, 0, 0, 5, 5, 5, 255, 0, 255, 0, 255, 6, 6, 6, 255]
  assert.deepEqual(pixelSwatches(pixels), ['#060606', '#00ff00'])
})

test('one still call can write distinct poses out of order without changing the pixels', t => {
  const dir = folder(t)
  copyFileSync(join(import.meta.dirname, 'still', 'film.ts'), join(dir, 'film.ts'))
  const still = (...args: string[]) => execFileSync(process.execPath, [join(ROOT, 'film'), 'still', dir, '--scale', '0.2', '--format', '9:16', ...args], { stdio: 'pipe' })
  const single = join(dir, 'single.png')
  assert.throws(() => still('0.8', '0.1', '--out', single), /single still/)
  still('0.1', '--out', single)
  still('0.8', '0.1')
  const start = readFileSync(join(dir, 'work', 'still-9x16-0.1.png'))
  assert.deepEqual(start, readFileSync(single))
  assert.notDeepEqual(start, readFileSync(join(dir, 'work', 'still-9x16-0.8.png')))
})

test('ingest lists measured sources in cast order with the mark last', t => {
  const dir = folder(t)
  const box = { w: 220, h: 120, radius: 0, focus: [50, 40, 80, 60] as [number, number, number, number] }
  mkdirSync(join(dir, 'trim'))
  writeFileSync(join(dir, 'trim', 'take.json'), JSON.stringify({ sharp: 2, shots: Array(120).fill(0) }))
  const layer = { id: 'card.go', kind: 'text', x: 14, y: 80, w: 50, h: 20, text: { string: 'Go' } }
  writeFileSync(join(dir, 'card.json'), JSON.stringify({ layers: Array(150).fill(layer) }))
  const descriptions = describeSources(dir, {
    media: [
      { ...box, id: 'take', kind: 'take', path: 'trim' },
      { ...box, id: 'card', kind: 'piece', path: 'card.json' },
      { ...box, id: 'app', kind: 'image', path: 'app.png', details: [{ label: 'Monitor on', box: [12, 16, 60, 24] }], controls: [{ label: 'Save', box: [10, 10, 50, 30] }] },
    ],
    logo: { ...box, id: 'badge', kind: 'image', path: 'badge.png' }, notes: [], accent: null,
  })
  assert.match(descriptions[0], /2.00 pixels per window unit, 120 frames at 60fps, 2.00s/)
  assert.match(descriptions[1], /piece.*card.*card.go 14,80,50,20 Go/)
  assert.ok(descriptions[1].length <= 1800)
  assert.match(descriptions[2], /220x120.*50,40,80,60.*Save 10,10,50,30.*visible Monitor on 12,16,60,24/)
  assert.match(descriptions[3], /badge.*logo/)
})

test('proof finds a lost focus and declared handoff only in the affected formats', async t => {
  const dir = folder(t)
  const score: Score = {
    header: {
      title: 'Split', duration: 2, fps: 60, seed: 'isolated', mode: 'continuous', ground: '#ffffff', fonts: {}, density: 2,
      character: { arrive: 0.43, front: 0.31, bounce: 0.055, irregular: 0.1, mass: 0.13, phase: 0.48, ambient: 0 },
      beats: [
        { name: 'first', from: 0, to: 1, idea: 'Move the key', words: '', focus: ['key'], carries: [] },
        { name: 'second', from: 1, to: 2, idea: 'Open', words: '', focus: ['door'], carries: ['key'] },
      ],
    },
    scenes: [{ name: 'action', beats: 4, plan: {
      actors: [
        { id: 'door', kind: 'shape', props: { w: 500, h: 300, fill: '#212121' }, from: 0, until: 2 },
        { id: 'key', kind: 'group', props: { x: 700 }, from: 0, until: 2 },
        { id: 'tooth', parent: 'key', kind: 'shape', props: { w: 100, h: 100, fill: '#ff0000' }, from: 0, until: 2 },
      ],
      moves: [], drifts: [], cues: [],
    } }],
  }
  writeScore(dir, score)
  const checks = await proof(dir, [])
  assert.match(checks, /16:9 0 errors/)
  assert.match(checks, /Sampled colours.*0[.]50s #f[0-9a-f]{5} #f[0-9a-f]0[0-9a-f]0[0-9a-f].*1[.]50s #f[0-9a-f]{5}/)
  for (const format of ['9:16', '1:1']) {
    const [summary, focus, before, after] = checks.slice(checks.indexOf(format)).split('\n')
    assert.match(summary, /3 errors/)
    assert.match(focus, /0[.]50s focus key/)
    assert.match(before, /0[.]92s carry key/)
    assert.match(after, /1[.]08s carry key/)
  }
  const contact = readFileSync(join(dir, 'work', 'proof-9x16.png'))
  assert.deepEqual([contact.readUInt32BE(16), contact.readUInt32BE(20)], [366, 320])
  assert.ok(existsSync(join(dir, 'work', 'proof-motion-9x16.png')))
  assert.ok(existsSync(join(dir, 'work', 'proof-motion-1x1.png')))
  assert.ok(existsSync(join(dir, 'work', 'proof-transitions-16x9-1.png')))
  assert.match(checks, /Wide, 100 ms steps/)
  const timing = pace([...Array(20).fill(.01), .3, ...Array(50).fill(.02)], { ...score.header, duration: 7.2, beats: [{...score.header.beats[0], from: 2.1, to: 5.5, hold: true}] })
  assert.equal(timing.pauses.length, 1)
  assert.match(timing.pauses[0].message, /0.0 to 2.0s/)
  const rows = transitionRows({ ...score.header, cuts: [0.01, 0.93, 1, 1.97] })
  assert.deepEqual(rows.map(row => row.slice(2, 4).map(t => Math.round(60 * t))), [[0, 1], [55, 56], [59, 60], [118, 119]])
  assert.ok(rows.flat().every(t => t >= 0 && t < 2))
})

test('ingest includes real pixels in a bounded source sheet', async t => {
  const dir = folder(t)
  const input = join(dir, 'control.svg')
  writeFileSync(input, '<svg xmlns="http://www.w3.org/2000/svg" width="340" height="100"><rect width="340" height="100" fill="#f89631"/></svg>')
  const { preview } = await materials(dir, undefined, [input], undefined)
  assert.ok(preview)
  assert.equal(preview.readUInt32BE(16), 768)
  assert.equal(preview.readUInt32BE(20), 512)
  const pixel = execFileSync(FFMPEG, ['-v', 'error', '-i', 'pipe:0', '-vf', 'crop=1:1:384:256', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { input: preview })
  assert.deepEqual([...pixel], [248, 150, 49])
})

test('a rocking plate is flagged even with no technical errors. Intentional holds and moving type stay clear', async t => {
  const dir = folder(t)
  const score: Score = {
    header: {
      title: 'Activity', duration: 9, fps: 60, seed: 'motion', mode: 'montage', ground: '#ffffff', fonts: { ui: 'launchsans500' }, density: 2,
      character: { arrive: 0.43, front: 0.31, bounce: 0, irregular: 0, mass: 0.13, phase: 0.48, ambient: 0 },
      beats: ['plate', 'typed', 'rest'].map((name, i) => ({
        name, from: i * 3, to: i * 3 + 3, idea: name, words: '', focus: [name], carries: [], hold: i === 2,
      })),
    },
    scenes: [{ name: 'proof', beats: 18, plan: {
      actors: [
        { id: 'plate', kind: 'shape', from: 0, until: 3, props: { w: 500, h: 320, fill: '#070914' } },
        { id: 'typed', kind: 'text', from: 3, until: 6, words: 'Questions', font: 'ui', size: 80, props: { typed: 0 } },
        { id: 'rest', kind: 'shape', from: 6, until: 9, props: { w: 500, h: 320, fill: '#070914' } },
      ],
      moves: [],
      drifts: [{ on: 'plate', add: { rz: '3*sin(8*t)' } }, { on: 'typed', add: { y: '8*sin(8*t)', typed: '3*(t-3)' } }],
      cues: [],
    } }],
  }
  writeScore(dir, score)
  const checks = await proof(dir, [1.5, 4.5, 7.5])
  assert.doesNotMatch(checks, /Wide, 100 ms steps/)
  assert.match(checks, /16:9 0 errors[.] 1 concerns/)
  assert.match(checks, /9:16 0 errors. 0 concerns/)
  assert.match(checks, /1:1 0 errors. 0 concerns/)
  assert.match(checks, /plate reverses.*rotation/)
  assert.ok(existsSync(join(dir, 'work', 'proof-motion-16x9.png')))
})

test('proof flags repeated stationary captions in a scripted film', async t => {
  const dir = folder(t)
  const labels = ['layout', 'repeat', 'again']
  const score: Score = {
    header: {
      title: 'Waves', duration: 6, fps: 60, seed: 'still', mode: 'montage', ground: '#ffffff', fonts: { ui: 'launchsans500' }, density: 2,
      character: { arrive: 0.43, front: 0.31, bounce: 0, irregular: 0, mass: 0.13, phase: 0.48, ambient: 0 },
      beats: labels.map((name, i) => ({ name, from: i * 2, to: i * 2 + 2, idea: name, words: name, focus: [name], carries: [] })),
    },
    scenes: [],
    build: `${JSON.stringify(labels)}.forEach((id,i) => w.text(id,{font:'ui',id,size:100}).add({opacity:t=>t>=i*2&&t<i*2+2?1:0}))`,
  }
  writeScore(dir, score)
  assert.match(await proof(dir, []), /stationary headlines/)
})

test('proof locates an enlarged image alias in the affected layout even at preview scale', async t => {
  const dir = folder(t)
  execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'color=blue:s=420x220', '-frames:v', '1', join(dir, 'control.png')])
  const score: Score = {
    header: {
      title: 'Control', duration: 1, fps: 60, seed: 'resolution', mode: 'continuous', ground: '#ffffff', fonts: {}, density: 2,
      character: { arrive: 0.4, front: 0.5, bounce: 0, irregular: 0, mass: 0, phase: 1, ambient: 0 },
      images: { panel: 'control.png' },
      beats: [{ name: 'tap', from: 0, to: 1, idea: 'tap', words: '', focus: ['key'], carries: [] }],
    },
    scenes: [],
    build: "w.shape({id:'key', image:'panel', w:420, h:220, scale:w.pick(1,2,1)})",
  }
  writeScore(dir, score)
  const checks = await proof(dir, [])
  assert.match(checks, /16:9 0 errors. 0 concerns/)
  assert.match(checks, /9:16 0 errors. 1 concerns.*\n0[.]00s key \(panel\).*2[.]00x/)
  assert.match(checks, /1:1 0 errors. 0 concerns/)
})

test('a hype proof finds an idle headline and flags its casing without changing copy', async t => {
  const dir = folder(t)
  const score: Score = {
    header: {
      title: 'Send', duration: 5, fps: 60, seed: 'hype', mode: 'continuous', ground: '#ffffff', fonts: { ui: 'launchsans500' }, density: 2,
      character: { arrive: 0.4, front: 0.5, bounce: 0, irregular: 0, mass: 0, phase: 1, ambient: 0 },
      beats: [{ name: 'launch', from: 0, to: 5, idea: 'Send', words: 'READY TO GO', focus: ['line'], carries: [] }],
    },
    scenes: [],
    build: "w.text('READY TO GO',{id:'line',font:'ui',size:100,color:mixColor('#000','#fff',.5)})",
  }
  writeScore(dir, score)
  const checks = execFileSync(process.execPath, [join(ROOT, 'film'), 'proof', dir, '--preset', 'launch-hype', '--preset', 'showcase'], { encoding: 'utf8' })
  assert.match(checks, /2[.]50s #f[0-9a-f]{5} #([5-8][0-9a-f])\1\1/)
  assert.match(checks, /Little visible change/)
  assert.match(checks, /READY TO GO.*barely travels/)
  assert.match(checks, /Check casing on READY TO GO/)
  const saved: Score = JSON.parse(readFileSync(join(dir, 'score.json'), 'utf8'))
  assert.equal(saved.header.beats[0].words, 'READY TO GO')
  score.header.beats[0].hold = true
  writeScore(dir, score)
  assert.doesNotMatch(await proof(dir, [], true), /Little visible change/)
})

test('proof separates a drifting pointer from a clean touch', async t => {
  const dir = folder(t)
  const score: Score = {
    header: {
      title: 'Detail', duration: 2, fps: 60, seed: 'ui', mode: 'continuous', ground: '#dddddd', fonts: { ui: 'launchsans500' }, density: 2,
      character: { arrive: .4, front: .5, bounce: 0, irregular: 0, mass: 0, phase: 1, ambient: 0 },
      beats: [{ name: 'choose', from: 0, to: 2, idea: 'Choose', words: '', focus: ['choice'], carries: [] }],
    },
    scenes: [],
    build: `
const {content}=viewport(w,{id:'app',x:40,y:10,zoom:curve([0,2],[1.7,3])})
const button=w.shape({id:'choice',parent:content,x:30,y:10,w:120,h:46,radius:13,fill:'#225544'})
trace(button,{path:roundedOutline(120,46,13,10),phase:t=>t,span:.2,width:1.2,color:'#55ffbb'})
const line=w.text('Option',{parent:button,font:'ui',size:16,color:'#ffffff'})
typeIn(line,{at:.1,by:.45,until:.55,color:'#ffaaff'})
const tip=pointer(w,{id:'mouse',parent:content,kind:'arrow',size:25,x:140})
press(button,{tip,from:.28,at:.65,hold:.37})
tip.add({x:t=>t>.9?20:0})
press(button,{at:1.7})`,
  }
  writeScore(dir, score)
  const log = await proof(dir, [])
  const contacts = log.split('\n').filter(s => s.includes('mouse') && s.includes('choice'))
  assert.equal(contacts.length, 3)
  assert.ok(contacts.every(s => !s.includes('1.70s')))
  assert.match(log, /proof-contacts-16x9-1.png.*choice 0.65s, choice 1.70s/)
  const sheet = readFileSync(join(dir, 'work', 'proof-contacts-16x9-1.png'))
  assert.deepEqual([sheet.readUInt32BE(16), sheet.readUInt32BE(20)], [1950, 366])
})
