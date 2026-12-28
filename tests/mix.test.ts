import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { Survey } from '../engine/survey.ts'
import { limit, truePeak } from '../tools/audio/dsp.ts'
import { playable } from '../tools/audio/effects.ts'
import { makeMusic, Mixer } from '../tools/audio/sound.ts'
import { decode, encode, RATE } from '../tools/audio/wav.ts'
import { TOOLS } from '../tools/paths.ts'

test('a supplied track keeps its first sample, duration and measured beat phase', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'track-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'assets'))
  const track = 'assets/press test.wav'
  writeFileSync(join(dir, 'sound.json'), JSON.stringify({ track, bpm: 120, effects: 0 }))
  assert.throws(() => new Mixer(dir), /Prepare the soundtrack/)
  const pulse = Float32Array.from({ length: 5 * RATE }, (_, i) => {
    const age = (i - RATE / 8) % (RATE / 2)
    return age < 0 ? 0 : Math.sin(age * 0.05) * Math.exp(-age / 800)
  })
  const source = encode([pulse, new Float32Array(pulse.length)])
  writeFileSync(join(dir, track), source)
  await assert.rejects(makeMusic(dir, 6), /too short/)
  await makeMusic(dir, 4)
  const grid = JSON.parse(readFileSync(join(dir, 'grid.json'), 'utf8'))
  assert.ok(Math.abs(grid.bpm - 120) < 1)
  assert.ok(Math.abs(grid.beats[0] - 0.125) < 0.03)
  assert.ok(Number.isFinite(grid.confidence))
  assert.deepEqual(readFileSync(join(dir, track)), source)
  const prepared = decode(join(dir, 'audio', 'music.wav'))[0]
  assert.equal(prepared.length, RATE * 4)
  assert.ok(prepared.every((v, i) => Math.abs(v - pulse[i]) < 1e-6))
  const mix = new Mixer(dir).write('wide', { cues: [], bends: [], music: null }, 4)
  assert.ok(Number.isFinite(mix.integrated))
  assert.ok(decode(mix.path)[1].every(v => v === 0))
})

test('tracks must stay in the film assets', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'local-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'assets'))
  symlinkSync('../sound.json', join(dir, 'assets', 'escape.wav'))
  for (const track of ['https://example.org/music.wav', 'assets/../music.wav', 'assets/escape.wav', 'assets/missing.wav']) {
    writeFileSync(join(dir, 'sound.json'), JSON.stringify({ track, bpm: 120, effects: 0 }))
    await assert.rejects(makeMusic(dir, 4), track === 'assets/missing.wav' ? /ENOENT/ : /assets\//)
  }
  assert.ok(!existsSync(join(dir, 'grid.json')))
})

