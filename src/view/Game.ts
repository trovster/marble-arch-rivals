import { Euler, Quaternion, Vector3 } from 'three'
import { gates, Race } from '../sim/Race.ts'
import { REAL } from '../sim/Track.ts'
import { Stage, tracks } from './Stage.ts'
import { views } from './Cameras.ts'
import { marbles, slug } from '../marbles.ts'
import { Sound } from '../Sound.ts'
import { Haptics } from '../Haptics.ts'
import { read, write } from '../Storage.ts'

const el = (id: string) => document.getElementById(id)!
const options = new URLSearchParams(location.search)
const motion = matchMedia('(prefers-reduced-motion:reduce)')
const fields = [6, 12, 18]
const indexFor = (key: string, names: string[]) => Math.max(0, names.map(slug).indexOf(options.get(key) ?? read(key) ?? ''))
const clock = (secs: number) => secs.toFixed(3) + ' s'
const ordinal = (n: number) => n + ([, 'st', 'nd', 'rd'][n] ?? 'th')
const chip = (i: number) => {
  const icon = document.createElement('i')
  icon.className = 'ball'
  icon.title = marbles[i][0]
  icon.style.setProperty('--x', (i % 6) * 20 + '%')
  icon.style.setProperty('--y', Math.floor(i / 6) * 50 + '%')
  return icon
}

