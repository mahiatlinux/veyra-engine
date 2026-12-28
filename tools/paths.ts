import { join } from 'node:path'

export const ROOT = join(import.meta.dirname, '..')
export const TOOLS = join(ROOT, '.tools')
export const FONTS = join(ROOT, 'assets', 'fonts')
export const FFMPEG = join(ROOT, 'node_modules', 'ffmpeg-static', 'ffmpeg')
export const AUDIO_CLI = join(TOOLS, 'audio', 'audiocpp_cli')
export const MUSIC_MODEL = join(TOOLS, 'models', 'stable-audio-3-medium-q8_0.gguf')
export const ONNX = join(TOOLS, 'node_modules', 'onnxruntime-node')
export const CUTTER = join(TOOLS, 'models', 'birefnet-lite-fp16.onnx')
export const KIT = { source: 'https://codeload.github.com/wyzowl/sfx-kit/tar.gz', commit: '92780e7ab0cdfb557497a988089c47f46e8c7412' }
export const PROFILE = join(TOOLS, 'profile')
export const SOUNDS = join(TOOLS, `sfx-kit-${KIT.commit}`)

process.env.PLAYWRIGHT_BROWSERS_PATH = join(TOOLS, 'browsers')
