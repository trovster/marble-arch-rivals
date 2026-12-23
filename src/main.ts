import './style.css'

// iOS home-screen apps under the translucent status bar can lay out one status bar short of the screen, leaving a strip at the
// bottom, and report it inconsistently. A full-screen app is the size of the screen, so when the window is full width, size the
// game from the screen (--app-h) instead of the viewport.
if ((navigator as Navigator & { standalone?: boolean }).standalone) {
  const root = document.documentElement
  root.classList.add('standalone')
  const fit = () => {
    const short = Math.min(screen.width, screen.height),
      long = Math.max(screen.width, screen.height),
      w = root.clientWidth
    root.style.setProperty('--app-h', w === short ? `${long}px` : w === long ? `${short}px` : '100%')
  }
  new ResizeObserver(fit).observe(root)
  addEventListener('load', fit)
}
// iPad Safari pinch-zooms the page whatever the viewport tag says.
for (const type of ['gesturestart', 'gesturechange']) addEventListener(type, (e) => e.preventDefault(), { passive: false })

const splash = document.getElementById('splash')!
try {
  await document.fonts.ready
  await document.fonts.load('italic 900 24px Barlow')
  const { Game } = await import('./view/Game.ts')
  const game = new Game(document.querySelector('#scene')!)
  if (import.meta.env.DEV) Object.assign(window, { game })
  splash.classList.add('done')
} catch (error) {
  splash.textContent = /WebGL/.test(String(error))
    ? 'Marble Arch Rivals needs WebGL 2. Turn on graphics acceleration, then reload.'
    : "Marble Arch Rivals didn't finish loading. Check your connection, then reload."
  splash.setAttribute('role', 'alert')
  console.error(error)
}

// Offline: sw.js (emitted by the build) precaches the whole game. Needs https or localhost.
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
