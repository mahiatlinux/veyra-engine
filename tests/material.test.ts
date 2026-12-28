import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { chromium } from 'playwright-core'
import { captureComponent } from '../tools/ingest/layers.ts'
import { grab } from '../tools/ingest/web.ts'
import type { Piece } from '../engine/ui.ts'
import { materials } from '../tools/ingest/material.ts'
import { importFootage } from '../tools/ingest/take.ts'
import { FFMPEG } from '../tools/paths.ts'

function film(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), 'film-material-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('a fresh mobile session isolates the card at close-up density and blocks writes', async (t) => {
  const requests: string[] = []
  const server = createServer((req, res) => {
    requests.push(req.method!)
    if (req.url === '/account') return setTimeout(() => res.end('Balance'), 150)
    res.setHeader('Content-Type', 'text/html')
    res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        article{position:relative;width:320px;height:160px;background:#1464ed;border-radius:12px}
        button,a{position:absolute;left:24px;top:60px;width:84px;height:32px;box-sizing:border-box}
      </style>
      <article>
        <h2>Loading</h2>
        <button disabled style="top:110px">Locked</button>
        <button style="top:110px;left:140px;opacity:0">Hidden</button>
        <button>Covered</button>
        <button><span>Transfer</span></button>
        <a href="/history" style="left:140px">View   history</a>
        <button style="left:276px">Partial</button>
      </article>
      <button style="top:250px">Outside</button>
      <article style="margin-top:150px">
        <h2>Accounts</h2>
        ${Array.from({ length: 10 }, (_, i) => `<button style="left:${i * 30}px;width:26px" aria-label="Account ${i}"></button>`).join('')}
      </article>
      <script>
        fetch('/submit', {method:'POST'})
        fetch('/account').then(r => r.text()).then(label => document.querySelector('h2').textContent = label)
      </script>`)
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const dir = film(t)
  const { media, accent } = await materials(dir, url, [], 'iPhone 15')
  assert.deepEqual(requests, ['GET', 'GET'])
  assert.equal(media[0].id, 'app-balance')
  assert.deepEqual([media[0].w, media[0].h, media[0].radius], [1920, 960, 72])
  assert.deepEqual(media[0].controls, [
    { label: 'Transfer', box: [144, 360, 504, 192] },
    { label: 'View history', box: [840, 360, 504, 192] },
  ])
  assert.deepEqual(media[0].details!.map(d => d.label), ['Balance'])
  assert.deepEqual(media[1].controls, Array.from({ length: 8 }, (_, i) => ({
    label: `Account ${i}`, box: [i * 180, 360, 156, 192],
  })))
  assert.equal(accent, '#1464ed')
  const image = readFileSync(join(dir, media[0].path))
  assert.equal(image.readUInt32BE(16), 1920)
  const { media: [shot] } = await materials(dir, undefined, [join(dir, media[0].path)], undefined)
  assert.deepEqual(shot.focus, media[0].focus)
  assert.equal(shot.controls, undefined)
  assert.equal(shot.details, undefined)
})

test('a capture reads current settings and exact crop positions without interacting', async t => {
  const server = createServer((_, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.end(`<!doctype html><style>
      article{position:relative;margin:40px;width:600px;height:380px;border-radius:12px;background:white}
      input,button,select,output,label{display:block;margin:0;width:160px;height:24px;box-sizing:border-box}
    </style>
    <article>
      <label for=gain>Mic gain</label>
      <input id=gain type=range value=10>
      <button role=switch aria-checked=false>Monitor</button>
      <input type=checkbox aria-label="Filter">
      <select aria-label="Preset"><option>Speech</option><option selected>Studio</option></select>
      <output aria-label="Peak">-12 dB</output>
      <div role=tab aria-selected=true>Input</div>
      <span id=threshold>Threshold</span><div role=slider aria-labelledby=threshold aria-valuetext="25%">25%</div>
      <nav>Browse</nav><div hidden>Hidden</div><div data-private>Secret</div>
      <input type=password value="password"><input value="text">
      <span style="opacity:0">Invisible</span><span aria-hidden=true>Ignored</span>
      <div style="position:absolute;top:420px">Outside</div>
      <div contenteditable>Personal notes</div><div>Monitor</div><div>Studio</div>
      <strong>48 kHz</strong><div>48   kHz</div>
    </article>
    <script>
      document.querySelector('input').value = 85
      document.querySelector('[type=checkbox]').checked = true
      for(const event of ['click','focusin','input','change'])
        document.addEventListener(event, () => document.querySelector('article').remove())
    </script>`)
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const { media: [settings] } = await materials(film(t), url, [], undefined)
  assert.deepEqual(settings.controls, [{ label: 'Monitor', box: [0, 192, 640, 96] }])
  assert.deepEqual(settings.details!.map(d => d.label), [
    'Mic gain 85', 'Monitor off', 'Filter on', 'Preset Studio', 'Peak -12 dB', 'Input selected', 'Threshold 25%', '48 kHz',
  ])
  assert.deepEqual(settings.details!.slice(0, 5).map(d => d.box), [96, 192, 288, 384, 480].map(y => [0, y, 640, 96]))
})

test('a vector logo keeps its proportions and the crop tracks changes in the recording', async (t) => {
  const dir = film(t)
  const logoPath = join(dir, 'logo.svg')
  writeFileSync(logoPath, '<svg width="80" height="40" xmlns="http://www.w3.org/2000/svg"><rect width="70" height="40" fill="#ff4010"/></svg>')
  const movie = join(dir, 'demo.webm')
  writeFileSync(movie, execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', "color=black:s=400x220:r=10:d=0.6,drawbox=x=345:y=12:w=45:h=40:color=white:t=fill:enable='gte(t,0.3)'", '-f', 'webm', 'pipe:1']))
  const { logo, media: [take], accent, preview } = await materials(dir, undefined, [logoPath, movie], undefined)
  assert.ok(preview)
  assert.equal(preview.readUInt32BE(16), 1024)
  assert.ok(take.timeline!.some(line => line.includes('0.30') && line.includes('changes')))
  assert.ok(logo)
  assert.equal(logo.w, 2 * logo.h)
  assert.deepEqual(logo.focus, [0, 0, logo.w * 70 / 80, logo.h])
  assert.equal(accent, '#ff4010')
  assert.equal(take.kind, 'take')
  assert.equal(take.path, join('recordings', take.id))
  const [left, top, width, height] = take.focus
  assert.ok(left > take.w / 3 && left + width >= take.w * 0.95)
  assert.ok(top < take.h / 10 && height < take.h)
})

test('a slow fade keeps every 24 fps picture and a failed replacement keeps the take', (t) => {
  const dir = film(t)
  const file = join(dir, 'fade.mp4')
  execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=400x220:r=24:d=1,fade=in:s=0:n=23:color=white', file])
  const { take, sample } = importFootage(dir, 'fade', file, 0, 1)
  assert.equal(take.shots.length, 60)
  assert.equal(new Set(take.shots).size, 24)
  const before = readFileSync(sample)
  assert.throws(() => importFootage(dir, 'fade', file, 2, 3), /no frames decoded/)
  assert.deepEqual(readFileSync(sample), before)
})

test('web controls lift off a clean plate with their type, transparent corners, and shadows', async t => {
  const server = createServer((_, res) => {
    res.setHeader('Content-Type', 'text/html')
    res.end(`<!doctype html><style>
      article { position:relative; margin:40px; width:480px; height:160px; background:#183550; border-radius:18px }
      button,a { position:absolute; top:68px; color:white; font:18px/40px sans-serif }
      button { left:48px; border:1px solid #ffffff80; border-radius:24px; width:116px; background:#ffffff32; box-shadow:0 6px 12px #020b22bb }
      a { left:218px }
      #save, #secret { opacity:1!important }
      #secret { position:absolute; margin:0; left:300px; top:28px; background:red; width:60px; height:20px }
    </style>
    <article><h2 data-private id=secret>SecretCompany</h2><button id=save><span>Notify me</span></button><a href="/play">Listen now</a>
    </article>`)
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  const dir = film(t)
  const { media } = await materials(dir, `http://127.0.0.1:${(server.address() as AddressInfo).port}`, [], undefined)
  const source = media.find(s => s.kind === 'piece')!
  assert.equal(source.id, 'app-article-layers')
  assert.doesNotMatch(JSON.stringify(media), /SecretCompany/i)
  const piece: Piece = JSON.parse(readFileSync(join(dir, source.path), 'utf8'))
  assert.deepEqual(piece.layers.map(l => l.id), ['back', 'notify-me', 'listen-now'])
  assert.deepEqual([piece.w, piece.h], [1920, 640])
  const pixels = (file: string) => execFileSync(FFMPEG, ['-v', 'error', '-i', join(dir, file), '-pix_fmt', 'rgba', '-f', 'rawvideo', '-'], { maxBuffer: 6 << 20 })
  const flat = pixels(media[0].path)
  const [back, button] = piece.layers
  const image = pixels(back.image!.src)
  assert.ok(button.x < 192 && button.w > 464 && button.h > 176)
  const [x, y, w, h] = media[0].controls![0].box
  assert.deepEqual([button.x + button.w / 2, button.y + button.h / 2], [x + w / 2, y + h / 2])
  const swatch = (x: number, y: number) => [...image.subarray((y * piece.w + x) * 4, (y * piece.w + x) * 4 + 3)]
  assert.deepEqual(swatch(296, 340), [24, 53, 80])
  assert.deepEqual(swatch(1232, 130), [24, 53, 80])
  for (const l of piece.layers.slice(1)) {
    const control = pixels(l.image!.src)
    assert.equal(control[3], 0)
    for (let i = 0; i < l.w * l.h; i++) {
      const alpha = control[4 * i + 3] / 255
      const p = ((l.y + Math.floor(i / l.w)) * piece.w + l.x + i % l.w) * 4
      for (let c = 0; c < 3; c++) image[p + c] = Math.round(image[p + c] * (1 - alpha) + control[i * 4 + c] * alpha)
    }
  }
  let error = 0
  for (let i = 0; i < flat.length; i++) error += Math.abs(image[i] - flat[i])
  assert.ok(error / flat.length < 0.05, `mean channel error ${error / flat.length}`)
})

test('the take preview finds a brief colour change between the start, midpoint and end', t => {
  const dir = film(t)
  const file = join(dir, 'signal.mkv')
  execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', "color=red:s=160x90:r=30:d=2,drawbox=c=0x008200:t=fill:enable='between(t,0.1,0.26)'", '-c:v', 'ffv1', file])
  const { samples, lines } = importFootage(dir, 'signal', file, 0, 2)
  assert.equal(samples[0], 6)
  assert.ok(samples.includes(5))
  assert.ok(lines.some(line => line.includes('0.10  abrupt change, frame 6')))
})

test('vision sees the rendered Figma piece with its own layers and no extra cast entries', async t => {
  const dir = film(t)
  const { media, preview } = await materials(dir, undefined, ['tests/fixtures/accounts.fig'], undefined)
  assert.deepEqual(media.map(m => m.id), ['accounts'])
  assert.ok(preview)
  const rgb = execFileSync(FFMPEG, ['-v', 'error', '-i', '-', '-vf', 'scale=64:48', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { input: preview })
  assert.ok(rgb.some((blue, i) => i % 3 === 2 && blue > 180 && blue > rgb[i - 2] + 50))
})

test('a component keeps its CSS registration at 6x with separate transparent controls and no private pixels', async t => {
  const dir = film(t)
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 320, height: 180 }, deviceScaleFactor: 6 })
  await page.setContent(`<style>
    body{background:lime} article{position:absolute;left:36px;top:30px;width:240px;height:70px;background:#fafafa;border-radius:32px}
    button{position:absolute;left:180px;top:15px;width:40px;height:40px;border:0;border-radius:50%;background:#1155dd}
    [data-private]{position:absolute;left:80px;top:24px;width:48px;height:28px;background:red}
  </style><article><div data-private></div><button style="z-index:2"><span> </span></button></article><button></button>`)
  const before = await page.content()
  const { piece } = await captureComponent(page, dir, 'field', 'article', { parts: { send: 'button' }, padding: 4 })
  assert.equal(await page.content(), before)
  assert.deepEqual(piece.layers.map(l => [l.id, l.x, l.y, l.w, l.h]), [['back', 0, 0, 248, 78], ['send', 180, 15, 48, 48]])
  const pixels = piece.layers.map(l => {
    const path = join(dir, l.image!.src)
    assert.equal(readFileSync(path).readUInt32BE(16), 6 * l.w)
    const bytes = execFileSync(FFMPEG, ['-v', 'error', '-i', path, '-pix_fmt', 'rgba', '-f', 'rawvideo', 'pipe:1'], { maxBuffer: 4e6 })
    return (x: number, y: number) => {
      const i = 4 * (6 * y * 6 * l.w + 6 * x)
      return [...bytes.subarray(i, i + 4)]
    }
  })
  assert.equal(pixels[0](3, 3)[3], 0)
  assert.deepEqual(pixels[0](204, 39), [250, 250, 250, 255])
  assert.deepEqual(pixels[0](93, 36), [250, 250, 250, 255])
  assert.deepEqual(pixels[1](24, 24), [17, 85, 221, 255])
  assert.equal(pixels[1](6, 6)[3], 0)
  await assert.rejects(captureComponent(page, dir, '../bad', 'article'), /a name/)
  await assert.rejects(captureComponent(page, dir, 'test', 'button'), /one match/)
  await assert.rejects(captureComponent(page, dir, 'test', 'article', { parts: { bill: '[data-private]' } }), /public/)
  await assert.rejects(captureComponent(page, dir, 'test', 'article', { parts: { send: 'button', mark: 'span' } }), /overlaps/)
  await assert.rejects(grab(dir, 1, 'test', false, 8), /--layers/)
  await assert.rejects(grab(dir, 1, 'test', true, 0), /density/)
})

test('palette carries small vivid product details through a mostly white screen', async t => {
  const dir = film(t)
  const input = join(dir, 'card.svg')
  writeFileSync(input, `<svg width="144" height="144" xmlns="http://www.w3.org/2000/svg">
    <rect width="144" height="144" fill="#f5f5fa"/>
    <rect width="144" height="55" fill="#ffffff"/>
    <rect width="140" height="8" fill="#101010"/>
    <rect width="9" height="9" x="60" y="60" fill="#f75016"/>
    <rect width="140" height="12" y="22" opacity="0" fill="#00ff00"/>
  </svg>`)
  const { media } = await materials(dir, undefined, [input], undefined)
  assert.deepEqual(media[0].palette, ['#f5f5fa', '#f75016', '#101010'])
})

test('a screen import preserves the decoded RGB pixels of small multicoloured details', t => {
  const dir = film(t)
  const source = join(dir, 'ui.mkv')
  execFileSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=30:duration=0.1', '-c:v', 'png', source])
  const { take } = importFootage(dir, 'ui', source, 0, 0.1)
  const pixels = (file: string) => execFileSync(FFMPEG, ['-v', 'error', '-i', file, '-frames:v', '1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'])
  assert.ok(pixels(source).equals(pixels(join(dir, take.path, '0000.png'))))
})
