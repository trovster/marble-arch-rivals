import { DoubleSide, Mesh, MeshLambertMaterial } from 'three'
import { Mesher, ring, type Point } from './Mesher.ts'

const cream = '#fff0cf',
  stone = '#e9d6b3',
  ivory = '#fffbeb',
  sand = '#d3ba99',
  shadow = '#ad9274',
  gold = '#ffb02e'
export const masonry = (batch: Mesher) => {
  const mesh = new Mesh(batch.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide }))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

// Local origin is the centre of the roadway. The central opening clears both rails.
export function arch() {
  const m = new Mesher()
  const ledge = (x: number, y: number, w: number, h: number, d: number, col: string) => m.box(x, y, 0, w, h, d, col)
  function opening(x: number, r: number, spring: number, border: number) {
    const n = r > 0.1 ? 20 : 12
    const p = (i: number, rad: number, z: number): Point => [
      x + rad * Math.cos((i * Math.PI) / n),
      spring + rad * Math.sin((i * Math.PI) / n),
      z,
    ]
    for (let i = 0; i < n; i++) {
      const a = p(i, r, -0.082),
        b = p(i + 1, r, -0.082)
      m.quad(a, b, p(i + 1, r, 0.082), p(i, r, 0.082), i % 2 ? sand : stone)
      for (const side of [-1, 1]) {
        const z = 0.082 * side,
          a = p(i, r, z),
          b = p(i + 1, r, z)
        m.quad(a, b, [b[0], 0.41, z], [a[0], 0.41, z], stone)
        const depth = (0.096 + (i === n / 2 || i === n / 2 - 1 ? 0.006 : 0)) * side
        m.quad(
          p(i, r, depth),
          p(i + 1, r, depth),
          p(i + 1, r + border, depth),
          p(i, r + border, depth),
          i % 2 ? ivory : cream,
        )
        m.quad(a, b, p(i + 1, r, depth), p(i, r, depth), sand)
        m.quad(p(i, r + border, z), p(i + 1, r + border, z), p(i + 1, r + border, depth), p(i, r + border, depth), sand)
      }
    }
    ledge(x, spring + r - 0.016, border * 0.85, border + 0.023, 0.211, cream)
  }
  opening(0, 0.225, 0.137, 0.037)
  for (const side of [-1, 1]) {
    opening(side * 0.401, 0.083, 0.126, 0.021)
    ledge(side * 0.2715, -0.046, 0.093, 0.456, 0.164, stone)
    ledge(side * 0.522, -0.046, 0.076, 0.456, 0.164, stone)
    ledge(side * 0.392, 0.218, 0.292, 0.17, 0.169, cream)
    for (const [x, w] of [
      [0.2715, 0.093],
      [0.522, 0.076],
    ]) {
      for (let i = 0; i < 8; i++) ledge(x * side, i * 0.049, w + 0.001, 0.047, 0.172, cream)
      ledge(x * side, -0.044, w + 0.034, 0.067, 0.234, sand)
      ledge(x * side, 0.018, w + 0.026, 0.016, 0.225, ivory)
      ledge(x * side, 0.124, w + 0.012, 0.012, 0.186, ivory)
      for (const z of [-0.112, 0.112]) {
        const cyl = (y: number, r: number, h: number, colour: string, top = r) => {
          const lo = ring(side * x, y, z, r, 12),
            hi = ring(side * x, y + h, z, top, 12)
          m.band(lo, hi, () => colour)
          m.cap(hi, colour)
        }
        m.box(side * x, 0.028, z, 0.072, 0.032, 0.072, stone)
        cyl(0.06, 0.039, 0.012, ivory)
        cyl(0.072, 0.033, 0.008, sand)
        cyl(0.08, 0.03, 0.274, ivory, 0.024)
        cyl(0.35, 0.027, 0.013, sand, 0.036)
        cyl(0.363, 0.037, 0.011, ivory)
        m.box(side * x, 0.374, z, 0.077, 0.017, 0.077, cream)
        m.box(side * x, 0.392, z, 0.081, 0.045, 0.08, stone)
      }
    }
    // Recessed relief panels and bronze wreaths.
    ledge(0.401 * side, 0.276, 0.143, 0.091, 0.176, sand)
    ledge(0.401 * side, 0.283, 0.13, 0.077, 0.181, cream)
    for (const z of [-0.097, 0.097]) {
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        m.box(
          0.401 * side + 0.028 * Math.cos(a),
          0.314 + 0.026 * Math.sin(a),
          z,
          0.014,
          0.014,
          0.016,
          j % 2 ? gold : '#d88021',
          a,
        )
      }
    }
  }
  ledge(0, 0.387, 1.142, 0.016, 0.257, sand)
  ledge(0, 0.403, 1.157, 0.014, 0.283, ivory)
  ledge(0, 0.417, 1.126, 0.029, 0.24, stone)
  for (let i = -21; i <= 21; i++) ledge(i * 0.026, 0.44, 0.015, 0.015, 0.268, cream)
  ledge(0, 0.453, 1.17, 0.016, 0.297, ivory)
  ledge(0, 0.469, 1.138, 0.012, 0.255, shadow)
  ledge(0, 0.481, 1.102, 0.056, 0.218, stone)
  for (let i = -5; i <= 5; i++) {
    ledge(i * 0.1, 0.483, 0.097, 0.052, 0.224, cream)
    ledge(i * 0.1, 0.491, 0.08, 0.036, 0.227, stone)
  }
  ledge(0, 0.537, 1.14, 0.012, 0.26, ivory)
  ledge(0, 0.549, 1.115, 0.012, 0.245, cream)
  const mesh = masonry(m)
  mesh.position.set(0, -0.094, -0.62)
  return mesh
}

export function startGate() {
  const m = new Mesher()
  m.box(0, 0, 0, 0.398, 0.034, 0.007, '#192438')
  for (let i = 0; i < 12; i++) {
    const x = i * 0.033 - 0.1815
    m.box(x, 0.005, 0, 0.0325, 0.024, 0.008, i % 2 ? '#ffbd18' : '#ec3323')
  }
  m.box(0, 0.034, 0, 0.399, 0.004, 0.01, cream)
  const mesh = masonry(m)
  mesh.position.set(0, -0.111, -0.73)
  return mesh
}
