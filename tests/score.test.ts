import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { toHex } from '../engine/motion/color.ts'
import { perform, type ActorPlan, type ScenePlan } from '../engine/score/perform.ts'
import { typeIn, type Piece, type Take } from '../engine/ui.ts'
import { barLevels, rhythm } from '../tools/audio/beats.ts'
import { RATE } from '../tools/audio/wav.ts'
import { Shape, Solid, Text, World } from '../engine/world.ts'
import { face } from '../tools/fonts.ts'
import { FFMPEG, TOOLS } from '../tools/paths.ts'
import { Stage } from '../tools/stage.ts'

const character = { arrive: 0.4, bounce: 0, front: 0.5, irregular: 0, mass: 0, phase: 1, ambient: 0 }
const header = { title: 'Test', duration: 4, fps: 60 as const, seed: 's', ground: '#ffffff', character, fonts: { face: 'archivo' }, mode: 'continuous' as const, density: 1, beats: [] }
const piece: Piece = {
  id: 'panel', w: 300, h: 220, fonts: {}, states: {},
  layers: [
    { id: 'root', parent: null, kind: 'box', x: 0, y: 0, w: 300, h: 220, opacity: 1, clips: false, box: { fill: '#111111', radius: 22 } },
    { id: 'send.0', parent: 'root', kind: 'text', x: 90, y: 90, w: 120, h: 40, opacity: 1, clips: false, text: { string: 'Send', font: 'face', size: 36, color: '#ffffff' } },
  ],
}
const take: Take = { id: 'trim', path: 'recordings/trim', w: 640, h: 400, sharp: 1, kind: 'png', shots: [0, 2, 2, 4, 5], pointer: null, steps: [] }
const lifetime = { from: 0, until: 'duration' }
const panel: ActorPlan = { ...lifetime, id: 'wallet', kind: 'piece', source: 'panel', props: {} }

function run(actors: ActorPlan[], moves: ScenePlan['moves'] = [], drifts: ScenePlan['drifts'] = []) {
  const w = new World({ ...header, format: '16:9', beats: [0, 0.5, 1], downbeats: [] }, new Map([['face', face('archivo')]]))
  const plan = { actors, moves, drifts, cues: [] }
  perform({ header, scenes: [{ name: 'open', beats: 2, plan }] }).build(w, { panel: piece }, { trim: take })
  return w
}

test('a score can stagger a shared weight by word over a continuous drift', () => {
  const w = run([{ ...lifetime, id: 'headline', kind: 'text', font: 'face', size: 60, words: 'One two', props: {} }], [], [
    { on: 'headline.letters', add: { y: 't*10' } },
    { on: 'headline.letters', add: { y: -18, rx: 45 }, weight: 'envelope(t-.5*word,0,.25,.5)' },
  ])
  const [text] = w.actors
  assert.ok(text instanceof Text)
  const [a, , , b] = text.glyphs.parts
  assert.equal(a.num('rx', .25), 45)
  assert.equal(b.num('rx', .25), 0)
  assert.equal(b.num('y', .75), -10.5)
  assert.equal(a.num('y', .75), 7.5)
  assert.equal(b.num('y', 1), 10)
})

test('a Figma layer and its letters move independently under a single camera', () => {
  const w = run([{ ...panel, count: 2, props: { x: 'i * 300' } }], [
    { on: 'wallet/send.0', at: 'beat(1)', to: { y: -55 } },
    { on: 'wallet[1]/send.0.letters', at: '1 + 0.1*i', to: { rz: 15 } },
    { on: 'camera', at: 1, to: { ground: '#6333ac' } },
  ])
  const [first, second] = w.actors.filter(a => a instanceof Text)
  assert.equal(first.place(0)[0] + 300, second.place(0)[0])
  assert.ok(Math.abs(first.num('y', 3) + 55) < 0.01)
  assert.equal(first.num('y', 3), second.num('y', 3))
  assert.equal(first.cells[0].num('rz', 2), 0)
  assert.ok(second.cells[0].num('rz', 1.2) > 10)
  assert.equal(second.cells[3].num('rz', 1.2), 0)
  assert.equal(toHex(w.camera.col('ground', 3)), '#6333ac')
})

