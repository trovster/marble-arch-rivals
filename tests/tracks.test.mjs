import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Track, REAL, stations } from '../src/sim/Track.ts'
import { TRACKS } from '../src/sim/Tracks.ts'
import { World } from '../src/sim/Physics.ts'
import { Race } from '../src/sim/Race.ts'

for (const [name, def] of Object.entries(TRACKS)) {
  const t = new Track({ ...def, name })
  test(name + ' – decks, gaps and downhill edges', () => {
    for (const a of t.bumpers) {
      assert.equal(t.line(a.s).k, 0)
      const wideEnough = (gap) => assert.ok(gap < 0.05 || gap > 0.1, 'gap ' + gap + ' at ' + a.s)
      wideEnough(0.2 - Math.abs(a.d) - a.r)
      for (const b of t.bumpers)
        if (b !== a && Math.abs(b.s - a.s) < 0.6) wideEnough(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r)
    }
    const points = []
    for (let i = 1; i < t.length * 100; i++) {
      const s = i / 100
      for (const d of [-0.2, 0.2]) assert.ok(t.height(s, d) < t.height(s - 0.01, d), s + ' uphill')
      if (i % 5 === 0) points.push({ ...t.line(s), s, y: t.height(s) })
    }
    for (const a of points)
      for (const b of points)
        if (b.s - a.s > 1.2 && (b.x - a.x) ** 2 + (b.z - a.z) ** 2 < 0.46 ** 2) assert.ok(a.y - b.y > 0.3)
  })
  test(name + ' – the rendered triangles agree with the surface to 1 mm', () => {
    const samples = stations(t)
    const at = (s, d) => {
      const p = t.line(s)
      return [p.x + p.nx * d, t.height(s, d), p.z + p.nz * d]
    }
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1],
        b = samples[i]
      for (const [da, db] of [
        [-0.2, -0.2],
        [0.2, 0.2],
        [-0.2, 0.2],
      ]) {
        const left = at(a, da),
          right = at(b, db),
          mid = at((a + b) / 2, (da + db) / 2)
        const [x, y, z] = left.map((v, j) => (v + right[j]) / 2)
        const contact = { x, y, z, s: (a + b) / 2 }
        t.under(contact)
        // At a diagonal, the mid-point lies slightly earlier or later round a bend.
        const err = da === db ? Math.hypot(x - mid[0], y - mid[1], z - mid[2]) : Math.abs(y - contact.h)
        assert.ok(err < 0.001, a + ' error ' + err)
      }
    }
  })
  test(name + ' – launch at rest throughout the track', () => {
    for (let s = 0.4; s < t.length - 1; s += 0.2)
      for (const d of [-0.174, -0.09, 0.005, 0.09, 0.174]) {
        const c = t.line(s),
          x = c.x + c.nx * d,
          z = c.z + c.nz * d
        if (t.bumpers.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + REAL.r + 0.002)) continue
        const w = new World(t),
          m = w.add(s, d),
          end = Math.min(s + 3, t.length - 1)
        while (w.time < 25 && m.s < end) w.step()
        assert.ok(m.s >= end, 'stalled at ' + m.s + ' from ' + s + '/' + d)
      }
  })
  test(name + ' – energy and exact replay', () => {
    const a = new Race(t, 18, 7),
      b = new Race(t, 18, 7)
    let e = a.energy(),
      up = 0,
      down = 0
    while (!a.ended) {
      const n = a.order.length
      a.step()
      b.step()
      const after = a.energy()
      if (a.order.length === n) {
        up += Math.max(0, after - e)
        down += Math.max(0, e - after)
      }
      e = after
    }
    assert.deepEqual(a.order, b.order)
    assert.ok(up / down < 0.001, 'relative gain ' + up / down)
    if (name === 'Park Lane')
      assert.deepEqual(
        a.order.slice(0, 3).map((m) => m.done),
        [29.747382158562246, 30.863851862517937, 31.017763030348867],
      )
  })
}
