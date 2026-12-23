import { parentPort, workerData } from 'node:worker_threads'
import { Track } from '../src/sim/Track.ts'
import { TRACKS } from '../src/sim/Tracks.ts'
import { Race } from '../src/sim/Race.ts'
import assert from 'node:assert/strict'

const name = workerData,
  t = new Track({ ...TRACKS[name], name }),
  wins = [0, 0, 0, 0, 0, 0]
for (const field of [6, 12, 18]) {
  const n = field === 6 ? 300 : 60
  let changes = 0,
    halfWins = 0
  for (let i = 0; i < n; i++) {
    const race = new Race(t, field, 7 + 101 * i)
    let current, half
    while (!race.ended) {
      race.step()
      if (race.ticks % 48 === 0) {
        for (const m of race.marbles)
          assert.ok(Math.abs(m.d) <= 0.201, name + ' escaped at ' + m.s + ' seed ' + i + ' field ' + field)
        if (!race.order.length) {
          const lead = race.marbles.reduce((a, b) => (a.s > b.s ? a : b))
          if (current && lead !== current) changes++
          if (!half && lead.s >= race.finish / 2) half = lead
          current = lead
        }
      }
    }
    assert.equal(race.order.length, field, name + ' field ' + field + ' seed ' + i)
    if (half === race.order[0]) halfWins++
    if (field === 6) wins[race.order[0].slot]++
  }
  console.log(name, field, 'changes', changes / n, 'halfway wins', halfWins / n, field === 6 ? wins : '')
  assert.ok(changes / n >= 4, name + ' needs more lead changes')
  assert.ok(halfWins / n < 0.7, name + ' too predictable at halfway')
}
assert.ok(
  wins.every((w) => w >= 24 && w <= 90),
  name + ' lane wins ' + wins,
)
parentPort.postMessage(wins)
