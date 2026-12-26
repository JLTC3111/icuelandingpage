import { spawn } from 'node:child_process'
import { readdir, stat, rename, unlink } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const force = process.argv.includes('--force')
const run = (command, args) => new Promise((resolve, reject) => {
  const process = spawn(command, args, { stdio: ['ignore', 'ignore', 'pipe'] })
  let stderr = ''
  process.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-4000) })
  process.on('error', reject)
  process.on('exit', code => code === 0 ? resolve() : reject(new Error(`${command} exited ${code}: ${stderr}`)))
})

// Keep supplied recordings intact. Only these smaller files are used in cards,
// where they play about 500px tall under a dark overlay. Each recording gets an
// AV1 copy and an H.264 copy for devices without AV1. One long keyframe interval
// is enough, because the cards loop from the start and never seek.
const formats = {
  '.preview.mp4': ['-c:v', 'libx264', '-preset', 'veryslow', '-crf', '32'],
  '.av1.preview.mp4': ['-c:v', 'libsvtav1', '-preset', '4', '-crf', '58', '-svtav1-params', 'tune=0:scm=1'],
}
for (const locale of ['vi', 'en']) {
  const directory = path.join(root, 'public/videos', locale)
  for (const filename of await readdir(directory)) {
    if (!filename.endsWith('.mp4') || filename.endsWith('.preview.mp4') || filename.endsWith('.tmp.mp4')) continue
    const original = path.join(directory, filename)
    const sourceInfo = await stat(original)
    for (const [extension, codec] of Object.entries(formats)) {
      const output = original.replace(/\.mp4$/, extension)
      const existing = await stat(output).catch(() => null)
      if (!force && existing && existing.mtimeMs >= sourceInfo.mtimeMs) continue
      const temporary = output.replace(/\.mp4$/, '.tmp.mp4')
      try {
        await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', original,
          '-map', '0:v:0', '-an', '-vf', "scale=w='min(960,iw)':h=-2", '-r', '24', '-g', '600',
          ...codec, '-pix_fmt', 'yuv420p', '-movflags', '+faststart', temporary])
        await rename(temporary, output)
        console.log(`${locale}/${path.basename(output)}: ${sourceInfo.size} → ${(await stat(output)).size} bytes`)
      } catch (error) {
        await unlink(temporary).catch(() => {})
        throw error
      }
    }
  }
}
