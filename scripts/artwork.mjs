// Regenerates the brand artwork from brand/ and the running game: node scripts/artwork.mjs [URL]  (npm run artwork).
// Needs `npm run dev` running (default http://127.0.0.1:5173/), ImageMagick, and Playwright's headless Chromium or Chrome. See docs/artwork.md.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = resolve(import.meta.dirname, '..')
const URL_ = process.argv[2] ?? process.env.ARTWORK_URL ?? 'http://127.0.0.1:5173/'
const cache = join(homedir(), 'Library/Caches/ms-playwright')
const BIN = [
  process.env.CHROME_BIN,
  ...(existsSync(cache)
    ? readdirSync(cache)
        .filter((d) => d.startsWith('chromium_headless_shell-'))
        .map((d) => join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'))
    : []),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((p) => p && existsSync(p))
if (!BIN) throw new Error('No Chrome found: set CHROME_BIN')
const profile = mkdtempSync(join(tmpdir(), 'artwork-')),
  portFile = join(profile, 'DevToolsActivePort')
const chrome = spawn(
  BIN,
  [
    '--headless',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--hide-scrollbars',
    '--mute-audio',
    '--allow-file-access-from-files',
    'about:blank',
  ],
  { stdio: 'ignore' },
)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const magick = (...args) => execFileSync('magick', args, { cwd: ROOT })

try {
  for (let t = 0; !existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n'); t++) {
    if (t > 100) throw new Error('Chrome did not start')
    await sleep(100)
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0]
  const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((res, rej) => {
    ws.onopen = res
    ws.onerror = rej
  })
  let id = 0
  const pending = new Map()
  ws.onmessage = ({ data }) => {
    const msg = JSON.parse(data),
      call = pending.get(msg.id)
    if (!call) return
    pending.delete(msg.id)
    msg.error ? call.rej(new Error(msg.error.message)) : call.res(msg.result)
  }
  const send = (method, params = {}) =>
    new Promise((res, rej) => {
      const n = ++id
      pending.set(n, { res, rej })
      ws.send(JSON.stringify({ id: n, method, params }))
    })
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  const open = async (url, width, height, scale = 1, transparent = false) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false })
    await send('Emulation.setDefaultBackgroundColorOverride', transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : {})
    await send('Page.navigate', { url })
    await sleep(300)
  }
  const until = async (test, problem) => {
    for (let t = 0; !(await run(test)); t++) {
      if (t > 150) throw new Error(problem)
      await sleep(100)
    }
  }
  const shot = async (file, options = {}) => {
    writeFileSync(
      join(ROOT, file),
      Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...options })).data, 'base64'),
    )
    console.log(file)
  }
  await send('Page.enable')
  for (const d of ['ui', 'img']) mkdirSync(join(ROOT, 'public/assets', d), { recursive: true })

  await open(pathToFileURL(join(ROOT, 'brand/logo.html')).href, 1200, 530, 1, true)
  await until("document.body.className==='ready'", 'Logo font did not load')
  await shot('brand/logo.png')
  magick('brand/logo.png', '-trim', '+repage', '-define', 'webp:lossless=true', 'public/assets/ui/logo.webp')
  for (const [mode, w, h] of [
    ['atlas', 768, 384],
    ['icon', 1024, 1024],
    ['card', 1200, 630],
  ]) {
    await open(URL_ + '?' + mode, w, h, mode === 'card' ? 2 : 1, mode !== 'card')
    await until("!!window.game && !!document.querySelector('#splash.done')", 'Run the dev server first')
    await run(`document.querySelectorAll('#app > :not(#surface)').forEach(el=>el.hidden=true)
      document.getElementById('splash').remove()
      document.documentElement.style.background='transparent'
      document.body.style.background='transparent'`)
    if (mode === 'card') {
      await run(`(async()=>{
        const img=new Image();img.src='assets/ui/logo.webp?'+Date.now()
        img.style.cssText='position:absolute;width:100%;top:0;left:0'
        await img.decode()
        const box=document.createElement('div')
        box.style.cssText='position:absolute;left:3.5%;width:48%;top:24%;text-align:center;padding-top:22%;'
        box.append(img)
        const line=document.createElement('b')
        line.style.cssText='font:italic 900 39px Barlow;color:#fff5d8;text-shadow:0px 4px #161f36,-2px 0 #161f36,2px 0 #161f36;display:block;transform:rotate(-4deg)'
        line.innerText='Pick a side. Let it roll.'
        box.append(line);document.body.append(box)
      })()`)
      await sleep(400)
      await shot('public/assets/img/og-image.jpg', {
        format: 'jpeg',
        quality: 89,
        clip: { x: 0, y: 0, width: w, height: h, scale: 0.5 },
      })
    } else {
      await sleep(500)
      await shot('brand/' + mode + '.png')
    }
  }
  magick('brand/atlas.png', '-quality', 89, 'public/assets/ui/tray.webp')
  for (const [name, size] of [
    ['favicon-32', 32],
    ['apple-touch-icon', 180],
    ['icon-192', 192],
    ['icon-512', 512],
  ]) {
    magick(
      'brand/icon.png',
      '-background',
      '#172135',
      '-flatten',
      '-resize',
      size + 'x' + size,
      '-alpha',
      'off',
      '-strip',
      'public/assets/ui/' + name + '.png',
    )
  }
  ws.close()
} finally {
  chrome.kill('SIGKILL')
  rmSync(profile, { recursive: true, force: true, maxRetries: 4 })
}
