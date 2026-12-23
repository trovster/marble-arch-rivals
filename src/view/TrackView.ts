import { DoubleSide, Group, Mesh, MeshPhongMaterial, MeshLambertMaterial } from 'three'
import { TRAY, type Track } from '../sim/Track.ts'
import { Mesher, ring, type Point } from './Mesher.ts'
import { arch, masonry, startGate } from './Arch.ts'
import { stencils, tarmac } from './Paint.ts'

export const palettes = [
  ['#69b6d8', '#ffc539'],
  ['#87c8b0', '#24bfd3'],
  ['#9b8aca', '#f787b0'],
  ['#ed9b6d', '#ffd12b'],
  ['#5372a9', '#ff6339'],
]
export function point(t: Track, s: number, d: number, h = 0): Point {
  const c = t.line(s)
  return [c.x + c.nx * d, t.height(s, d) + h, c.z + c.nz * d]
}

export function buildTrack(t: Track, clip: string) {
  const root = new Group(),
    rails = new Mesher(),
    glass = new Mesher(),
    details = new Mesher(),
    rubber = new Mesher()
  const navy = '#20293e',
    cream = '#fff4d6',
    red = '#fa392e',
    felt = '#a8201a'
  for (let i = 0; i < t.length * 100; i += 5) {
    const s = i / 100,
      end = Math.min(t.length, (i + 5) / 100)
    const p = (d: number, h = 0) => point(t, s, d, h),
      q = (d: number, h = 0) => point(t, end, d, h)
    const band = (m: Mesher, d: number, h: number, x: number, y: number, c: string) =>
      m.quad(p(d, h), p(x, y), q(x, y), q(d, h), c)
    const high = t.P.wall,
      top = t.wallHeight(s)
    band(rails, -0.204, -0.027, 0.204, -0.027, navy)
    const bend = Math.abs(t.line(s).k) > 0.01
    for (const side of [-1, 1]) {
      const a = 0.2 * side,
        b = 0.217 * side
      const stripe = bend ? (Math.floor(i / 15) % 2 ? cream : red) : '#c7cfdd'
      band(rails, a, -0.004, a, high, '#313b52')
      band(rails, b, -0.027, b, high, '#2a3346')
      band(rails, a, high, b, high, stripe)
      band(details, a - side * 0.0004, high * 0.51, a - side * 0.0004, high * 0.83, stripe)
      band(glass, a, high, a, top, '#c3faff')
      if (i % 40 === 0) {
        band(details, a - side * 0.001, 0, a - side * 0.001, high + 0.003, clip)
        band(details, a - side * 0.001, high + 0.003, b + side * 0.002, high + 0.003, clip)
        band(details, b + side * 0.002, -0.029, b + side * 0.002, high + 0.003, clip)
        band(details, a - side * 0.002, 0.017, a - side * 0.002, 0.023, navy)
        band(details, 0.155 * side, -0.03, a, -0.03, '#657389')
      }
    }
    if (i % 40 === 0) band(details, -0.19, -0.03, 0.19, -0.03, '#475064')
  }
  for (const b of t.bumpers) {
    const y = t.height(b.s, b.d)
    const circle = (h: number, scale = 1) => ring(b.x, y + h, b.z, b.r * scale, 12)
    let prev = circle(-0.02)
    for (const [h, col, scale] of [
      [0.02, navy, 1],
      [0.034, cream, 1],
      [0.056, navy, 1],
      [0.071, cream, 1],
      [0.086, navy, 1],
      [0.11, '#ff9f10', 1],
      [0.118, '#ffd53d', 0.86],
    ] as const) {
      const next = circle(h, scale)
      rubber.band(prev, next, () => col)
      prev = next
    }
    rubber.cap(prev, '#ffde48')
    rubber.cap(circle(0.1182, 0.41), '#f7a21b')
  }
  const finish = t.length - 1
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 3; j++) {
      const at = (x: number, y: number) => point(t, finish + y * 0.025, -0.2 + x * 0.025, 0.001)
      details.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), (i + j) % 2 ? cream : '#171827')
    }
  // The tray that catches everyone. Its sides carry on from the kerbs, and the back is high enough to stop the quickest.
  const c = t.line(t.length),
    lip = t.height(t.length),
    heading = Math.atan2(c.tx, -c.tz),
    under = -TRAY.drop - 0.02
  const at = (u: number, d: number, h: number): Point => [c.x + c.tx * u + c.nx * d, lip + h, c.z + c.tz * u + c.nz * d]
  const slab = (u: number, d: number, from: number, to: number, w: number, long: number, top: string, side = navy) =>
    rails.box(...at(u, d, from), w, to - from, long, [top, side, side], heading)
  slab(TRAY.long / 2, 0, under, -TRAY.drop, 0.4, TRAY.long, felt)
  slab(-0.004, 0, under, -0.0005, 0.434, 0.008, navy)
  slab(TRAY.long + 0.0085, 0, under, 0.105, 0.434, 0.017, cream)
  for (const side of [-1, 1]) slab(TRAY.long / 2, side * 0.2085, under, t.P.wall, 0.017, TRAY.long, clip)
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 2; j++) {
      const p = (x: number, y: number) => at(TRAY.long - 0.0005, -0.2 + x * 0.025, 0.045 + y * 0.025)
      details.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), (i + j) % 2 ? cream : '#171827')
    }
  const gate = startGate()
  const accents = new Mesh(details.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }))
  accents.receiveShadow = true
  const screens = new Mesh(
    glass.geometry(),
    new MeshPhongMaterial({
      side: DoubleSide,
      color: 0x9de7ff,
      opacity: 0.105,
      transparent: true,
      depthWrite: false,
      shininess: 60,
    }),
  )
  screens.renderOrder = 2
  const posts = masonry(rubber),
    paint = stencils(t)
  root.add(arch(), gate, tarmac(t), paint, masonry(rails), accents, posts, screens)
  return { root, gate, posts, paint, screens }
}
