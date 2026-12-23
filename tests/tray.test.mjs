import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REAL, TRAY, Track } from '../src/sim/Track.ts'
import { TRACKS } from '../src/sim/Tracks.ts'
import { Race } from '../src/sim/Race.ts'

for (const [name, def] of Object.entries(TRACKS)) {
  const t = new Track({ ...def, name }),
    lip = t.height(t.length)
  test(name + ' – the tray catches everyone, and changes no result', () => {
    for (let seed = 0; seed < 6; seed++) {
      const race = new Race(t, 18, 5 + seed * 31)
      let high = -Infinity
      const step = () => {
        race.step()
        for (const m of race.order) if (m.s > t.length) high = Math.max(high, m.y - lip)
      }
      while (!race.ended) step()
      const result = JSON.stringify([race.order.map((m) => [m.id, m.done]), race.hits, race.time])
      let ticks = 0
      while (!race.still) {
        step()
        ticks++
      }
      assert.ok(ticks < 5 * REAL.hz, 'still rolling after ' + ticks / REAL.hz + ' s')
      assert.equal(JSON.stringify([race.order.map((m) => [m.id, m.done]), race.hits, race.time]), result)
      // The tray's walls have no top in the solver, so nobody may go over the kerb that is drawn.
      assert.ok(high < REAL.wall + REAL.r, 'jumped ' + high)
      for (const m of race.order) {
        const u = m.s - t.length
        assert.ok(u > REAL.r - 1e-3 && u < TRAY.long - REAL.r + 1e-3, 'along ' + u)
        assert.ok(Math.abs(m.d) < REAL.wide / 2 - REAL.r + 1e-3, 'across ' + m.d)
        assert.ok(m.y - lip < REAL.r, 'sitting on top at ' + (m.y - lip))
        for (const n of race.order)
          if (n !== m) assert.ok(Math.hypot(m.x - n.x, m.y - n.y, m.z - n.z) > 2 * REAL.r - 1e-3, 'overlap')
      }
    }
  })
}