test('take spans its own lifetime while its screen crops and travels', () => {
  const film: ActorPlan = { id: 'film', kind: 'take', source: 'trim', from: 1, until: 3, props: { radius: 18 } }
  const w = run([film], [{ on: 'film/screen', at: 1, to: { w: 300 } }], [{ on: 'film/screen', add: { x: '20 * t' } }])
  const [root, screen] = w.actors
  assert.ok(screen instanceof Shape)
  assert.equal(screen.num('radius', 0), 18)
  assert.deepEqual([0, 1, 2, 2.9, 3].map(t => root.num('opacity', t)), [0, 1, 1, 1, 0])
  assert.deepEqual([1, 2, 2.5, 2.9].map(t => screen.shot(t)), [0, 2, 4, 5])
  assert.equal(screen.num('x', 2), 40)
  assert.ok(Math.abs(screen.num('w', 2.9) - 300) < 0.01)
})

test('a supplied image paints both sides of the disc without a separate visible copy', async t => {
  const actors: ActorPlan[] = [
    { ...lifetime, id: 'emblem', kind: 'image', source: 'assets/orbit.png', props: { w: 240, h: 240 } },
    { ...lifetime, id: 'coin', kind: 'solid', face: 'emblem', props: { r: 120, depth: 30, bevel: 4, metal: 0.7 } },
  ]
  const moves = [{ on: 'coin', at: 1, to: { ry: 180 } }]
  const w = run(actors, moves)
  const [emblem, coin] = w.actors
  assert.ok(emblem instanceof Shape && emblem.hidden)
  assert.equal(emblem.image, 'assets/orbit.png')
  assert.ok(coin instanceof Solid)
  assert.equal(coin.front, emblem)
  assert.equal(coin.back, emblem)
  assert.ok(coin.num('ry', 3) > 179)
  const dir = mkdtempSync(join(TOOLS, 'score-'))
  t.after(() => rmSync(dir, { recursive: true }))
  mkdirSync(join(dir, 'assets'))
  execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=32x32', '-frames:v', '1', join(dir, 'assets/orbit.png')])
  const plan = { actors, moves, drifts: [], cues: [] }
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header, scenes: [{ name: 'spin', beats: 2, plan }] }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const art = await stage.page.evaluate(() => [0.5, 3].map(at => window.stage.look(at).seen.find(a => a.id === 'coin')!.artwork))
  assert.deepEqual(art, [['assets/orbit.png'], ['assets/orbit.png']])
  const sides = await stage.page.evaluate(async () => {
    const png = await window.stage.sheet([0.5, 3], 2, 1, false)
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    pen.drawImage(image, 0, 0)
    return [0.25, 0.75].map(x => [...pen.getImageData(x * image.width, image.height / 2, 1, 1).data])
  })
  for (const [r, g, b] of sides) assert.ok(r > g + 50 && r > b + 50, `disc center was ${r},${g},${b}`)
})

test('a directed title can land, bend through contact and return as a word is marked', () => {
  const w = run([
    { ...lifetime, id: 'title', kind: 'text', font: 'face', size: 100, words: 'One two', props: {},
      enter: { style: 'fall', at: 0, time: 0.5, spread: 0.15, sense: 1 }, bend: { at: 1, span: 0.4, travel: 3, height: 0.18 },
      underline: { word: 1, draw: 1.5, erase: 3, time: 0.22, color: '#ee7722', width: 0.04, bend: 0.035 } },
    { ...lifetime, id: 'glass', kind: 'glass', props: { radius: 160, night: 0, lean: 0, phase: 0, profile: 2.5, depth: 0.7, refraction: 0.7, softness: 1, tiltX: 0, tiltY: 0 } },
  ])
  const [title, lens, stroke] = w.actors
  assert.ok(title instanceof Text)
  assert.ok(title.cells[0].num('y', 0) < -60)
  assert.ok(title.cells.some(cell => Math.abs(cell.num('y', 1)) > 10))
  assert.equal(title.cells[0].num('y', 2), 0)
  assert.equal(stroke.parent, title)
  assert.ok(stroke.num('trimTo', 2) > 0.99)
  assert.ok(lens instanceof Shape && lens.shader)
  assert.equal(lens.num('depth', 2), 0.7)
  assert.equal(lens.num('opacity', 3.9), 1)
})

