// Marbles roll on the exact shape of the track, not on triangles: a centre line of straights and arcs, a height, and a banked cross-section.
export const G = 9.81
export const REAL = {
  r: 0.025,
  wide: 0.4,
  wall: 0.045,
  mu: 0.3,
  roll: 0.006,
  floorE: 0.35,
  wallE: 0.6,
  wallMu: 0.2,
  glassE: 0.92,
  glassMu: 0.08,
  rubberE: 0.9,
  rubberMu: 0.5,
  air: 0.0032,
  spinDown: 0.004,
  hz: 480,
  bank: 1.3,
  dish: 0,
}

/** The box that catches everyone after the end of the track. It is as wide as the track, and deep enough that nobody blocks the way in. */
export const TRAY = { long: 0.42, drop: 0.07, wallE: 0.4, feltE: 0.15, feltMu: 0.5, feltRoll: 0.03 }

export const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** Pieces: { go: metres, fall: % } or { turn: degrees (+ is right), r: radius, fall: % }. Slope and banking ease from one piece to the next. */
export type Piece = { fall: number; lean?: number } & (
  { go: number; turn?: never; r?: never } | { turn: number; r: number; go?: never }
)
export type Course = { name?: string; pieces: Piece[]; bumpers?: [number, number, number][] }
export type Parameters = typeof REAL & { level?: boolean; steep?: number }
export type Contact = {
  s: number
  x: number
  y: number
  z: number
  d: number
  h: number
  nx: number
  ny: number
  nz: number
  gap: number
  cx: number
  cz: number
}
type Line = { x: number; z: number; tx: number; tz: number; nx: number; nz: number; k: number }
const round = (n: number) => Math.round(n * 1e12) / 1e12

export class Track {
  name: string
  runs: { s: number; len: number; k: number; x: number; z: number; a: number; fall: number; lean: number }[] = []
  P: Parameters
  length: number
  ds: number
  n: number
  fall: Float64Array
  lean: Float64Array
  y: Float64Array
  bumpers: { s: number; d: number; r: number; x: number; z: number }[]
  private samples: Line[] = []
  panels: Uint8Array
  private segments: Uint8Array

