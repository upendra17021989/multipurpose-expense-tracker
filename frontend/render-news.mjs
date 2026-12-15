import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bundle } from '@remotion/bundler'
import { renderMedia, selectComposition } from '@remotion/renderer'

const inputFile = resolve(process.argv[2])
const inputProps = JSON.parse(await readFile(inputFile, 'utf8'))
const jobFolder = dirname(inputFile)
const imageFiles = new Map()
const assetPrefix = `/${randomUUID()}/`
inputProps.scenes.forEach((scene, index) => {
  if (!scene.imageFile) return
  if (basename(scene.imageFile) !== scene.imageFile || !/\.(png|jpe?g)$/i.test(scene.imageFile)) {
    throw new Error('Invalid scene image filename')
  }
  imageFiles.set(`${assetPrefix}${index}`, scene.imageFile)
})
const server = createServer((request, response) => {
  const filename = imageFiles.get(request.url)
  if (!filename) {
    response.writeHead(404).end()
    return
  }
  const stream = createReadStream(join(jobFolder, filename))
  stream.on('open', () => {
    response.setHeader('Content-Type', filename.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg')
    stream.pipe(response)
  })
  stream.on('error', () => response.destroy())
})
const bundleDirectory = await mkdtemp(join(tmpdir(), 'news-remotion-'))

try {
  await new Promise((accept, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', accept)
  })
  for (const [index, scene] of inputProps.scenes.entries()) {
    if (scene.imageFile) scene.imageUrl = `http://127.0.0.1:${server.address().port}${assetPrefix}${index}`
  }
  const publicDir = join(bundleDirectory, 'assets')
  await mkdir(publicDir)
  console.log('Bundling the news composition')
  const serveUrl = await bundle({
    entryPoint: fileURLToPath(new URL('./src/pages/personal/news-studio/render-entry.jsx', import.meta.url)),
    outDir: join(bundleDirectory, 'bundle'),
    publicDir,
  })
  const browserExecutable = process.env.NEWS_STUDIO_REMOTION_BROWSER || undefined
  console.log('Opening the composition in Chromium')
  const composition = await selectComposition({ serveUrl, id: 'NewsStoryboard', inputProps, browserExecutable })
  console.log(`Rendering ${composition.durationInFrames} frames at ${composition.width}x${composition.height}`)
  await renderMedia({
    composition,
    serveUrl,
    inputProps,
    browserExecutable,
    codec: 'h264',
    muted: true,
    concurrency: 2,
    outputLocation: join(jobFolder, 'remotion.mp4'),
    licenseKey: process.env.NEWS_STUDIO_REMOTION_LICENSE_KEY || undefined,
  })
} finally {
  server.close()
  await rm(bundleDirectory, { recursive: true, force: true })
}
