import * as T from 'three'
import { Ink, group, vec, rng, tau, sin, cos, smooth, max, abs } from './shape.js'
import { tile } from './world.js'
import { motion } from './angel.js'

function lookout(scene, mats, map) {
  const g = new Ink(),
    rail = 0x3f5262,
    red = 0xda4821,
    white = 0xe7e3d2
  const deckY = (z) => map.ground(112, z)
  for (let z = -293; z < -193; z++) {
    const a = deckY(z),
      b = deckY(z + 1)
    g.quad([31, b, z + 1], [57, b, z + 1], [57, a, z], [31, a, z], 0x868d8c)
    for (const x of [38, 50]) {
      g.quad(
        [x - 0.12, b + 0.03, z + 1],
        [x + 0.12, b + 0.03, z + 1],
        [x + 0.12, a + 0.03, z],
        [x - 0.12, a + 0.03, z],
        white,
      )
    }
    for (const x of [31, 57]) {
      g.box(x, (a - 6) * 0.5, z + 0.5, 0.36, a + 6, 1.15, 0x69727c)
      if (z % 3 === 0) {
        let next = max(-293, z - 3)
        g.pipe([x, a, z], [x, a + 1.16, z], 0.086, 0.079, rail)
        for (const h of [0.42, 1.05]) g.pipe([x, a + h, z], [x, deckY(next) + h, next], 0.067, 0.069, rail)
      }
    }
  }
  const Y = deckY(-293)
  g.box(44, (Y - 12) / 2, -293, 26, Y + 12, 0.41, 0x738999)
  for (let i = 0; i <= 13; i++) {
    let x = 31 + 2 * i
    if (x < 51) continue
    g.pipe([x, Y, -292.9], [x, Y + 1.28, -292.9], 0.085, 0.082, rail)
    g.box(x, Y + 1.29, -292.9, 0.18, 0.08, 0.19, white)
  }
  for (let h of [0.39, 0.79, 1.18]) {
    g.pipe([51, Y + h, -292.9], [57, Y + h, -292.9], 0.053, 0.063, rail)
  }
  for (const X of [31.25, 56.75]) {
    for (let j = 0; j < 4; j++) {
      const z = -290 + j * 4
      g.box(X, Y + 0.47, z, 0.54, 0.89, 0.54, j % 2 ? white : red)
      g.box(X, Y + 1, z, 0.65, 0.24, 0.64, rail)
    }
  }
  for (let x of [51, 54]) {
    const H = x === 34 ? 6.41 : 9.9
    g.pipe([x, Y, -291], [x, Y + H, -291], 0.118, 0.082, rail, 10)
    g.pipe([x, Y + H, -291], [x - 0.83, Y + H + 0.61, -291], 0.078, 0.083, rail)
    g.box(x - 1.29, Y + H + 0.61, -291, 1.03, 0.21, 0.39, white)
    g.box(x, Y + 1.32, -291, 0.72, 2.55, 0.55, rail)
    for (let j = 0; j < 5; j++) g.box(x, Y + 0.44 + j * 0.39, -290.71, 0.72, 0.154, 0.065, 0xf4aa29)
    map.add(x + 69, -291, 0.82, 0.56, 3, 'post')
  }
  g.mount(scene, mats.town).position.x = 69
}
function ruins(scene, mats) {
  const g = new Ink(),
    r = rng(2184)
  for (let i = 0; i < 71; i++) {
    const s = i % 2 ? 1 : -1
    const x = s * (55 + r() * 301)
    const z = -306 - r() * 533
    const w = 13 + r() * 23,
      d = 17 + r() * 26,
      h = 4 + r() ** 1.6 * 37
    if ((abs(x) < 86 && z > -536) || (s === 1 && z > -485 && x < 177)) continue
    const tint = [0xaeb6b6, 0xb2c4bf, 0xc0ccc9, 0x91aab7][i % 4]
    g.box(x, h - 22, z, w, 44, d, tint, 0xb5bcbc, tile(i % 8))
    g.box(x, h + 0.3, z, w + 0.68, 0.61, d + 0.68, 0xbec3c5)
    g.box(x + w * 0.19, h + 1.66, z - d * 0.19, w * 0.4, 3.08, d * 0.41, 0x9aabb2)
    if (r() > 0.35) {
      g.pipe([x, h, z], [x, h + 8.63, z], 0.11, 0.11, 0x536b76)
      for (let j = 0; j < 3; j++) g.box(x, h + 7 + j * 0.59, z, 3, 0.11, 0.13, 0x636e72)
    }
  }
  for (const [x, z, w, h, d] of [
    [-96, -376, 27, 23, 28],
    [169, -392, 25, 8, 21],
    [129, -512, 32, 28, 27],
    [-67, -508, 22, 12, 25],
    [-132, -501, 27, 38, 34],
    [63, -549, 27, 16, 23],
    [5, -633, 24, 11, 29],
  ]) {
    g.box(x, h - 29, z, w, 58, d, 0xd3d8d5, 0xbdc4c6, tile(4))
    g.box(x, h + 0.2, z, w + 0.37, 0.52, d + 0.37, 0xc7cfc8)
    g.box(x + w * 0.27, h + 1.61, z + 3, 7, 3.12, 7, 0xa5adae)
    for (let i = 0; i <= 7; i++) {
      g.box(x - w * 0.5 + (w * i) / 7, h + 0.82, z + d * 0.499, 0.128, 1.66, 0.15, 0x465561)
    }
    g.box(x, h + 1.64, z + d * 0.499, w, 0.137, 0.15, 0x465561)
  }
  // Broken aerial wires and the tops of the old waterfront buildings remain above water.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = sign * (44 + 4 * i),
        z = -308 - i * 27
      const y = 5.4 + sin(i * 4.59) * 3.8
      const lean = 3 * sin(i * 0.77)
      if (i < 2 && sign === 1) continue
      g.pipe([x, -7, z], [x + lean, y, z], 0.31, 0.21, 0x465566, 8)
      g.box(x + lean, y - 0.3, z, 5.6, 0.18, 0.26, 0x3f4e65)
      for (const s of [-2, 0, 2]) {
        g.pipe([x + lean + s, y - 0.39, z], [x + lean + s, y + 0.35, z], 0.13, 0.11, 0x878984)
        if (i % 3 === 0) {
          const pts = []
          for (let u = 0; u <= 1; u += 0.1)
            pts.push([x + lean + s + u * 4 * sign, y + 0.24 - u * 11.33 + u * u * 1.1, z - 14 * u])
          g.path(pts, 0.055, 0x273443, 4)
        }
      }
    }
  }
  for (let i = 0; i < 33; i++) {
    const x = (i % 2 ? 1 : -1) * (58 + r() * 94),
      z = -211 - r() * 156
    if (x > 0 && x < 154) continue
    const y = 3 + r() * 10
    g.pipe([x, -8, z], [x + 0.58, y, z], 0.59, 0.17, 0x3c4143)
    for (let j = 0; j < 5; j++) {
      const s = j % 2 ? 1 : -1,
        h = y - j * 0.94
      g.path(
        [
          [x + 0.42, h - 2.9, z],
          [x + 0.42 + 1.44 * s, h - 1, z + 0.8],
          [x + 2.34 * s, h + r() * 3, z + 1.7],
        ],
        0.084,
        0x404348,
      )
    }
  }
  g.box(0, -59, -640, 1580, 2, 975, 0x165476)
  g.mount(scene, mats.town)
}
function valley(scene, mats, map) {
  const g = new Ink(),
    r = rng(927)
  for (const s of [-1, 1]) {
    const grd = new Ink()
    for (let i = 0; i <= 54; i++) {
      const z = -288 + i * 4.47,
        q = smooth(-279, -173, z) * (1 - smooth(-142, -65, z))
      for (let j = 0; j < 34; j++) {
        const x = 49 + j * 10
        const h =
          -3.3 +
          q * Math.min(1, j / 10) * (57 + 14 * sin(j * 0.48 + s) + 18 * sin(i * 0.51 + s) + 9 * r()) +
          9 * r() * q
        const a = grd.vertex(s * x, h, z, 0x498558)
        if (i && j) {
          if (s > 0) grd.idx.push(a - 35, a - 1, a, a, a - 34, a - 35)
          else grd.idx.push(a - 35, a, a - 1, a, a - 35, a - 34)
        }
        if (h > 3 && j < 24 && r() > 0.18) {
          const y = 4 + 8 * r()
          g.loft(
            [
              [h - 5, 5, 5, s * x, z],
              [h + y, 0.09, 0.08, s * x, z],
            ],
            0x38674b,
            6,
          )
        }
      }
    }
    grd.mount(scene, mats.hill)
  }
  g.mount(scene, mats.tree)
}