  constructor({ name = '', pieces, bumpers = [] }: Course, P: Parameters = REAL) {
    this.name = name
    this.runs = []
    this.P = P
    let s = 0,
      x = 0,
      z = 0,
      a = 0
    for (const p of pieces) {
      const len = p.go ?? ((Math.abs(p.turn) * Math.PI) / 180) * p.r,
        k = p.turn ? Math.sign(p.turn) / p.r : 0
      this.runs.push({
        s,
        len,
        k,
        x,
        z,
        a,
        fall: p.fall / 100,
        lean: p.lean ?? clamp(((P.steep ?? 1.4) * P.bank ** 2 * k) / G, -0.6, 0.6),
      })
      const e = a + k * len
      if (k) {
        x += (Math.cos(a) - Math.cos(e)) / k
        z -= (Math.sin(e) - Math.sin(a)) / k
      } else {
        x += Math.sin(a) * len
        z -= Math.cos(a) * len
      }
      a = e
      s += len
    }
    this.length = s
    const ds = (this.ds = 0.01),
      n = (this.n = Math.ceil(s / ds) + 200),
      ease = 0.6
    const raw = (key: 'fall' | 'lean') => {
      // a moving average, so that nothing changes suddenly
      const v = new Float64Array(n),
        sum = new Float64Array(n + 1),
        half = Math.round(ease / 2 / ds)
      for (let i = 0, j = 0; i < n; i++) {
        while (j < this.runs.length - 1 && i * ds >= this.runs[j + 1].s) j++
        v[i] = this.runs[j][key]
        sum[i + 1] = sum[i] + v[i]
      }
      return v.map((_, i) => {
        const lo = Math.max(0, i - half),
          hi = Math.min(n, i + half + 1)
        return (sum[hi] - sum[lo]) / (hi - lo)
      })
    }
    this.panels = new Uint8Array(n)
    for (const run of this.runs)
      if (run.fall >= 0.14)
        this.panels.fill(1, Math.max(0, Math.floor((run.s - 0.1) * 100)), Math.ceil((run.s + run.len + 1) * 100))
    this.fall = raw('fall')
    this.lean = raw('lean')
    this.y = new Float64Array(n)
    // Tilting into or out of a bend lifts one edge, so the whole track drops by as much there. Neither edge ever climbs: no pits
    for (let i = 1; i < n; i++)
      this.y[i] =
        this.y[i - 1] -
        ((this.fall[i - 1] + this.fall[i]) / 2) * ds -
        (P.level ? 0 : (Math.abs(this.lean[i] - this.lean[i - 1]) * P.wide) / 2)
    // Cache rounded samples once. No platform-dependent trigonometry during a race.
    this.segments = new Uint8Array(n)
    for (let i = 0, j = 0; i < n; i++) {
      while (j + 1 < this.runs.length && (i + 1) * ds >= this.runs[j + 1].s) j++
      this.segments[i] = j
      this.samples.push(this.sample(i * ds))
    }
    this.bumpers = bumpers.map(([s, d, r = 0.03]) => {
      const c = this.line(s)
      return { s, d, r, x: c.x + c.nx * d, z: c.z + c.nz * d }
    })
  }
  private sample(s: number) {
    // the centre line: position, direction of travel (t) and right (n)
    let j = 0
    while (j < this.runs.length - 1 && s >= this.runs[j + 1].s) j++
    const { k, x, z, a, s: from } = this.runs[j],
      l = s - from,
      e = a + k * l,
      tx = Math.sin(e),
      tz = -Math.cos(e)
    const x0 = k ? x + (Math.cos(a) - Math.cos(e)) / k : x + tx * l,
      z0 = k ? z - (Math.sin(e) - Math.sin(a)) / k : z + tz * l
    return { x: round(x0), z: round(z0), tx: round(tx), tz: round(tz), nx: -round(tz), nz: round(tx), k }
  }
  line(s: number): Line {
    const i = clamp(Math.floor(s / this.ds), 0, this.n - 2),
      a = this.samples[i],
      b = this.samples[i + 1],
      u = s / this.ds - i
    // Interpolate tangent, then normalise. The maximum chord error is 18 microns.
    const dx = a.tx + (b.tx - a.tx) * u,
      dz = a.tz + (b.tz - a.tz) * u,
      scale = 1 / Math.sqrt(dx * dx + dz * dz)
    const j = this.segments[i],
      k = this.runs[j].s <= s ? this.runs[j].k : a.k
    return {
      x: a.x + (b.x - a.x) * u,
      z: a.z + (b.z - a.z) * u,
      tx: dx * scale,
      tz: dz * scale,
      nx: -dz * scale,
      nz: dx * scale,
      k,
    }
  }
  wallHeight(s: number) {
    // Transparent extensions along drops, through the landing and past the bumpers.
    const i = clamp(Math.floor(s / this.ds), 0, this.n - 1)
    return this.P.wall + (this.panels[i] ? 0.17 : 0.085)
  }
  height(s: number, d = 0) {
    const f = clamp(s / this.ds, 0, this.n - 2),
      i = Math.floor(f),
      u = f - i
    return (this.y[i] - d * this.lean[i]) * (1 - u) + (this.y[i + 1] - d * this.lean[i + 1]) * u
  }
  /** Fills `m` with where it is on the track and the ground under it. */
  under(m: Contact) {
    let c
    for (let i = 0; i < 2; i++) {
      c = this.line(m.s)
      const px = m.x - c.x,
        pz = m.z - c.z
      m.d = px * c.nx + pz * c.nz
      m.s += (px * c.tx + pz * c.tz) / Math.max(0.2, 1 - c.k * m.d)
    }
    c = this.line(m.s)
    m.d = (m.x - c.x) * c.nx + (m.z - c.z) * c.nz
    const f = clamp(m.s / this.ds, 0, this.n - 2),
      i = f | 0,
      u = f - i,
      mix = (v: Float64Array) => v[i] + (v[i + 1] - v[i]) * u
    const lean = mix(this.lean),
      dish = this.P.dish,
      q = 1 - c.k * m.d,
      slope = (this.lean[i + 1] - this.lean[i]) / this.ds,
      hs = (-mix(this.fall) - (this.P.level ? 0 : (Math.abs(slope) * this.P.wide) / 2) - m.d * slope) / q,
      hd = -lean + 2 * dish * m.d
    m.h = mix(this.y) - lean * m.d + dish * m.d * m.d
    const w = 1 / Math.sqrt(hs * hs + 1 + hd * hd)
    m.nx = (-hs * c.tx - hd * c.nx) * w
    m.ny = w
    m.nz = (-hs * c.tz - hd * c.nz) * w
    m.gap = (m.y - m.h) * w - this.P.r
    m.cx = c.nx
    m.cz = c.nz
    return c
  }
}

// Sample more often where the surface twists. Each pair of stations forms two road triangles.
export function stations(t: Track) {
  const result: number[] = []
  for (let i = 0; i / 100 < t.length;) {
    result.push(i / 100)
    const twisting = Math.abs(t.lean[i + 4] - t.lean[i]) > 1e-8
    i += twisting ? 1 : 4
  }
  result.push(t.length)
  return result
}
