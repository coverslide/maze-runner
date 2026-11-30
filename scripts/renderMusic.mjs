import { spawn } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyFile, mkdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'

const repoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sourceDir = join(repoDir, 'audio-source')
const runtimeDir = join(repoDir, 'public/audio')
const renderer = join(repoDir, 'node_modules/strudel-render/dist/cli.js')
const tempDir = join(tmpdir(), 'mcguffins-quest-music-render')
const tracks = [
  { name: 'Arterial Ashes', file: 'arterial-ashes' },
  { name: 'Void Protocol', file: 'void-protocol' },
]

const run = (command, args) =>
  new Promise((resolveRun, rejectRun) => {
    const child = spawn(command, args, { stdio: 'inherit' })
    child.once('error', rejectRun)
    child.once('exit', (code) =>
      code === 0 ? resolveRun() : rejectRun(new Error(`${command} exited with code ${code}`)),
    )
  })

await mkdir(tempDir, { recursive: true })
await mkdir(sourceDir, { recursive: true })
await mkdir(runtimeDir, { recursive: true })

try {
  for (const track of tracks) {
    const sourceFile = join(repoDir, `src/audio/${track.file}.js`)
    const wavPath = join(tempDir, `${track.file}.wav`)

    console.log(`Rendering ${track.name}`)
    await run(process.execPath, [
      renderer,
      sourceFile,
      '--normalize',
      '-1',
      '--jobs',
      '2',
      '--chunks',
      '2',
      '--seed',
      '1',
      '-o',
      wavPath,
    ])

    await copyFile(wavPath, join(sourceDir, `${track.file}.wav`))
    await run('ffmpeg', [
      '-y',
      '-hide_banner',
      '-i',
      wavPath,
      '-map_metadata',
      '-1',
      '-af',
      'loudnorm=I=-18:TP=-1:LRA=11',
      '-c:a',
      'libvorbis',
      '-q:a',
      '5',
      '-ar',
      '48000',
      join(runtimeDir, `${track.file}.ogg`),
    ])
  }
} finally {
  await rm(tempDir, { recursive: true, force: true })
}