function helicopter(scene, mats) {
  const base = group(scene)
  const g = new Ink(),
    dark = 0x263644,
    steel = 0x414c50
  g.loft(
    [
      [-5.35, 0.68, 0.61, 0.16],
      [-3.4, 1.66, 1.49, 0.19],
      [-1.6, 1.89, 1.84, 0],
      [2, 1.69, 1.77, 0],
      [3.71, 1.52, 1.52, 0.07],
      [5, 1.08, 1.09, -0.07],
      [5.41, 0.52, 0.61, -0.26],
    ],
    0x66705f,
    12,
    'z',
    true,
  )
  g.box(0, 0.26, 4.26, 2.4, 1.41, 1.47, 0x20364b)
  g.box(0, 0.23, 5.01, 0.116, 1.56, 0.36, steel)
  g.pipe([0, 0, -3], [0, 1.6, -12.1], 1.13, 0.31, 0x5b665b, 8)
  g.box(0, 2.48, -11.99, 0.36, 3.51, 1.6, steel)
  g.box(0, 3.81, -12, 0.4, 0.57, 1.65, 0xd87833)
  g.box(0, 1.9, -9.85, 4.68, 0.17, 1.18, steel)
  for (let s of [-1, 1]) {
    g.box(s * 0.79, 1.62, -0.73, 1.35, 1.01, 3.81, steel)
    g.box(s * 1.56, 0.28, 0.3, 0.52, 1.36, 4.61, dark)
    for (let k = 0; k < 4; k++) g.box(1.85 * s, 0.27, -1.8 + k * 1.41, 0.108, 1.42, 0.19, 0x657364)
    for (let k of [-1, 1]) g.pipe([s * 0.64, -1.11, 2.21 * k], [s * 1.37, -2.29, 2.21 * k], 0.11, 0.11, steel)
    g.pipe([s * 1.37, -2.29, -3.25], [s * 1.37, -2.29, 3.73], 0.133, 0.123, dark)
    g.pipe([s * 1.37, -2.29, 3.73], [s * 1.37, -1.95, 4.07], 0.13, 0.14, dark)
    g.ball(s * 1.64, 0.27, 2.03, 0.163, 0.163, 0.163, s > 0 ? 0x22e78d : 0xff5026, 7)
  }
  g.pipe([0, 1.34, 0], [0, 3.01, 0], 0.23, 0.21, dark)
  g.mount(base, mats.craft)
  const rotor = group(base, 0, 2.98, 0),
    tail = group(base, 0.32, 2, -11.99)
  new Ink().box(0, 0, 0, 18.45, 0.08, 0.46, dark).box(0, 0, 0, 0.46, 0.08, 18.45, dark).mount(rotor, mats.craft)
  new Ink().box(0, 0, 0, 0.08, 3.36, 0.22, steel).box(0, 0, 0, 0.08, 0.22, 3.36, dark).mount(tail, mats.craft)
  return (t) => {
    base.visible = t < -14 || (t > 52 && t < 63.3)
    if (!base.visible) return
    if (t < 0) {
      const n = t + 42
      base.position.set(93 - n * 8.15, 50 + 3 * sin(t * 1.4), -431 + n * 4.01)
      base.rotation.set(0.03, -1.23 + 0.19 * sin(t * 0.36), 0.174 * sin(t * 0.93))
    } else {
      base.position.set(47 + (t - 56) * 12, 153 + sin(t) * 6, 364 + cos(t) * 14)
      base.rotation.set(0.13, 1.22 + 0.38 * sin(t), -0.177)
    }
    rotor.rotation.y = t * 22
    tail.rotation.x = t * 34.3
  }
}

