import {
  OrthographicCamera,
  WebGLRenderer,
  Scene,
  Vector3,
  DirectionalLight,
  HemisphereLight,
  PCFShadowMap,
  Mesh,
  Color,
  Euler,
  Quaternion,
} from 'three'
import { Track, REAL } from '../sim/Track.ts'
import { TRACKS } from '../sim/Tracks.ts'
import type { Race } from '../sim/Race.ts'
import { Cameras } from './Cameras.ts'
import { buildTrack, palettes, point } from './TrackView.ts'
import { Marbles } from './Marbles.ts'

export const tracks = Object.keys(TRACKS)
export class Stage {
  renderer: WebGLRenderer
  cameras = new Cameras()
  scene = new Scene()
  sun = new DirectionalLight(0xffe3ba, 2.97)
  balls = new Marbles(20)
  display = new Marbles(64)
  track!: Track
  course!: ReturnType<typeof buildTrack>
  index = -1
  turn = new Quaternion()
  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }))
    r.shadowMap.enabled = true
    r.shadowMap.type = PCFShadowMap
    const sun = this.sun
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(1024)
    sun.shadow.normalBias = 0.00055
    sun.shadow.bias = -0.00028
    sun.shadow.camera.near = 0.1
    sun.shadow.camera.far = 48
    this.scene.add(new HemisphereLight(0xdeeaff, 0xc3accc, 1.68), sun, sun.target, this.balls.mesh, this.display.mesh)
    const resize = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      r.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(2500000 / w / h)))
      r.setSize(w, h, false)
      this.cameras.width = w
      this.cameras.camera.aspect = w / h
      this.cameras.camera.updateProjectionMatrix()
    }
    new ResizeObserver(resize).observe(canvas)
    resize()
  }
  load(index: number) {
    if (index === this.index) return
    if (this.course) {
      this.scene.remove(this.course.root)
      this.course.root.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose()
          o.material.map?.dispose()
          o.material.dispose()
        }
      })
    }
    this.index = index
    const name = tracks[index]
    this.track = new Track({ ...TRACKS[name], name })
    this.course = buildTrack(this.track, palettes[index][1])
    this.scene.add(this.course.root)
    this.cameras.setup(this.track)
  }
  atlas() {
    const scene = new Scene(),
      rack = new Marbles(48)
    rack.set(Array.from({ length: 18 }, (_, i) => i))
    scene.add(rack.mesh)
    rack.poses.forEach((p, i) => {
      p.pos.set((i % 6) - 2.5, 1 - Math.floor(i / 6), 0)
      p.spin.setFromEuler(new Euler(0.15, 0.82, 0.5))
      rack.place(i, 0.485)
    })
    const c = new OrthographicCamera(-3, 3, 1.5, -1.5, 0.1, 101)
    c.position.z = 80
    this.renderer.render(scene, c)
  }
  title(id: number, icon = false) {
    this.balls.mesh.visible = false
    this.display.mesh.visible = true
    this.scene.background = new Color('#a8201a')
    const { posts, paint, gate, screens } = this.course
    posts.visible = paint.visible = gate.visible = screens.visible = false
    this.display.set(icon ? [id] : [id, ...[9, 8, 1, 4, 15, 0, 13].filter((i) => i !== id).slice(0, 5)])
  }
  showcase(icon = false, bottom = 0.55) {
    this.cameras.hero(icon, bottom)
    const positions = icon
      ? [[0.94, 0, 0.181]]
      : [
          [1.116, -0.016, 0.121],
          [0.89, -0.134, 0.06],
          [0.856, 0.133, 0.064],
          [0.772, -0.043, 0.06],
          [0.68, 0.071, 0.052],
          [0.596, -0.09, 0.05],
        ]
    positions.forEach(([s, d, r], i) => {
      const p = this.display.poses[i]
      p.pos.set(...point(this.track, s, d, r * 1.01))
      if (i === 0) p.spin.copy(this.turn)
      else p.spin.setFromEuler(new Euler(i * 0.8, i * 1.5, i))
      this.display.place(i, r)
    })
    this.render(1.25)
  }
  begin(ids: number[], race: Race) {
    this.balls.mesh.visible = true
    this.display.mesh.visible = false
    this.balls.set(ids)
    for (const m of race.marbles) this.balls.poses[m.id].prev.set(m.x, m.y, m.z)
    this.scene.background = new Color(palettes[this.index][0])
    const { posts, paint, gate, screens } = this.course
    posts.visible = paint.visible = gate.visible = screens.visible = true
    this.cameras.at = 0
  }
  advance(race: Race) {
    for (const m of race.marbles) if (m.on) this.balls.poses[m.id].prev.set(m.x, m.y, m.z)
    race.step()
    for (const m of race.marbles) if (m.on) this.balls.step(m)
  }
  play(race: Race, f: number, dt: number) {
    const { cameras, course } = this
    course.gate.rotation.x = -Math.min(1, race.time * 14) * 1.72
    const leader = race.marbles.reduce((a, b) => (!b.on || (a.on && a.s > b.s) ? a : b))
    const player = race.marbles[0],
      focus = cameras.view === 1 || !player.on ? leader : player
    if (cameras.view === 2) cameras.overview()
    else cameras.follow(this.track, focus.s, dt)
    for (const m of race.marbles) {
      const p = this.balls.poses[m.id]
      p.pos.lerpVectors(p.prev, m, f)
      const elapsed = race.time - m.done
      if (!m.on) {
        const s = m.s + Math.min(0.89, elapsed * Math.hypot(m.vx, m.vz))
        p.pos.set(...point(this.track, s, m.d, REAL.r))
      }
      this.balls.place(m.id, m.on ? REAL.r : REAL.r * Math.min(1, Math.max(0, 2 - elapsed * 2)))
    }
    this.render(cameras.view === 2 ? 10 : 1.26)
  }
  private from = new Vector3(0.71, 1, -0.82).normalize()
  private render(radius: number) {
    const sun = this.sun,
      c = sun.shadow.camera
    if (c.right !== radius) {
      c.right = c.top = radius
      c.left = c.bottom = -radius
      c.updateProjectionMatrix()
    }
    sun.target.position.copy(this.cameras.focus)
    sun.position.copy(sun.target.position).addScaledVector(this.from, 20)
    this.renderer.render(this.scene, this.cameras.camera)
  }
}
