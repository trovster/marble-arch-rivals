import { World, type Ball } from './Physics.ts'
import { random, type Track } from './Track.ts'

export const gates = (count: number, seed: number) => {
  const rnd = random(seed)
  const slots = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[slots[i], slots[j]] = [slots[j], slots[i]]
  }
  return slots
}

export class Race extends World {
  order: Ball[] = []
  finish: number
  hits: number[]
  ended = false
  ticks = 0
  /** Ticks since it ended. Nobody waits for ever for a marble to settle. */
  private after = 0
  private lastMove = 0
  private spots: number[]
  constructor(t: Track, field: number, seed: number) {
    super(t)
    this.finish = t.length - 1
    this.hits = Array(field).fill(0)
    const rnd = random(seed + 818)
    for (const slot of gates(field, seed)) {
      const m = this.add(
        0.7 - Math.floor(slot / 6) * 0.06 + (rnd() - 0.5) * 0.002,
        ((slot % 6) - 2.5) * 0.06 + (rnd() - 0.5) * 0.009,
      )
      m.slot = slot
    }
    this.spots = this.marbles.map((m) => m.s)
    this.impact = (a, b, speed) => {
      if (a.id === 0 && a.on && typeof b !== 'string') this.hits[b.id]++
      this.sound?.(a, b, speed)
    }
  }
  sound?: World['impact']
  get rival() {
    const max = Math.max(...this.hits)
    return max ? this.hits.indexOf(max) : -1
  }
  get standings() {
    return this.order.concat(this.marbles.filter((m) => m.on).sort((a, b) => b.s - a.s))
  }
  /** The race is over, and everyone who finished has come to rest in the tray. */
  get still() {
    const resting = (m: Ball) => m.s > this.track.length && Math.hypot(m.vx, m.vy, m.vz) < 0.004
    return this.ended && (this.after > 10 * this.P.hz || this.order.every(resting))
  }
  step() {
    // Marbles that are home roll on into the tray. They can't touch anyone who is still racing, so they never change the result.
    this.move(this.order)
    if (this.ended) {
      this.after++
      return
    }
    super.step()
    this.ticks++
    const last = this.order.length
    for (const m of this.marbles)
      if (m.on) {
        if (m.s >= this.finish) {
          // Interpolate across the timing line, even if two arrive in one tick.
          const c = this.track.line(this.finish)
          const speed = m.vx * c.tx + m.vz * c.tz
          m.done = this.time - Math.min(1 / this.P.hz, (m.s - this.finish) / Math.max(0.0001, speed))
          m.on = false
          this.order.push(m)
        } else if (this.ticks % 48 === 0 && Math.abs(m.s - this.spots[m.id]) > 0.02) {
          this.lastMove = this.time
          this.spots[m.id] = m.s
        }
      }
    if (this.order.length - last > 1) this.order.sort((a, b) => a.done - b.done)
    this.ended = this.order.length === this.marbles.length || this.time - this.lastMove > 4 || this.time >= 90
  }
}
