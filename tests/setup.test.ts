import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

test('first run only inspects the checkout and an encoder request installs nothing else', t => {
  const dir = mkdtempSync(join(tmpdir(), 'veyra-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  for (const folder of ['tools', 'assets', 'node_modules/ffmpeg-static', 'node_modules/playwright-core'])
    mkdirSync(join(dir, folder), { recursive: true })
  for (const file of ['tools/setup.ts', 'tools/paths.ts', 'assets/fonts.json']) copyFileSync(file, join(dir, file))
  const setup = (...flags: string[]) => execFileSync(process.execPath, ['tools/setup.ts', ...flags], { cwd: dir, encoding: 'utf8' })
  assert.match(setup(), /Dependencies missing/)
  assert.ok(!existsSync(join(dir, '.tools')))
  const stub = (file: string, body: string) => writeFileSync(join(dir, 'node_modules', file), body)
  stub('playwright-core/cli.js', 'process.exit(1)')
  stub('playwright-core/browsers.json', '{"browsers":[]}')
  stub('ffmpeg-static/install.js', "require('node:fs').writeFileSync(__dirname + '/ffmpeg', '')")
  assert.match(setup(), /--encoder +missing/)
  assert.match(setup('--encoder'), /Installing --encoder/)
  const status = setup()
  assert.match(status, /--encoder +ready/)
  for (const name of ['browser', 'login', 'fonts', 'effects', 'music', 'cutout'])
    assert.match(status, new RegExp(`--${name} +missing`))
  assert.ok(!existsSync(join(dir, '.tools')))
})