type Screen = 'title' | 'race' | 'pause' | 'results'
export class Game {
  stage: Stage
  state: Screen = 'title'
  private track = indexFor('track', tracks)
  private chosen = indexFor(
    'marble',
    marbles.map((m) => m[0]),
  )
  private field = Number(options.get('marbles') ?? read('marbles') ?? 12)
  private ids: number[] = []
  private icons: HTMLButtonElement[] = []
  private muted = read('mute') === '1'
  private sound?: Sound
  private feedback = new Haptics(el('surface'))
  private speed = options.has('slow') ? 0.25 : 1
  private last = 0
  private owed = 0
  private countdown = 0
  private offset = new Vector3()
  private fps = 60
  private drag?: { id: number; x: number; y: number }
  private dirty = true
  private touch = matchMedia('(pointer:coarse)').matches || options.has('touch')
  private previousOrder = ''
  private hudKey = ''
  private art = options.has('card')
  race!: Race
  constructor(canvas: HTMLCanvasElement) {
    const stage = (this.stage = new Stage(canvas))
    if (import.meta.env.DEV && (options.has('atlas') || options.has('icon'))) {
      stage.atlas(options.has('icon'))
      return
    }
    if (!fields.includes(this.field)) this.field = 12
    if (this.art) this.chosen = 0
    for (const [id, m] of marbles.entries()) {
      const button = document.createElement('button')
      button.setAttribute('aria-label', m[0])
      button.title = m[0]
      button.append(chip(id))
      button.onclick = () => {
        this.chosen = id
        write('marble', slug(m[0]))
        this.showMarble()
      }
      el('tray').append(button)
    }
    for (const button of el('field').querySelectorAll('button'))
      button.onclick = () => {
        this.field = Number(button.textContent)
        write('marbles', String(this.field))
        this.showField()
      }
    for (const [dir, id] of [
      [-1, 'previous'],
      [1, 'next'],
    ] as const)
      el(id).onclick = () => {
        this.track = (this.track + dir + tracks.length) % tracks.length
        write('track', slug(tracks[this.track]))
        this.showTrack()
      }
    el('race').onclick = el('again').onclick = () => {
      this.unlock()
      this.start()
    }
    el('leave').onclick = el('change').onclick = () => this.home()
    el('resume').onclick = el('stop').onclick = () => this.pause()
    el('views')
      .querySelectorAll('button')
      .forEach((b, i) => (b.onclick = () => this.look(i)))
    el('photo').onclick = () => this.photo()
    el('mute').onclick = () => this.toggle()
    el('skip').onclick = () => {
      if (this.state === 'race' && !this.race.marbles[0].on) this.skip()
    }
    for (const button of document.querySelectorAll('button')) this.feedback.button(button)
    const surface = el('surface')
    surface.onpointerdown = (e) => {
      if (e.pointerType === 'touch') this.touch = true
      if (this.state === 'title' || this.state === 'race') {
        this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
        surface.setPointerCapture(e.pointerId)
      }
    }
    surface.onpointermove = (e) => {
      const d = this.drag
      if (d && e.pointerId === d.id) {
        if (this.state === 'race') stage.cameras.turn += (d.x - e.clientX) * 0.007
        else {
          const q = new Quaternion().setFromEuler(new Euler((e.clientY - d.y) * 0.018, (d.x - e.clientX) * 0.018, 0))
          stage.turn.premultiply(q).normalize()
        }
        d.x = e.clientX
        d.y = e.clientY
        this.dirty = true
      }
    }
    surface.onpointerup = surface.onpointercancel = () => {
      this.drag = undefined
    }

    addEventListener('keydown', (e) => {
      const side = ['ArrowRight', 'ArrowLeft'].indexOf(e.key)
      if ((e.repeat && side < 0) || e.altKey || e.ctrlKey || e.metaKey) return
      if (side >= 0) {
        if (this.state === 'race') stage.cameras.turn += side ? -0.1 : 0.1
        return
      }
      switch (e.key.toLowerCase()) {
        case 'p':
        case 'escape':
          this.pause()
          break
        case 'm':
          this.toggle()
          break
        case 'c':
          this.photo()
          break
        case '1':
        case '2':
        case '3':
          this.look(Number(e.key) - 1)
          break
        default:
          return
      }
      e.preventDefault()
    })
    addEventListener('blur', () => {
      this.drag = undefined
    })
    addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'race') this.pause()
      this.last = performance.now()
    })
    new ResizeObserver(() => {
      this.dirty = true
    }).observe(canvas)
    el('stats').hidden = !options.has('stats')
    this.updateMute()
    this.home()
    if (options.has('at') || options.has('seed') || options.has('camera') || options.has('slow')) this.start(true)
    this.loop(performance.now())
  }
  private screen(state: Screen) {
    this.state = state
    el('app').dataset.state = state
    for (const id of ['title', 'results', 'pause']) el(id).hidden = state !== id
    el('hud').hidden = el('stop').hidden = state !== 'race'
    el('photo').hidden = state !== 'race' && state !== 'pause'
    this.drag = undefined
    if (state !== 'race') {
      this.sound?.roll()
      if (navigator.userActivation?.hasBeenActive) this.feedback.stop()
    }
    this.dirty = true
  }
  private unlock() {
    if (!this.sound && !this.muted && window.AudioContext) {
      try {
        this.sound = new Sound()
      } catch {
        /* Play silently when Web Audio is unavailable. */
      }
    }
    this.sound?.active(!this.muted)
  }
  private toggle() {
    this.muted = !this.muted
    this.unlock()
    write('mute', this.muted ? '1' : '0')
    this.updateMute()
  }
  private updateMute() {
    el('mute').setAttribute('aria-pressed', String(this.muted))
    el('mute')
      .querySelector('use')!
      .setAttribute('href', this.muted ? '#i-off' : '#i-on')
  }
  private home() {
    this.screen('title')
    this.showTrack()
    this.showField()
  }
  private showTrack() {
    // Trace the selected course from its real centre line.
    this.stage.load(this.art ? 0 : this.track)
    const t = this.stage.track
    el('track').textContent = t.name
    el('length').textContent = 'Track · ' + Math.round(t.length - 1.7) + ' m'
    const samples = []
    for (let i = 0; i < t.length; i += 0.09) samples.push(t.line(i))
    const xs = samples.map((p) => p.x),
      zs = samples.map((p) => p.z)
    const x = Math.min(...xs),
      z = Math.min(...zs),
      w = Math.max(...xs) - x,
      h = Math.max(...zs) - z
    const k = Math.min(61 / w, 37 / h)
    el('route').setAttribute(
      'd',
      'M' +
        samples
          .map((p) => [(34 + (p.x - x - w / 2) * k).toFixed(1), (22 + (p.z - z - h / 2) * k).toFixed(1)].join(' '))
          .join('L'),
    )
    this.showMarble()
  }
  private showField() {
    el('field')
      .querySelectorAll('button')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(this.field === fields[i])))
  }
  private showMarble() {
    el('chosen').textContent = marbles[this.chosen][0]
    el('tray')
      .querySelectorAll('button')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(i === this.chosen)))
    this.stage.title(this.chosen)
    this.dirty = true
  }
  private start(preview = false) {
    const seed = preview && options.has('seed') ? Number(options.get('seed')) | 0 : Math.floor(Math.random() * 4294967296)
    const stage = this.stage
    stage.load(this.track)
    const others = gates(18, seed + 118).filter((i) => i !== this.chosen)
    this.ids = [this.chosen, ...others.slice(0, this.field - 1)]
    const race = (this.race = new Race(stage.track, this.field, seed))
    stage.begin(this.ids, race)
    const view = views.findIndex((v) => v.toLowerCase() === options.get('camera'))
    this.icons = this.ids.map((marble, id) => {
      const button = document.createElement('button')
      button.append(chip(marble))
      button.title = marbles[marble][0]
      button.setAttribute('aria-label', 'Follow ' + marbles[marble][0])
      // On the way down as well, because an overtake can move it before the click.
      button.onclick = button.onpointerdown = () => this.look(0, id)
      this.feedback.button(button)
      return button
    })
    this.icons[0].classList.add('mine')
    el('order').replaceChildren(...this.icons)
    el('order').style.setProperty('--count', String(this.field))
    el('order').style.setProperty('--across', String(this.field > 12 ? this.field / 2 : this.field))
    this.previousOrder = this.hudKey = ''
    this.screen('race')
    this.look(view >= 0 ? view : motion.matches ? 2 : 0)
    this.countdown = preview && options.has('at') ? 0 : 3
    this.owed = 0
    this.last = performance.now()
    const at = Math.max(0, Math.min(90, Number(options.get('at')) || 0))
    while (preview && !race.still && race.time < at) stage.advance(race)
    race.sound = (a, b, v) => {
      this.sound?.impact(a, b, v)
      if (a.id === 0 && v > 0.2 && navigator.userActivation?.hasBeenActive)
        this.feedback.play([Math.min(60, Math.round(13 + v * 19))])
    }
    if (this.countdown) this.sound?.beep(3)
    this.signal()
    this.hud()
    if (race.still) this.finish()
  }
  private signal() {
    const n = Math.ceil(this.countdown),
      slot = this.race.marbles[0].slot
    el('signal').hidden = !n
    el('signal').innerHTML = n
      ? '<small>Gate ' + ((slot % 6) + 1) + ' · Row ' + (1 + Math.floor(slot / 6)) + '</small>' + n
      : ''
  }
  /** Changes the camera, and straightens it. In the first view, `who` is the marble to follow: 0 is yours. */
  private look(view: number, who = 0) {
    if (this.state !== 'race') return
    const c = this.stage.cameras
    // Already there, so only a drag needs undoing. Starting again would make it jump.
    if (c.view !== view || c.who !== who) c.at = 0
    c.view = view
    c.who = who
    c.turn = 0
    this.hud()
  }
  private photo() {
    if (this.state !== 'race' && this.state !== 'pause') return
    // Draw the same frame again, because the browser empties the canvas once it has been shown.
    this.stage.play(this.race, Math.min(1, this.owed), 0)
    this.stage.renderer.domElement.toBlob((blob) => {
      if (blob) void save(blob)
    })
  }
  private pause() {
    if (this.state === 'race') {
      el('raceName').textContent = tracks[this.track] + ' · ' + this.field + ' marbles'
      el('hint').hidden = !this.touch
      el('keys').hidden = this.touch
      this.screen('pause')
      this.sound?.active(false)
    } else if (this.state === 'pause') {
      this.last = performance.now()
      this.screen('race')
      this.unlock()
    }
  }
  private skip() {
    this.race.sound = undefined
    while (!this.race.still) this.stage.advance(this.race)
    this.stage.cameras.at = 0
    this.finish()
  }
  private finish() {
    this.screen('results')
    const race = this.race,
      order = race.standings,
      rival = race.rival
    const n = order.indexOf(race.marbles[0]) + 1
    el('venue').textContent = tracks[this.track] + ' · ' + this.field + ' marbles'
    el('outcome').textContent = race.marbles[0].on ? 'Still out there' : n === 1 ? 'You won!' : 'You came ' + ordinal(n)
    el('rival').textContent =
      rival < 0
        ? 'A clean run. Nobody hit you.'
        : marbles[this.ids[rival]][0] + ' hit you ' + (race.hits[rival] === 1 ? 'once' : race.hits[rival] + ' times') + '.'
    const list = el('list')
    list.replaceChildren()
    order.forEach((m, i) => {
      const row = document.createElement('li')
      const rank = document.createElement('strong'),
        time = document.createElement('time')
      rank.textContent = m.on ? '–' : String(i + 1)
      time.textContent = m.on ? 'Still out there' : clock(m.done)
      if (!m.id) row.className = 'mine'
      row.append(rank, chip(this.ids[m.id]), marbles[this.ids[m.id]][0], time)
      list.append(row)
    })
    list.scrollTop = 0
    this.sound?.finish()
  }
  private hud() {
    const race = this.race,
      { view, who } = this.stage.cameras,
      shown = race.marbles[who],
      order = race.standings
    const signature = order.map((m) => m.id).join(',')
    if (signature !== this.previousOrder) {
      order.forEach((m, i) => (this.icons[m.id].style.order = String(i))) // Moving the elements would lose the focus.
      this.previousOrder = signature
    }
    const key = [signature, view, who, race.marbles[0].on, this.chosen].join('-')
    if (this.hudKey === key) return
    this.hudKey = key
    el('position').textContent = ordinal(order.indexOf(shown) + 1)
    el('following').textContent = el('tag').textContent = marbles[this.ids[who]][0]
    el('skip').hidden = race.marbles[0].on
    this.icons.forEach((b, id) => b.setAttribute('aria-pressed', String(!view && id === who)))
    el('views')
      .querySelectorAll('button')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(i === view && !who)))
  }
  /** Puts a label over a marble. */
  private mark(label: HTMLElement, id: number, shown = true) {
    const { stage } = this,
      canvas = stage.renderer.domElement
    const p = this.offset.copy(stage.balls.poses[id].pos),
      c = stage.cameras.camera
    const radius = (REAL.r / (2 * Math.tan((c.fov * Math.PI) / 360) * c.position.distanceTo(p))) * canvas.clientHeight
    p.project(c)
    const edge = label.offsetWidth / 2 + 6,
      x = Math.max(edge, Math.min(canvas.clientWidth - edge, (1 + p.x) * canvas.clientWidth * 0.5)),
      y = (1 - p.y) * canvas.clientHeight * 0.5 - radius - 16
    label.hidden = !shown || p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1
    label.style.transform = 'translate(' + x + 'px,' + y + 'px)'
  }
  private loop = (now: number) => {
    let dt = Math.min(0.12, Math.max(0, (now - this.last) * 0.001))
    this.last = now
    const { stage, race } = this
    if (this.state === 'race') {
      if (this.countdown > 0) {
        const before = Math.ceil(this.countdown),
          remain = this.countdown - dt
        this.countdown = Math.max(0, remain)
        dt = Math.max(0, -remain)
        if (before !== Math.ceil(this.countdown)) {
          this.signal()
          this.sound?.beep(Math.ceil(this.countdown))
        }
      }
      this.owed += dt * REAL.hz * this.speed
      while (this.owed >= 1 && !race.still) {
        stage.advance(race)
        this.owed--
      }
      stage.play(race, Math.min(1, this.owed), dt)
      this.hud()
      const { who } = stage.cameras
      this.sound?.roll(race.marbles[0])
      el('time').textContent = clock(race.marbles[who].done || race.time)
      this.mark(el('marker'), 0)
      this.mark(el('tag'), who, who > 0)
      if (race.still) this.finish()
    } else if (this.dirty) {
      if (this.state === 'title') {
        const bottom = el('title').querySelector('.ticket')!.getBoundingClientRect().top
        stage.showcase(bottom / stage.renderer.domElement.clientHeight)
      } else stage.play(race, Math.min(1, this.owed), 0)
    }
    if (options.has('stats') && dt) {
      this.fps += (1 / dt - this.fps) * 0.06
      const info = stage.renderer.info.render
      el('stats').textContent = Math.round(this.fps) + ' fps · ' + info.calls + ' calls · ' + info.triangles + ' tris'
    }
    this.dirty = false
    requestAnimationFrame(this.loop)
  }
}

async function save(blob: Blob) {
  const file = new File([blob], 'marble-arch-rivals.png', { type: blob.type })
  // On an iPhone or iPad only the share sheet can save to Photos.
  if ('standalone' in navigator && navigator.maxTouchPoints > 1 && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch (error) {
      if ((error as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  Object.assign(document.createElement('a'), { href: url, download: file.name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
