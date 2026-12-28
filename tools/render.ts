import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdirSync, renameSync, rmSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { WebSocketServer } from 'ws'
import { cutFrames } from '../engine/film.ts'
import type { Format } from '../engine/world.ts'
import { FFMPEG } from './paths.ts'
import { Stage } from './stage.ts'

const CHUNK = 6

export type Job = { stage: Stage; format: Format; scale: number; samples: number; crf: number; preset: string; pages: number; out: string; audio: string | null }

export async function movie(job: Job): Promise<{ seconds: number; frames: number; hash: string }> {
  const started = performance.now()
  const pages = await job.stage.workers(Array.from({ length: job.pages - 1 }, () => job.format), job.scale)
  const { width, height, header } = job.stage.info
  const frames = Math.round(header.duration * header.fps)
  mkdirSync(dirname(job.out), { recursive: true })
  const colour = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
  const partial = `${job.out}.${process.pid}.mp4`
  const encoder = spawn(FFMPEG, [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', `${width}x${height}`, '-r', String(header.fps), ...colour, '-i', 'pipe:0',
    ...(job.audio ? ['-i', job.audio, '-c:a', 'aac', '-b:a', '320k', '-aac_pns', '0', '-shortest'] : []),
    '-c:v', 'libx264', '-preset', job.preset, '-crf', String(job.crf), '-pix_fmt', 'yuv420p', ...colour, '-movflags', '+faststart', partial,
  ], { stdio: ['pipe', 'inherit', 'inherit'] })
  const failed = Promise.withResolvers<never>()
  const ended = once(encoder, 'close')
  encoder.on('error', failed.reject)
  encoder.stdin.on('error', failed.reject)
  encoder.on('close', (code) => {
    if (code !== 0) failed.reject(new Error(`encoding ${job.out} failed with code ${code}`))
  })
  const digest = createHash('sha256')
  const server = new WebSocketServer({ server: job.stage.server, maxPayload: width * height * 1.5 })
  const replies = new Map<number, () => void>()
  const waiting = new Map<number, Buffer>()
  let written = 0
  let writing = Promise.resolve()
  let next = 0
  const render = async () => {
    server.on('connection', (socket, request) => {
      let index = Number(request.url!.slice(1))
      const end = Math.min(frames, index + CHUNK)
      socket.on('error', failed.reject)
      socket.on('message', (data: Buffer) => {
        if (!Number.isInteger(index) || index < written || index >= end || waiting.has(index) || data.length !== width * height * 1.5) {
          failed.reject(new Error(`unexpected frame ${index}, ${data.length} bytes`))
          return
        }
        waiting.set(index++, data)
        if (index === end) {
          replies.set(end, () => socket.close(1000))
          writing = writing.then(async () => {
            for (let frame = waiting.get(written); frame; frame = waiting.get(written)) {
              waiting.delete(written++)
              digest.update(frame)
              if (!encoder.stdin.write(frame)) await once(encoder.stdin, 'drain')
              if (replies.has(written)) {
                replies.get(written)!()
                replies.delete(written)
              }
            }
          }).catch(failed.reject)
        }
      })
    })
    await Promise.all(pages.map(async (page) => {
      while (next < frames) {
        const from = next
        next = Math.min(frames, from + CHUNK)
        await page.evaluate(([a, b, s]) => window.stage.stream(a, b, s), [from, next, job.samples] as const)
      }
    }))
    await writing
    if (written !== frames) throw new Error(`received ${written} of ${frames} frames`)
    encoder.stdin.end()
    const [code] = await ended
    if (code !== 0) throw new Error(`encoding ${job.out} failed with code ${code}`)
    renameSync(partial, job.out)
  }
  try {
    await Promise.race([render(), failed.promise])
  } finally {
    for (const socket of server.clients) socket.terminate()
    server.close()
    if (encoder.exitCode === null) encoder.kill()
    await ended
    rmSync(partial, { force: true })
  }
  return { seconds: (performance.now() - started) / 1000, frames, hash: digest.digest('hex') }
}

export async function sheet(stage: Pick<Stage, 'page'>, times: number[], columns: number, samples: number, out: string, mode: 'strip' | 'map' | 'palette' = 'strip') {
  const { png, palettes } = await stage.page.evaluate(async ([t, c, s, mode]) => {
    const palettes: string[] = []
    const png = await window.stage.sheet(t, c, s, mode === 'map', mode === 'palette' ? palettes : undefined)
    return { png, palettes }
  }, [times, columns, samples, mode] as const)
  mkdirSync(dirname(out), { recursive: true })
  await writeFile(out, Buffer.from(png, 'base64'))
  return palettes.join(' | ')
}

export async function sudden(dir: string, format: Format): Promise<number[]> {
  const stage = await Stage.open(dir, format, 1 / 6)
  try {
    const changes = await stage.page.evaluate(() => window.stage.changes(1))
    const cuts = cutFrames(stage.info.header, stage.info.header.fps)
    const found = changes.flatMap((change, k) => {
      if (cuts.has(k)) return []
      const near = [k - 3, k - 2, k - 1, k + 1, k + 2, k + 3].filter((j) => j >= 0 && j < changes.length && !cuts.has(j)).map((j) => changes[j]).sort((a, b) => a - b)
      if (!near.length) return []
      const usual = near[near.length >> 1]
      const cut = (change > 6 && change > 6 * Math.max(0.5, usual)) || (change > 20 && change > 3 * Math.max(1, usual))
      return cut || (change >= 0.6 && change >= 5 * Math.max(0.08, usual)) ? [k] : []
    })
    return found.filter((k) => !found.includes(k - 1)).map((k) => k / stage.info.header.fps)
  } finally {
    await stage.close()
  }
}
