import type { Ball } from './sim/Physics.ts'
import { random } from './sim/Track.ts'

/** A noise loop follows the speed and contact of the chosen marble. */
export class Sound {
  ctx = new AudioContext()
  private master = this.ctx.createGain()
  private shots = this.ctx.createGain()
  private filter = this.ctx.createBiquadFilter()
  private road = this.ctx.createGain()
  constructor() {
    const { ctx, filter } = this
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -12
    this.master.connect(limit).connect(ctx.destination)
    this.shots.connect(this.master)
    this.road.gain.value = 0
    const source = ctx.createBufferSource(),
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0),
      rnd = random(1)
    for (let i = 0; i < data.length; i++) data[i] = rnd() * 2 - 1
    source.buffer = noise
    source.loop = true
    filter.type = 'bandpass'
    filter.Q.value = 0.8
    source.connect(filter).connect(this.road).connect(this.master)
    source.start()
  }
  roll(m?: Ball) {
    const speed = m?.on && m.gap < 0.0005 ? Math.hypot(m.vx, m.vz) : 0
    this.filter.frequency.setTargetAtTime(80 + speed * 105, this.ctx.currentTime, 0.045)
    this.road.gain.setTargetAtTime(Math.min(0.45, speed * 0.16), this.ctx.currentTime, 0.03)
  }
  active(on: boolean) {
    this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.015)
    if (on) void this.ctx.resume().catch(() => {})
  }
  private hit(from: number, length: number, loud: number, type: OscillatorType = 'sine', to = from, wait = 0) {
    const { ctx } = this,
      t = ctx.currentTime + wait,
      o = ctx.createOscillator(),
      g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(from, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(loud, t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(g).connect(this.shots)
    o.start(t)
    o.stop(t + length + 0.02)
  }
  impact(a: Ball, b: Ball | string, speed: number) {
    const v = Math.min(1, speed) * (a.id === 0 ? 0.48 : 0.15)
    if (typeof b !== 'string') {
      this.hit(2310, 0.048, v)
      this.hit(3760, 0.038, v * 0.65, 'sine', 3480)
    } else if (b === 'rubber') this.hit(240, 0.105, v, 'triangle', 71)
    else this.hit(b === 'wall' ? 890 : 420, 0.059, v * 0.53, 'triangle', 180)
  }
  beep(n: number) {
    if (n) {
      this.hit(660, 0.18, 0.26)
      return
    }
    this.hit(1320, 0.35, 0.27)
    for (let i = 0; i < 4; i++) this.hit(345 + i * 60, 0.095, 0.33, 'triangle', 120, i * 0.035)
  }
  finish() {
    for (const [i, n] of [523, 659, 784, 1046].entries()) this.hit(n, 0.36, 0.27, 'sine', n, i * 0.09)
  }
}
