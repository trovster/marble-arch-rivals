import type { Piece, Course } from './Track.ts'
type Bumper = [number, number, number]
const start = { go: 1, fall: 15 },
  end = { go: 1.6, fall: 2 }
// Every gap is at least two marbles wide, or marbles wedge in it. Posts stand on the track and cheeks bulge from its sides. [metres along, metres right of the middle, radius]
const post = (s: number, d = 0, r = 0.03): Bumper => [s, d, r],
  cheek = (s: number, side: number, r = 0.08): Bumper => [s, side * 0.21, r]
/** Posts and cheeks in turn. */
const muddle = (from: number, count: number, gap = 0.42) =>
  Array.from({ length: count }, (_, i) => [
    post(from + i * gap, [0, -0.05, 0.05, 0.02, -0.02][i % 5]),
    cheek(from + (i + 0.5) * gap, i % 2 ? 1 : -1),
  ]).flat()
/** Puts bumpers on numbered pieces, so that they stay put when a length changes. */
const on = (pieces: Piece[], at: Record<number, (s: number) => Bumper[]>) => {
  let s = 0
  const from = pieces.map((p) => {
    const was = s
    s += p.go ?? ((Math.abs(p.turn) * Math.PI) / 180) * p.r
    return was
  })
  return { pieces, bumpers: Object.entries(at).flatMap(([i, make]) => make(from[+i])) }
}
const ramp = (go: number) => ({ go, fall: 17 }),
  bend = (turn: number, r: number, fall = 2) => ({ turn, r, fall }),
  run = (go: number, fall = 2) => ({ go, fall })
// A slim first post splits the centre lanes before the two offset cheeks.
const draw = (_: number, radius = 0.016, offset = -0.002): Bumper[] => [
  [1.3, offset, radius],
  [1.51, -0.21, 0.083],
  [1.72, -0.029, 0.028],
  [1.93, 0.21, 0.1],
  [2.14, -0.057, 0.038],
  [2.35, 0.21, 0.073],
]
export const TRACKS: Record<string, Course> = {
  'Park Lane': on(
    [
      start,
      run(1.8, 14),
      run(1.5),
      bend(90, 1.4),
      run(1.6),
      bend(90, 1.4),
      run(2),
      ramp(1.8),
      run(2),
      bend(90, 1.6),
      run(3),
      bend(90, 1.6),
      run(3),
      ramp(1.8),
      run(2),
      bend(90, 1.8),
      run(4),
      bend(90, 1.8),
      run(5),
      end,
    ],
    { 1: draw, 7: (s) => muddle(s + 0.3, 3), 13: (s) => muddle(s + 0.3, 3) },
  ),
  'The Serpentine': on(
    [
      start,
      run(1.8, 14),
      ...[1, -1, 1, -1, 1, -1, 1, -1].flatMap((side, i) => [
        bend(180 * side, 0.7),
        i === 2 || i === 5 ? ramp(2.6) : run(2.6),
      ]),
      end,
    ],
    { 1: (s) => draw(s, 0.014), 7: (s) => muddle(s + 0.4, 4), 13: (s) => muddle(s + 0.4, 4) },
  ),
  'Oxford Circus': on(
    [
      start,
      run(1.8, 14),
      bend(180, 0.8),
      run(1.8),
      bend(180, 1.1),
      ramp(1.8),
      bend(180, 1.4),
      run(1.8),
      bend(180, 1.7),
      ramp(1.8),
      bend(180, 2),
      run(1.8),
      bend(180, 2.3),
      ramp(1.8),
      run(1),
      end,
    ],
    { 1: draw, 5: (s) => muddle(s + 0.3, 3), 9: (s) => muddle(s + 0.3, 3), 13: (s) => muddle(s + 0.3, 3) },
  ),
  Piccadilly: on(
    [
      start,
      run(3.6, 14),
      bend(-225, 1),
      ramp(3.6),
      bend(225, 1.1),
      ramp(3.6),
      bend(-225, 1.2),
      ramp(3.6),
      bend(225, 1.3),
      ramp(3),
      run(2),
      end,
    ],
    {
      1: (s) => [...draw(s), ...muddle(s + 1.68, 4)],
      3: (s) => muddle(s + 0.4, 6),
      5: (s) => muddle(s + 0.4, 6),
      7: (s) => muddle(s + 0.46, 6),
      9: (s) => muddle(s + 0.4, 5),
    },
  ),
  'Tyburn Drop': on(
    [
      start,
      run(1.8, 14),
      run(1.5, 30),
      run(2, 1.5),
      bend(180, 1.3),
      run(1),
      ramp(1.4),
      run(1.2, 35),
      run(1.5, 1.5),
      bend(-180, 1.3),
      run(1),
      ramp(1.4),
      run(1.2, 35),
      run(2, 1.5),
      bend(200, 1.5),
      ramp(2),
      run(3),
      end,
    ],
    {
      1: (s) => draw(s, 0.016, 0),
      6: (s) => muddle(s + 0.2, 3),
      11: (s) => muddle(s + 0.2, 3),
      15: (s) => muddle(s + 0.3, 3),
    },
  ),
}