// Foam is evaluated from time instead of accumulated so reverse scrubbing
// restores exactly the same ring, plume, spray and wet shoreline.
function waterImpact(stage) {
  const { scene, mats, uni } = stage
  const foam = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xc9f3fa }),
    380,
  )
  foam.frustumCulled = false
  scene.add(foam)
  const d = new T.Object3D(),
    rnd = rng(718)
  const flecks = Array.from({ length: 380 }, (_, i) => ({
    a: tau * rnd(),
    lag: rnd() * 1.4,
    v: rnd(),
    s: 0.3 + rnd() * 1.1,
    i,
  }))
  const water = scene.children.find((o) => o.material === mats.water)
  water.renderOrder = -1
  mats.water.transparent = true
  mats.water.depthWrite = true
  const wake = { value: vec() }
  uni.wake = wake
  return (t) => {
    const { z } = motion(t)
    wake.value.set(0, z, t)
    let count = 0
    for (const { a, lag, v, s, i } of flecks) {
      if (t > -19) break
      const rise = i < 230
      const f = rise ? (t + 34.74 - lag) / 4.04 : ((t + 80 + lag * 3.41) % 1.86) / 1.86
      if (f < 0 || f > 1) continue
      const r = rise ? 26 + f * 30 * v : 17 + v * 8 + f * 9
      const x = sin(a) * r
      const y = rise ? f * (1 - f) * 4 * (13 + v * 49) : Math.sin(f * Math.PI) * (v * 4.85 + 1.9)
      const zz = rise ? -429 + cos(a) * r : z + cos(a) * r * 1.14 + 36 * (1 - smooth(-35, -27, t)) - f * 12
      const rad = s * (1 - f) * smooth(-19, -21, t)
      d.position.set(x, y - 0.79, zz)
      d.rotation.set(cos(a) * 0.43, 0, -sin(a) * 0.49)
      d.scale.set(rad * (rise ? 1.54 : 1.2), rad * (rise ? 5.8 : 1.34), rad * 1.7)
      d.updateMatrix()
      foam.setMatrixAt(count++, d.matrix)
    }
    foam.count = count
    foam.instanceMatrix.needsUpdate = true
  }
}
export function createCoast(stage, map) {
  const { scene, mats } = stage
  lookout(scene, mats, map)
  ruins(scene, mats)
  valley(scene, mats, map)
  const heli = helicopter(scene, mats),
    foam = waterImpact(stage)
  return (t) => {
    heli(t)
    foam(t)
  }
}
