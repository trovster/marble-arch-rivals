import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  DoubleSide,
} from 'three'
import { random, stations, type Track } from '../sim/Track.ts'
import { point } from './TrackView.ts'

function paint() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 2048
  const ctx = canvas.getContext('2d')!,
    rand = random(9)
  const rect = (col: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  const ink = '#212836',
    cream = '#fff2cf'
  rect('#41495c', 0, 0, 512, 2048)
  for (let i = 0; i < 4; i++) {
    const y = i * 512
    if (i % 2) rect('#444c60', 0, y, 512, 512)
    rect('#677085', 0, y + 4, 512, 2)
    rect('#272f40', 0, y, 512, 4)
    for (const x of [0, 512]) {
      const dir = x === 0 ? 1 : -1
      rect('#282e40', x, y, dir * 15, 512)
      rect('#252c3b', x + dir * 15, y, dir * 10, 512)
      rect(cream, x + dir * 30, y + 6, dir * 6, 504)
      rect('#efb430', x + dir * 39, y + 6, dir * 3, 504)
      for (const cy of [y + 18, y + 494]) {
        ctx.fillStyle = ink
        ctx.beginPath()
        ctx.arc(x + dir * 13, cy, 8, 0, Math.PI * 2)
        ctx.fill()
        rect('#b2b5b6', x + dir * 13 - 4, cy - 4, 8, 8)
        rect('#566373', x + dir * 13 - 2, cy - 1, 4, 3)
      }
    }
    rect('#efdebb', 253, y + 58, 6, 65)
    rect('#efdebb', 253, y + 345, 6, 65)
  }
  rect('#373f52', 363, 633, 90, 126)
  rect('#51596a', 365, 635, 86, 122)
  rect('#333e50', 63, 1624, 69, 63)
  rect('#727482', 45, 270, 36, 76)
  for (let i = 0; i < 7; i++) rect(ink, 48, 274 + i * 10, 30, 6)
  for (const y of [195, 258]) {
    ctx.fillStyle = '#efe4cd'
    ctx.beginPath()
    for (const [x, h] of [
      [202, 30],
      [256, 0],
      [310, 30],
      [310, 47],
      [256, 17],
      [202, 47],
    ])
      ctx.lineTo(x, y + h)
    ctx.closePath()
    ctx.fill()
  }
  for (let i = 0; i < 30000; i++)
    rect(rand() < 0.5 ? '#ffffff12' : '#12152829', rand() * 512, rand() * 2048, 1 + rand() * 3, 2)
  const tex = new CanvasTexture(canvas)
  tex.wrapT = RepeatWrapping
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function tarmac(t: Track) {
  const steps = stations(t),
    pos: number[] = [],
    uv: number[] = [],
    index: number[] = []
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i],
      j = i * 2
    pos.push(...point(t, s, -0.2), ...point(t, s, 0.2))
    uv.push(0, s / 1.6, 1, s / 1.6)
    if (i) index.push(j - 2, j - 1, j + 1, j - 2, j + 1, j)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const deck = new Mesh(geo, new MeshLambertMaterial({ map: paint(), side: DoubleSide }))
  deck.receiveShadow = deck.castShadow = true
  return deck
}

// One atlas for all of the paint stencils and the six starting numbers.
export function stencils(t: Track) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const labels = ['MIND THE BUMPER', 'NO STOPPING', 'LOOK RIGHT', 'FINISH', '1   2   3   4   5   6', 'KEEP ROLLING']
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff4d3'
  labels.forEach((v, i) => {
    ctx.font = 'italic 900 103px Barlow, sans-serif'
    ctx.fillText(v, 512, i * 160 + 111, 985)
  })
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = []
  const add = (s: number, row: number, w = 0.23, len = 0.053) => {
    const j = pos.length / 3
    for (const f of [0, 1])
      for (const d of [-1, 1]) {
        pos.push(...point(t, s + len * f, (d * w) / 2, 0.0012))
        uv.push((d + 1) / 2, 1 - ((row + 1 - f) * 160) / 1024)
      }
    index.push(j, j + 1, j + 3, j, j + 3, j + 2)
  }
  add(0.762, 4, 0.39, 0.059)
  add(1.03, 0)
  add(t.length - 1.16, 3, 0.31, 0.074)
  let prev = 2
  for (const b of t.bumpers) {
    if (b.s - prev > 1.2) add(b.s - 0.51, 0)
    prev = b.s
  }
  for (const [i, r] of t.runs.entries()) if (!r.k && r.fall < 0.1 && r.len > 1.8) add(r.s + 0.68, [1, 2, 5][i % 3])
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, new MeshLambertMaterial({ map: tex, alphaTest: 0.45 }))
  mesh.receiveShadow = true
  return mesh
}
