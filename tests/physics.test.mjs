import { test } from 'node:test'
import assert from 'node:assert/strict'
import { G, REAL, Track } from '../src/sim/Track.ts'
import { World } from '../src/sim/Physics.ts'
const say = (name, got, want, tol = 0.01) =>
  test(name, () => assert.ok(Math.abs(got - want) <= Math.abs(want) * tol + 1e-9, got + ' vs ' + want))
const plain = { ...REAL, air: 0, roll: 0, spinDown: 0 }
const run = (pieces, P, v, until) => {
  const w = new World(new Track({ pieces }, P), P),
    m = w.add(1, 0, v)
  while (until(w, m)) w.step()
  return { w, m, v: Math.hypot(m.vx, m.vy, m.vz) }
}
for (const fall of [3, 15, 60]) {
  const { v } = run([{ go: 30, fall }], plain, 0, (w) => w.time < 1),
    t = Math.atan(fall / 100)
  say(`rolls down ${fall}% at 5/7 g sin θ`, v, (5 / 7) * G * Math.sin(t))
}
{
  const P = { ...plain, mu: 0.1 },
    t = Math.atan(0.6),
    { v } = run([{ go: 30, fall: 60 }], P, 0, (w) => w.time < 1)
  say('too steep to grip: slides at g (sin θ - μ cos θ)', v, G * (Math.sin(t) - 0.1 * Math.cos(t)))
}
{
  const P = { ...plain, roll: 0.012 },
    { m } = run([{ go: 30, fall: 0 }], P, 1.5, (w, m) => Math.hypot(m.vx, m.vz) > 1e-4 && w.time < 60)
  say('rolls to a stop on the flat after v² / (2 · 5/7 · c g)', m.s - 1, 1.5 ** 2 / (((2 * 5) / 7) * 0.012 * G))
}
{
  const { v, m, w } = run(
    [
      { go: 2, fall: 0 },
      { go: 6, fall: 20 },
      { go: 8, fall: 1 },
    ],
    plain,
    1,
    (w, m) => m.s < 15,
  )
  const drop = w.track.y[100] - w.track.y[Math.round(m.s * 100)]
  say('height turns into speed: √(v² + 10/7 g h)', v, Math.sqrt(1 + (10 / 7) * G * drop))
}
{
  const P = plain,
    w = new World(new Track({ pieces: [{ go: 9, fall: 0 }] }, P), P),
    a = w.add(2, 0, 1),
    b = w.add(3, 0, 0)
  a.wx = a.wy = a.wz = 0
  w.P = { ...P, mu: 0 }
  while (w.time < 2) w.step()
  const A = Math.hypot(a.vx, a.vz),
    B = Math.hypot(b.vx, b.vz)
  say('head-on: the struck marble leaves at (1 + e) / 2', B, (1 + P.glassE) / 2)
  say('head-on: momentum is kept', A + B, 1)
}
for (const steep of [1, 1.4]) {
  const P = { ...plain, bank: 1.3, steep, level: true },
    w = new World(
      new Track(
        {
          pieces: [
            { go: 1.5, fall: 0 },
            { turn: 300, r: 1, fall: 0 },
          ],
        },
        P,
      ),
      P,
    ),
    m = w.add(0.5, 0, 1.3)
  let sum = 0,
    n = 0
  while (m.s < 6) {
    w.step()
    if (m.s > 2.5) {
      sum += m.d
      n++
    }
  }
  if (steep === 1.4) test('banking turns the spin too', () => assert.ok(Math.abs(sum / n) < 0.001))
}
const times = []
for (const hz of [240, 480, 960]) {
  const P = { ...REAL, hz },
    { v, w } = run(
      [
        { go: 3, fall: 12 },
        { turn: 180, r: 1, fall: 3 },
        { turn: -180, r: 0.8, fall: 3 },
        { go: 6, fall: 2 },
      ],
      P,
      0,
      (w, m) => m.s < 13,
    )
  times.push(w.time)
}
say('step convergence', Math.max(...times), Math.min(...times))