test('score inputs fail at the missing actor, layer, asset or parameter', () => {
  assert.throws(() => run([panel], [{ on: 'wallet/nowhere', at: 0, to: { x: 0 } }]), /no layer "wallet\/nowhere"/)
  assert.throws(() => run([{ ...panel, source: 'constructor' }]), /unknown piece/)
  assert.throws(() => run([{ ...panel, kind: 'take' }]), /unknown take/)
  assert.throws(() => run([{ ...panel, kind: 'image', source: 'assets/../other.png' }]), /asset path/)
  assert.throws(() => run([{ ...panel, kind: 'shape', props: { image: '#123456' } }]), /declared source/)
  assert.throws(() => run([{ ...panel, kind: 'glass', props: { radius: 20 } }]), /numeric night/)
  assert.throws(() => run([{ ...panel, kind: 'solid', props: { r: 80, depth: 50, bevel: 26 } }]), /disc needs/)
})

test('a browser build can extend the score or author a film with no declarative actors', async t => {
  const dir = mkdtempSync(join(TOOLS, 'build-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `const point = (angle: number) => [120 * Math.cos(angle), 120 * Math.sin(angle)]
    const points = Array.from({length: 9}, (_, i) => point(i * Math.PI / 4))
    const dial = w.shape({id:'dial', points:[points], fill:'#4466ee'})
    const label = w.text('hello', {id:'label', parent:dial, font:'face', size:48, color:'#ffffff'})
    bend(label, {at:1,span:.6,height:.2,travel:2})
    accent(dial, {at:1,span:.4,by:{x:250}})
    w.cue(.99,'click-button-soft',{gain:-8})`
  const path = join(dir, 'score.json')
  writeFileSync(path, JSON.stringify({ header, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 0.2)
  t.after(() => stage.close())
  const seen = await stage.page.evaluate(() => window.stage.look(1).seen)
  const dial = seen.find(s => s.id === 'dial')!
  assert.equal((dial.box[2] + dial.box[0]) / 2, 250)
  assert.equal(seen.find(s => s.id === 'label')!.parent, 'dial')
  assert.equal(stage.info.cues[0].sound, 'click-button-soft')
  writeFileSync(path, JSON.stringify({ header, scenes: [], build: "import('node:fs')" }))
  await assert.rejects(Stage.open(dir, '16:9', 0.2), /built-in engine bindings/)
})

test('a word follows a route by ink spacing, turns the corner and releases', () => {
  const title: ActorPlan = {
    ...lifetime, id: 'title', kind: 'text', font: 'face', size: 60, words: 'Hi there', props: {},
    followPath: { points: [[-300, 0], [-290, 0], [0, 0], [0, 300]], position: '0.25+t/4', weight: '1-ramp(t,2,3)' },
  }
  const [line] = run([title]).actors
  assert.ok(line instanceof Text)
  for (const { part, x, y } of line.glyphs.elements()) {
    assert.ok(Math.abs(part.num('x', 0) + 150) < 1e-7)
    assert.equal(part.num('rz', 0), 0)
    assert.ok(Math.abs(part.num('x', 2) + x) < 1e-7)
    assert.ok(Math.abs(part.num('y', 2) + y - (150 + x)) < 1e-7)
    assert.equal(part.num('rz', 2), 90)
    for (const key of ['x','y','rz']) assert.equal(part.num(key, 3), 0)
  }
  assert.throws(() => run([{ ...title, followPath: { points: [[0, 0], [0, 0]], position: 0, weight: 1 } }]), /distinct consecutive/)
})

test('a moving recording uses animated type as an alpha mask including its counters', async t => {
  const dir = mkdtempSync(join(TOOLS, 'masked-'))
  t.after(() => rmSync(dir, { recursive: true }))
  mkdirSync(join(dir, take.path), { recursive: true })
  const actors: ActorPlan[] = [
    { ...lifetime, id: 'letter', kind: 'text', words: 'O', font: 'face', size: 800, props: { wght: 800 } },
    { ...lifetime, id: 'picture', kind: 'take', source: 'trim', matte: 'letter', props: { scale: 4 } },
  ]
  const plan = { actors, moves: [{ on: 'letter', at: 1, to: { x: 320 } }], drifts: [], cues: [] }
  const [letter, picture] = run(actors).actors
  assert.equal(picture.matte, letter)
  assert.equal(letter.hidden, true)
  assert.throws(() => run([actors[0], { ...actors[1], parent: 'letter' }]), /cannot contain/)
  writeFileSync(join(dir, take.path, 'take.json'), JSON.stringify({ ...take, shots: [0, 1] }))
  for (const [i, color] of ['red', 'blue'].entries()) {
    execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', `color=${color}:s=640x400`, '-frames:v', '1', join(dir, take.path, '000' + i + '.png')])
  }
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, takes: [take.path] }, scenes: [{ name: 'open', beats: 2, plan }] }))
  const stage = await Stage.open(dir, '16:9', 0.25)
  t.after(() => stage.close())
  const readings = await stage.page.evaluate(async () => {
    const samples = []
    for (const t of [0.5, 3.5]) {
      const png = await window.stage.sheet([t], 1, 1, false)
      const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
      const pen = new OffscreenCanvas(image.width, image.height).getContext('2d')!
      pen.drawImage(image, 0, 0)
      const x = image.width / 2 + (t > 1 ? 80 : 0)
      const y = image.height / 2
      const row = pen.getImageData(0, y, image.width, 1).data
      const colored = Array.from({length: image.width}, (_, k) => k).filter(k => row[4*k+1] < 70)
      samples.push({ first: colored[0], last: colored.at(-1)!, pixels: colored.length, red: row[4*colored[5]], blue: row[4*colored[5]+2], center: row[x*4+1] })
    }
    return samples
  })
  for (const s of readings) {
    assert.ok(s.pixels > 12 && s.pixels < 120)
    assert.ok(s.center > 240)
  }
  const [first, last] = readings
  assert.ok(first.red > 220 && first.blue < 40)
  assert.ok(last.blue > 220 && last.red < 40)
  assert.ok(Math.abs(last.first - first.first - 80) <= 1 && Math.abs(last.last - first.last - 80) <= 1)
})

test('a source region can cut a moving hole in the type without duplicating a texture', () => {
  const dial: ActorPlan = { ...lifetime, id: 'dial', kind: 'image', source: 'assets/mix.png', region: [20, 80, 102, 86], props: {} }
  const text: ActorPlan = { ...lifetime, id: 'gain', kind: 'text', words: '80%', size: 340, font: 'face', matte: 'dial', matteMode: 'inverse', props: {} }
  const [mask, label] = run([dial, text]).actors
  assert.ok(mask instanceof Shape && mask.hidden)
  assert.deepEqual(mask.region, dial.region)
  assert.deepEqual(mask.size(0), [102, 86])
  assert.equal(label.matte, mask)
  assert.equal(label.matteMode, 'inverse')
  assert.throws(() => run([{ ...text, matte: undefined }]), /matteMode/)
  assert.throws(() => run([{ ...panel, region: dial.region }]), /region requires/)
})

test('the browser director can combine a measured rewrite with a traveling edge and bundled type', async t => {
  const dir = mkdtempSync(join(TOOLS, 'bindings-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `const edge = wipe(w,{progress:ramp(0,1),angle:0,profile:[0,80,0]})
    const phrase = rewrite(w,{parent:edge.layer,prefix:'Mix ',from:'one',to:'three',suffix:'',font:'display',tracking:-.027,size:126,at:1,time:.32})
    w.text('80',{id:'value',font:'hero',size:529,parent:phrase.focus})
    const unit = w.text('dB',{id:'unit',font:'small',size:55,parent:edge.layer})
    const press = envelope(.5,.6,.9)
    unit.glyphs.add({y:-10,rz:15},(t,e)=>press(t-.1*e.i))
    pointer(w,{id:'press',kind:'hand',size:180,pressure:ramp(1,1.5)})
    w.camera.moveTo(unit,{at:1.1,by:1.5,fill:.2})`
  const fonts = { display: 'launchsans500', hero: 'launchsans450', small: 'launchsans550' }
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, fonts }, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const ids = await stage.page.evaluate(async () => {
    await window.stage.sheet([0.6, 1.16, 1.5], 3, 1, false)
    return window.stage.look(1.5).seen.map(actor => actor.id)
  })
  assert.ok(ids.includes('value') && ids.includes('unit') && ids.includes('press'))
})

test('a directed route can carry live words across lit material and measure the same frames', async t => {
  const dir = mkdtempSync(join(TOOLS, 'route-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `const line=w.text('Two words',{font:'face',size:124})
    const wall=w.shape({w:5000,h:2600,order:-2,fill:'#ccccee',shader:'vec4 paint(vec4 c,vec2 uv,vec2 p,float t){return rakingLight(c,p,.3,t*200.,580.,.04,.09);}'})
    arrange(line,[{x:-210,y:120},{x:210,y:-120,scale:1.4}],envelope(.1,.5,1))
    sweep(line.glyphs,[[0,{x:80}],[.5,{x:0}]],e=>.08*e.u)
    flight(line,[[.5,-340,0],[1,0,0]],2300)
    const lag=line.track('x').inertia({at:.5,time:.24,bounce:.35})
    line.glyphs.add({x:(t,e)=>e.u*lag(t)})
    w.camera.route({at:0,on:wall,fill:1.5},{at:1,on:line,fill:.6})`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, duration: 2 }, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1/6)
  t.after(() => stage.close())
  const { values, edges } = await stage.page.evaluate(() => window.stage.activity())
  assert.equal(values.length, 19)
  assert.equal(edges.length, 20)
  assert.ok(Math.max(...values) > .005)
  assert.ok(edges.every(n => n >= 0 && n <= 1))
})

test('a hard edit never exposes the other shot during a long shutter', async t => {
  const dir = mkdtempSync(join(TOOLS, 'shutter-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `w.camera.set({shutter:4, shutterBoost:1.2, grain:0, ground:'#ff0000'},0).set({ground:'#0000ff'},1)
    const a = w.shape({id:'dot',w:180,h:180,fill:'#ffffff',x:310})
    a.set({x:-310},1).set({x:310},2)`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, cuts: [1] }, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const result = await stage.page.evaluate(async () => {
    const pixel = async (t: number) => {
      const png = await window.stage.sheet([t], 1, 32, false)
      const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
      const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!
      ctx.drawImage(bitmap, 0, 0)
      return [...ctx.getImageData(100, 45, 1, 1).data]
    }
    return {
      time: window.stage.survey().findings.filter(f => f.rule === 'teleports').map(f => f.t),
      before: await pixel(59 / 60), first: await pixel(1), again: await pixel(59 / 60),
    }
  })
  assert.deepEqual(result.time, [2])
  assert.deepEqual(result.before, result.again)
  assert.ok(result.before[0] > 248 && result.before[2] < 8)
  assert.ok(result.first[2] > 248 && result.first[0] < 8)
  for (const cuts of [[0], [4], [1, 1], [2, 1], [NaN]]) {
    assert.throws(() => perform({ header: { ...header, cuts }, scenes: [] }), /increasing times/)
  }
})

test('long exposures keep a single recording frame and respect either side of off-grid edits', async t => {
  const dir = mkdtempSync(join(TOOLS, 'take-cut-'))
  t.after(() => rmSync(dir, { recursive: true }))
  mkdirSync(join(dir, take.path), { recursive: true })
  writeFileSync(join(dir, take.path, 'take.json'), JSON.stringify({ ...take, shots: [0, 1] }))
  for (const [i, color] of ['red', 'blue'].entries()) {
    execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', `color=${color}:s=640x400`, '-frames:v', '1', join(dir, take.path, '000' + i + '.png')])
  }
  const build = `w.camera.set({shutter:4, aperture:1, grain:0},0)
    play(w,takes.trim,{id:'clip'}).screen.set({frame:1},1.004).set({frame:0},2.012)`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, cuts: [1.004, 2.012], takes: [take.path] }, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const loaded: string[] = []
  stage.page.on('request', request => {
    if (request.url().endsWith('.png')) loaded.push(request.url().split('/').at(-1)!)
  })
  const pixel = (t: number) => stage.page.evaluate(async t => {
    const png = await window.stage.sheet([t], 1, 32, false)
    const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d')!
    ctx.drawImage(image, 0, 0)
    const [r, , b] = ctx.getImageData(image.width / 2, image.height / 2, 1, 1).data
    return r - b
  }, t)
  assert.ok(await pixel(1) > 240)
  assert.deepEqual(loaded, ['0000.png'])
  assert.ok(await pixel(1.004) < -240)
  assert.ok(await pixel(2.011) < -240)
  assert.ok(await pixel(2.012) > 240)
})

test('the speed probe stays inside the outgoing shot even when the exposure ends exactly on a cut', async t => {
  const dir = mkdtempSync(join(TOOLS, 'probe-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `w.camera.set({shutter:2},0)
    w.shape({w:120,h:120}).add({x:t=>{ if (t >= 1) throw new Error('crossed the cut'); return 0 }})`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, cuts: [1] }, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  await stage.page.evaluate(() => window.stage.sheet([59 / 60], 1, 32, false))
})

test('a declared camera cut does not hide an accidental neighboring jump or a macro subject', async t => {
  const dir = mkdtempSync(join(TOOLS, 'adjacent-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `const dot = w.shape({id:'dot',w:120,h:120})
    dot.set({x:300},59/60).set({x:-300},1)
    const key = w.shape({id:'key',w:8,h:4})
    w.camera.set(w.frameOn(key,2,.73),2)`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, cuts: [1,2] }, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const { findings, spans } = await stage.page.evaluate(() => window.stage.survey())
  assert.deepEqual(findings.filter(f => f.rule === 'teleports').map(f => f.t), [0.98])
  assert.ok(spans.some(s => s.id === 'key' && s.from === 2))
})

test('the score cuts from a full take to a detail at the same recorded instant', () => {
  const body: ActorPlan = { kind: 'take', source: 'trim', id: 'body', from: 0, until: 1, props: {}, timeMap: [[0, 0], [1, .05]] }
  const close: ActorPlan = { ...body, id: 'detail', from: 1, until: 2, region: [300, 80, 90, 50], timeMap: [[1, .05], [1.25, .05], [2, 0]] }
  const w = run([body, close])
  const screens = w.actors.filter((a): a is Shape => a instanceof Shape)
  assert.deepEqual(screens.map(a => a.shot(1)), [4, 4])
  assert.deepEqual(screens[1].size(1), [90, 50])
  assert.equal(screens[1].num('cropX', 1), 345)
  assert.equal(screens[1].shot(1.2), 4)
  assert.equal(screens[1].shot(2), 0)
  assert.throws(() => run([{ ...panel, timeMap: close.timeMap }]), /requires a take/)
  assert.throws(() => run([{ ...close, region: [340, 222, 400, 30] }]), /inside/)
})

test('the score and browser builder can share a biased motion curve', async t => {
  const w = run([panel], [], [{ on: 'wallet', add: { y: '120 * ease(t,0,3,0.5)' } }])
  assert.ok(Math.abs(w.actors[0].num('y', 1) - 60) < 1e-8)
  const dir = mkdtempSync(join(TOOLS, 'motion-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `const pull=ease(0.25,1.5,0.65)
    const {gate,strip,cells}=reel(w,{w:800,h:600,frames:2})
    gate.glide({w:400,h:400,radius:200},{at:0.1,by:1})
    strip.add({index:1},pull)
    for(const [i,cell] of cells.entries())w.shape({parent:cell,id:'ink'+i,w:800,h:400,fill:i?'#eb520b':'#0165c8',shader:'vec4 paint(vec4 c,vec2 uv,vec2 p,float t){return stain(c,p*.12,.15);}'})
    pointer(w,{id:'tip',kind:'arrow',size:60}).reach(cells[1],{at:0,by:1,until:2})
    w.camera.moveTo(cells[1],{at:.7,by:1.5,anchor:[.55,.48],roll:3,fill:.7})`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const pixels = await stage.page.evaluate(async () => {
    const png = await window.stage.sheet([1.5], 1, 4, false)
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')!
    ctx.drawImage(img, 0, 0)
    return [...ctx.getImageData(147, 69, 25, 5).data].filter((_, i) => i % 4 === 0)
  })
  assert.ok(Math.min(...pixels) > 180)
  assert.ok(Math.max(...pixels) - Math.min(...pixels) > 12)
})

test('hit and drop timings are measured separately and follow music time through a slowdown', () => {
  const music = {
    hits: [{ t: 0.4, strength: 1 }, { t: 0.97, strength: 0.83 }, { t: 1.03, strength: 0.46 }, { t: 1.5, strength: 0.54 }],
    bars: [{ t: 0, energy: 0.31 }, { t: 1, energy: 0.92 }, { t: 2, energy: 1 }],
  }
  const spec = { ...header, format: '16:9' as const, beats: [0, 0.25, 0.5, 0.75, 1], downbeats: [0, 1, 2], music }
  const w = new World(spec, new Map())
  assert.equal(w.bar(2), 2)
  assert.equal(w.beat(3.5), 0.875)
  assert.equal(w.hit(), 0.4)
  assert.equal(w.hit(1, 2), 1.5)
  assert.equal(w.drop(), 0.97)
  assert.equal(w.drops.length, 1)
  assert.throws(() => w.drop(0, 0.97), /no measured drop/)
  assert.throws(() => w.hit(1, 1), /increasing/)
  w.time = w.clock(() => 0.5)
  assert.ok(Math.abs(w.drop(1, 3) - 1.94) < 1e-6)
  assert.ok(Math.abs(w.hit() - 0.8) < 1e-6)
  const flat = new World({ ...spec, music: { ...music, bars: music.bars.map(b => ({ ...b, energy: 1 })) } }, new Map())
  assert.deepEqual(flat.drops, [])
  assert.throws(() => flat.drop(), /no measured drop/)
  const quiet = new World({ ...spec, music: { ...music, hits: [] } }, new Map())
  assert.deepEqual(quiet.drops, [])
  assert.throws(() => quiet.hit(), /no measured hit/)
})

test('the same musical landmark can time a data cue, shutter and build landing in the browser', async t => {
  const dir = mkdtempSync(join(TOOLS, 'sync-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const grid = { beats: Array.from({ length: 10 }, (_, i) => i * 0.5), downbeats: [0, 2, 4], hits: [{ t: 2.02, strength: 0.9 }], bars: [{ t: 0, energy: 0.3 }, { t: 2, energy: 1 }] }
  writeFileSync(join(dir, 'grid.json'), JSON.stringify(grid))
  const plan = { actors: [], moves: [], drifts: [], cues: [{ sound: 'click-button-soft', at: 'drop(1,3)' }] }
  const build = `const land=w.drop(1,3)
    const target=w.shape({id:'stamp',x:360,w:80,h:80})
    w.camera.moveTo(target,{at:w.bar(1)-.32,by:land,fill:.54})
    w.camera.glide({shutter:.3},{at:land-.45,by:land,arc:{shutter:.5}})
    w.cue(w.hit(1,3),'swish-soft')`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header: { ...header, grid: 'grid.json' }, scenes: [{ name:'music',beats:8,plan }], build }))
  const stage = await Stage.open(dir, '16:9', 1 / 6)
  t.after(() => stage.close())
  const result = await stage.page.evaluate(() => ({
    times: window.stage.sound().cues.map(c => c.t),
    bounds: window.stage.look(2.02).seen.find(actor => actor.id === 'stamp')!.box,
  }))
  assert.deepEqual(result.times, [2.02, 2.02])
  assert.ok(Math.abs(result.bounds[0] + result.bounds[2]) < 2)
})

test('rhythm notes distinguish a loud isolated sound from an attack on a bar energy rise', () => {
  const channel = new Float32Array(RATE * 3)
  const downbeats = [0, 1, 2, 3]
  assert.throws(() => barLevels([channel, channel], downbeats, 1), /no audible bars/)
  channel.fill(0.25, 0, RATE).fill(0.75, RATE)
  const bars = barLevels([channel, channel], downbeats, 1)
  assert.deepEqual(bars, [{t:0, energy:1/3}, {t:1, energy:1}, {t:2, energy:1}])
  const hits = [{ t: 0.56, strength: 1 }, { t: 1.012, strength: 0.89 }, { t: 2.01, strength: 0.92 }]
  const grid = { beats: [0, 0.25], bpm: 240, bars, hits, downbeats, confidence: 1 }
  assert.match(rhythm(grid), /Possible drops in seconds, strongest first 1.012$/)
  assert.match(rhythm({ ...grid, hits: [] }), /No distinct drops/)
})

test('fast travel opens the shutter, calm reads and invisible motion stay sharp', async t => {
  const dir = mkdtempSync(join(TOOLS, 'speed-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `w.camera.set({ shutter:0, shutterBoost:1.2, grain:0 },0)
    const motion=curve([0,-2700],[1,0],[2,2700,0],[2.5,-60],[3,0],[3.5,60])
    w.shape({id:'tab',w:120,h:180,fill:'#000000'}).add({x:motion})
    const hidden=w.group({opacity:0})
    w.shape({parent:hidden,w:100,h:180}).add({x:t=>(t-3)*6000})
    w.text('jump',{font:'face',size:80,y:330}).glyphs.stagger(.04,{y:curve([1,0],[1.5,20],[2,0])})`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', 0.5)
  t.after(() => stage.close())
  const result = await stage.page.evaluate(async () => {
    const png = await window.stage.sheet([1,3,1],3,64,false)
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    return [0,1,2].map(i => [...ctx.getImageData(400+i*966,270,160,1).data].filter((v,j)=> j%4===0 && v>6 && v<250).length)
  })
  assert.ok(result[0] > 30, result.toString())
  assert.ok(result[1] < 5, result.toString())
  assert.equal(result[0], result[2])
})

test('shutter catches a fast entry at the crop and a reversal inside one frame', async t => {
  const dir = mkdtempSync(join(TOOLS, 'flight-'))
  t.after(() => rmSync(dir, { recursive: true }))
  const build = `w.camera.set({shutter:0,shutterBoost:1,grain:0},0)
    const tab=w.shape({w:90,h:160,fill:'#000000'})
    flight(tab,[[.9,-1920,0],[1.1,0,0],[1.9,-720,0],[2,0,0],[2.1,-720,0]],0)`
  writeFileSync(join(dir, 'score.json'), JSON.stringify({ header, scenes: [], build }))
  const stage = await Stage.open(dir, '16:9', .5)
  t.after(() => stage.close())
  const widths = await stage.page.evaluate(async () => {
    const png = await window.stage.sheet([1,2],2,64,false)
    const bitmap = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob())
    const ctx = new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d')!
    ctx.drawImage(bitmap,0,0)
    return [0,966+400].map(x => [...ctx.getImageData(x,270,160,1).data].filter((v,j) => j%4===0 && v>6 && v<250).length)
  })
  for (const width of widths) assert.ok(width > 35, widths.toString())
})

test('typed input follows actual wrapped text, remains readable and loses its caret on blur', () => {
  const w = new World({ ...header, format: '16:9', beats: [], downbeats: [] }, new Map([['face', face('archivo')]]))
  const line = w.text('One two three', { font: 'face', size: 20, align: 'left', wrap: 90, clock: w.clock(() => .5) })
  const caret = typeIn(line, { at: .25, by: 1.25, until: 1.5, color: '#121212' })
  assert.equal(caret.num('opacity', .1), 0)
  assert.equal(line.num('typed', .75), 6)
  assert.equal(line.num('typed', 1.5), 13)
  for (const t of [.3, .75, 1.4]) {
    assert.equal(caret.num('opacity', t), 1)
    assert.equal(caret.num('x', t), line.caret(t)[0] + caret.num('w', t))
    assert.equal(caret.num('y', t), line.caret(t)[1])
  }
  assert.ok(caret.num('y', 1.4) > caret.num('y', .3))
  assert.equal(caret.num('opacity', 1.6), 0)
  assert.throws(() => typeIn(line, { at: .5, by: 1, until: .8, color: '#000000' }), /caret/)
})
