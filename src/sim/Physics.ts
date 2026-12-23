import { G, TRAY, Track, type Contact, type Parameters } from './Track.ts'
export type Ball = Contact & {
  id: number
  slot: number
  vx: number
  vy: number
  vz: number
  wx: number
  wy: number
  wz: number
  on: boolean
  done: number
}
export class World {
  P: Parameters
  track: Track
  marbles: Ball[] = []
  time = 0
  knocks = 0
  bumps = 0
  high = 0
  impact?: (a: Ball, b: Ball | 'rubber' | 'wall' | 'road', speed: number) => void

  constructor(track: Track, P: Parameters = track.P) {
    this.track = track
    this.P = P
    this.marbles = []
    this.time = 0
    this.knocks = 0
    this.bumps = 0
    this.high = 0
  }
  add(s: number, d: number, v = 0) {
    const c = this.track.line(s),
      m: Ball = {
        slot: 0,
        d,
        h: 0,
        nx: 0,
        ny: 1,
        nz: 0,
        gap: 0,
        cx: 0,
        cz: 0,
        id: this.marbles.length,
        s,
        x: c.x + c.nx * d,
        z: c.z + c.nz * d,
        y: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        wx: 0,
        wy: 0,
        wz: 0,
        on: true,
        done: 0,
      }
    this.track.under(m)
    m.y = m.h + this.P.r / m.ny
    const f = -(c.tx * m.nx + c.tz * m.nz) / m.ny,
      l = Math.sqrt(1 + f * f)
    m.vx = (c.tx * v) / l
    m.vy = (f * v) / l
    m.vz = (c.tz * v) / l
    m.wx = (m.ny * m.vz - m.nz * m.vy) / this.P.r
    m.wy = (m.nz * m.vx - m.nx * m.vz) / this.P.r
    m.wz = (m.nx * m.vy - m.ny * m.vx) / this.P.r
    this.marbles.push(m)
    return m
  }
  /** Kinetic, spinning and potential energy, for each kilogram. */
  energy() {
    let e = 0
    for (const m of this.marbles)
      if (m.on)
        e += (m.vx ** 2 + m.vy ** 2 + m.vz ** 2) / 2 + 0.2 * this.P.r ** 2 * (m.wx ** 2 + m.wy ** 2 + m.wz ** 2) + G * m.y
    return e
  }
  /** A knock against something that doesn't move, with outward normal n. Masses are 1. Returns the push. */
  hit(m: Ball, nx: number, ny: number, nz: number, e: number, mu: number, roll = 0) {
    const r = this.P.r,
      vn = m.vx * nx + m.vy * ny + m.vz * nz
    if (vn >= 0) return 0
    if (vn < -0.12) this.impact?.(m, ny ? 'road' : e === this.P.rubberE ? 'rubber' : 'wall', -vn)
    const jn = -(1 + (vn < -0.12 ? e : 0)) * vn
    m.vx += jn * nx
    m.vy += jn * ny
    m.vz += jn * nz
    if (roll) {
      // rolling resistance and the slow loss of spin on the spot, as torques
      const spin = m.wx * nx + m.wy * ny + m.wz * nz,
        ax = m.wx - spin * nx,
        ay = m.wy - spin * ny,
        az = m.wz - spin * nz,
        w = Math.sqrt(ax * ax + ay * ay + az * az)
      const cut = w ? Math.min(1, (roll * jn) / (0.4 * r) / w) : 0,
        slow = spin ? Math.min(1, (this.P.spinDown * jn) / (0.4 * r) / Math.abs(spin)) : 0
      m.wx -= ax * cut + spin * nx * slow
      m.wy -= ay * cut + spin * ny * slow
      m.wz -= az * cut + spin * nz * slow
    }
    // the speed of the touching point: v + w × (-r n)
    let ux = m.vx - r * (m.wy * nz - m.wz * ny),
      uy = m.vy - r * (m.wz * nx - m.wx * nz),
      uz = m.vz - r * (m.wx * ny - m.wy * nx)
    const un = ux * nx + uy * ny + uz * nz
    ux -= un * nx
    uy -= un * ny
    uz -= un * nz
    const u = Math.sqrt(ux * ux + uy * uy + uz * uz)
    if (u < 1e-12) return jn
    const j = Math.min(mu * jn, (u * 2) / 7) / u,
      jx = -ux * j,
      jy = -uy * j,
      jz = -uz * j,
      t = 1 / (0.4 * r)
    m.vx += jx
    m.vy += jy
    m.vz += jz
    m.wx -= (ny * jz - nz * jy) * t
    m.wy -= (nz * jx - nx * jz) * t
    m.wz -= (nx * jy - ny * jx) * t
    return jn
  }
  pair(a: Ball, b: Ball) {
    const { r, glassE, glassMu } = this.P,
      dx = b.x - a.x,
      dy = b.y - a.y,
      dz = b.z - a.z,
      q = dx * dx + dy * dy + dz * dz
    if (q >= 4 * r * r || !q) return
    const l = Math.sqrt(q),
      nx = dx / l,
      ny = dy / l,
      nz = dz / l,
      fix = (2 * r - l) / 2
    a.x -= nx * fix
    a.y -= ny * fix
    a.z -= nz * fix
    b.x += nx * fix
    b.y += ny * fix
    b.z += nz * fix
    const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz
    if (vn >= 0) return
    if (vn < -0.08) {
      this.knocks++
      this.impact?.(a, b, -vn)
    }
    const jn = (-(1 + (vn < -0.05 ? glassE : 0)) * vn) / 2
    a.vx -= jn * nx
    a.vy -= jn * ny
    a.vz -= jn * nz
    b.vx += jn * nx
    b.vy += jn * ny
    b.vz += jn * nz
    const sx = a.wx + b.wx,
      sy = a.wy + b.wy,
      sz = a.wz + b.wz // both spins move the touching points the same way
    let ux = b.vx - a.vx - r * (sy * nz - sz * ny),
      uy = b.vy - a.vy - r * (sz * nx - sx * nz),
      uz = b.vz - a.vz - r * (sx * ny - sy * nx)
    const un = ux * nx + uy * ny + uz * nz
    ux -= un * nx
    uy -= un * ny
    uz -= un * nz
    const u = Math.sqrt(ux * ux + uy * uy + uz * uz)
    if (u < 1e-12) return
    const j = Math.min(glassMu * jn, u / 7) / u,
      jx = -ux * j,
      jy = -uy * j,
      jz = -uz * j,
      t = 1 / (0.4 * r)
    a.vx -= jx
    a.vy -= jy
    a.vz -= jz
    b.vx += jx
    b.vy += jy
    b.vz += jz
    const tx = (ny * jz - nz * jy) * t,
      ty = (nz * jx - nx * jz) * t,
      tz = (nx * jy - ny * jx) * t
    a.wx -= tx
    a.wy -= ty
    a.wz -= tz
    b.wx -= tx
    b.wy -= ty
    b.wz -= tz
  }
  step() {
    this.time += 1 / this.P.hz
    this.move(this.marbles.filter((m) => m.on))
  }
  /** Moves these marbles by one tick. They only touch each other. */
  protected move(all: Ball[]) {
    const P = this.P,
      dt = 1 / P.hz,
      half = P.wide / 2 - P.r
    for (const m of all) {
      const v = Math.sqrt(m.vx ** 2 + m.vy ** 2 + m.vz ** 2),
        drag = 1 - P.air * v * dt
      m.vx *= drag
      m.vy = m.vy * drag - G * dt
      m.vz *= drag
    }
    for (let i = 0; i < all.length; i++)
      for (let j = i + 1; j < all.length; j++) if (Math.abs(all[i].s - all[j].s) < 0.2) this.pair(all[i], all[j])
    for (const m of all) {
      if (m.s > this.track.length) {
        this.land(m, dt)
        continue
      }
      if (m.gap < 1e-6) this.hit(m, m.nx, m.ny, m.nz, P.floorE, P.mu, P.roll)
      if (Math.abs(m.d) > half - 1e-6 && m.y - m.h <= this.track.wallHeight(m.s)) {
        const side = Math.sign(m.d)
        this.hit(m, -side * m.cx, 0, -side * m.cz, P.wallE, P.wallMu)
      }
      for (const b of this.track.bumpers)
        if (Math.abs(b.s - m.s) < 0.15) {
          const dx = m.x - b.x,
            dz = m.z - b.z,
            l = Math.sqrt(dx * dx + dz * dz),
            to = b.r + P.r
          if (l > 0 && l < to && m.y - m.h < 0.118) {
            if (this.hit(m, dx / l, 0, dz / l, P.rubberE, P.rubberMu) > 0.1) this.bumps++
            m.x = b.x + (dx / l) * to
            m.z = b.z + (dz / l) * to
          }
        }
      m.x += m.vx * dt
      m.y += m.vy * dt
      m.z += m.vz * dt
      this.track.under(m)
      if (Math.abs(m.d) > half && m.y - m.h <= this.track.wallHeight(m.s)) {
        const by = Math.abs(m.d) - half,
          side = Math.sign(m.d)
        m.x -= side * m.cx * by
        m.z -= side * m.cz * by
        this.track.under(m)
        this.high = Math.max(this.high, m.y - m.h - P.r)
      }
      if (m.gap < 0) {
        m.x -= m.nx * m.gap
        m.y -= m.ny * m.gap
        m.z -= m.nz * m.gap
        m.gap = 0
      }
    }
  }
  /** Past the end of the track: over the lip, then between the four walls of the tray. The walls have no top, but nobody gets that high. */
  private land(m: Ball, dt: number) {
    const { P, track } = this,
      { r } = P,
      c = track.line(track.length),
      lip = track.height(track.length)
    m.x += m.vx * dt
    m.y += m.vy * dt
    m.z += m.vz * dt
    const along = () => (m.x - c.x) * c.tx + (m.z - c.z) * c.tz,
      across = () => (m.x - c.x) * c.nx + (m.z - c.z) * c.nz
    const push = (nx: number, ny: number, nz: number, by: number, e: number, mu: number, roll = 0) => {
      if (by <= 0) return
      m.x += nx * by
      m.y += ny * by
      m.z += nz * by
      this.hit(m, nx, ny, nz, e, mu, roll)
    }
    push(0, 1, 0, lip - TRAY.drop + r - m.y, TRAY.feltE, TRAY.feltMu, TRAY.feltRoll)
    push(-c.tx, 0, -c.tz, along() - TRAY.long + r, TRAY.wallE, P.wallMu)
    const side = Math.sign(across())
    push(-side * c.nx, 0, -side * c.nz, Math.abs(across()) - P.wide / 2 + r, TRAY.wallE, P.wallMu)
    // The nearest point of the lip, or of the wall below it.
    const u = along(),
      up = Math.max(0, m.y - lip),
      l = Math.sqrt(u * u + up * up)
    if (u > 0 && l > 0) push((c.tx * u) / l, up / l, (c.tz * u) / l, r - l, P.floorE, P.mu)
    m.s = track.length + along()
    m.d = across()
    m.h = lip - TRAY.drop
    m.gap = 1 // so that a marble which bounces back up isn't still touching where it left
  }
}