test('explicitly omitting music supports silence and timed app effects without preparing a track', t => {
  const dir = mkdtempSync(join(tmpdir(), 'quiet-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  writeFileSync(join(dir, 'sound.json'), JSON.stringify({ track: null, effects: 0 }))
  const mixer = new Mixer(dir)
  const sound: Survey['sound'] = { music: null, bends: [], cues: [] }
  const quiet = mixer.write('quiet', sound, 1)
  assert.ok(Number.isFinite(quiet.integrated) && Number.isFinite(quiet.peak))
  assert.deepEqual(decode(quiet.path), [new Float32Array(RATE), new Float32Array(RATE)])
  assert.ok(!existsSync(join(dir, 'grid.json')))
  assert.ok(!existsSync(join(dir, 'audio', 'music.wav')))
  mkdirSync(join(dir, 'assets'))
  const press = Float32Array.from({ length: 3600 }, (_, i) => 0.3 * Math.sin(i * 0.52) * Math.exp(-i / 800))
  writeFileSync(join(dir, 'assets', 'press.wav'), encode([press, press]))
  sound.cues.push({ t: 0.5, sound: 'assets/press.wav', rate: 1, gain: 0, pan: 0, bend: null })
  playable(dir, sound.cues)
  const pressed = mixer.write('press', sound, 1)
  const left = decode(pressed.path)[0]
  assert.ok(left.subarray(0, RATE / 2).every(v => v === 0))
  assert.ok(left.subarray(RATE / 2).some(v => v > 0.001))
  assert.ok(Number.isFinite(pressed.integrated) && Number.isFinite(pressed.peak))
})

test('format mixes keep their own stereo pan, clock and duration', (t) => {
  const dir = mkdtempSync(join(TOOLS, 'mix-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'audio'))
  writeFileSync(join(dir, 'sound.json'), JSON.stringify({ effects: 0 }))
  const tone = Float32Array.from({ length: RATE }, (_, i) => 0.1 * Math.sin(i * 0.04))
  writeFileSync(join(dir, 'audio', 'music.wav'), encode([tone, tone]))
  const mixer = new Mixer(dir)
  const score: Survey['sound'] = {
    cues: [{ t: 0.25, sound: 'click-button-soft', gain: 0, rate: 1, pan: -0.4, bend: null }],
    music: null, bends: [],
  }
  const wide = mixer.write('16x9', score, 1)
  const square = mixer.write('1x1', structuredClone(score), 1)
  assert.notEqual(wide.path, square.path)
  assert.deepEqual(readFileSync(wide.path), readFileSync(square.path))
  assert.equal(wide.integrated, square.integrated)
  assert.equal(wide.peak, square.peak)
  score.cues[0].pan = 0.4
  const tall = mixer.write('9x16', score, 1)
  assert.notDeepEqual(readFileSync(wide.path), readFileSync(tall.path))
  assert.deepEqual(readFileSync(tall.path), readFileSync(new Mixer(dir).write('solo', score, 1).path))
  score.music = 0
  score.bends.push({ rate: 1, marks: [0, 0.8, 1.6] })
  const slow = mixer.write('slow', score, 1)
  assert.notDeepEqual(readFileSync(slow.path), readFileSync(tall.path))
  assert.equal(decode(mixer.write('short', score, 0.5).path)[0].length, RATE / 2)
})

test('an app sound starts at contact and shares the mix across formats', t => {
  const dir = mkdtempSync(join(TOOLS, 'shutter-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  mkdirSync(join(dir, 'audio'))
  mkdirSync(join(dir, 'assets'))
  writeFileSync(join(dir, 'sound.json'), JSON.stringify({ effects: 0 }))
  const silence = new Float32Array(RATE)
  const music = Float32Array.from(silence, (_, i) => 0.12 * Math.sin(i * 0.072))
  writeFileSync(join(dir, 'audio', 'music.wav'), encode([music, silence]))
  const press = Float32Array.from({ length: 3600 }, (_, i) => 0.3 * Math.sin(i * 0.52) * Math.exp(-i / 800))
  writeFileSync(join(dir, 'assets', 'shutter.wav'), encode([press, press]))
  const mixer = new Mixer(dir)
  const sound: Survey['sound'] = {
    cues: [{ t: 0.5, sound: 'assets/shutter.wav', rate: 1, gain: 0, pan: 0, bend: null }], bends: [], music: null,
  }
  const wide = mixer.write('wide', sound, 1)
  const square = mixer.write('square', sound, 1)
  const right = decode(wide.path)[1]
  assert.ok(right.subarray(0, RATE / 2).every(n => n === 0))
  assert.ok(right.subarray(RATE / 2, RATE / 2 + 300).some(n => n > 0.001))
  assert.deepEqual(readFileSync(wide.path), readFileSync(square.path))
  sound.cues[0].sound = 'assets/../audio/music.wav'
  assert.throws(() => mixer.write('outside', sound, 1), /no sound/)
  sound.cues[0].sound = 'assets/missing.wav'
  assert.throws(() => mixer.write('missing', sound, 1), /ENOENT/)
})

test('the stereo limiter reserves headroom for peaks between samples', () => {
  const left = Float32Array.from({ length: RATE }, (_, i) => i >= 1000 && i < 9000 ? [0.8, 0.8, -0.8, -0.8][i % 4] : 0)
  const right = left.map(v => v / 2)
  assert.ok(truePeak([left, right]) > 0)
  const master = limit([left, right], 1, 10 ** (-2.6 / 20))
  assert.ok(truePeak(master) < -2.5)
  assert.ok(master[0][4000] > 0.4)
  assert.ok(master[1].every((v, i) => v === master[0][i] / 2))
})
