import * as T from 'three'
import { Ink, group, rng, PI, sin, abs, clamp, max, min } from './shape.js'
import { tile } from './world.js'
const steel = 0x717987,
  edge = 0x30394b,
  white = 0xf3efda,
  grey = 0xb8bec2
const signCopy = [
  ['箱 根 駅', 'HAKONE STA.', '#126690'],
  ['南 総 合 病 院', 'GENERAL HOSPITAL', '#086459'],
  ['新 世 紀 銀 行', 'CITY BANK', '#a92c21'],
  ['箱根電鉄', 'HAKONE RAILWAY', '#15427d'],
  ['本 屋', 'BOOKS', '#81343e'],
  ['北 口', 'NORTH EXIT', '#1a716f'],
  ['大 洋 百 貨 店', 'DEPARTMENT STORE', '#21364c'],
  ['第三新東京市', 'TOKYO-3   ↑', '#245292'],
  ['立 入 禁 止', 'KEEP OUT', '#c04a1a'],
  ['避 難 所', 'SHELTER   →', '#006755'],
  ['緊 急 警 報', 'EVACUATE', '#a12320'],
]

function lettering() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 2048
  const ctx = canvas.getContext('2d')
  signCopy.forEach(([name, en, col], i) => {
    const y = 168 * i + 2
    ctx.fillStyle = col
    ctx.fillRect(0, y, 1024, 160)
    ctx.fillStyle = '#f6f0dc'
    ctx.strokeStyle = '#e5e9dc'
    ctx.lineWidth = 4
    ctx.strokeRect(9, y + 8, 1006, 143)
    ctx.textAlign = 'center'
    ctx.font = '800 87px "Hiragino Sans GB","Microsoft YaHei",sans-serif'
    ctx.fillText(name, 512, y + 94, 930)
    ctx.font = '600 33px sans-serif'
    ctx.fillText(en, 512, y + 137)
  })
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 8
  const material = new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide })
  return function sign(parent, i, x, y, z, width, height, rotation = 0) {
    const box = new T.PlaneGeometry(width, height)
    const uv = box.getAttribute('uv')
    for (let j = 0; j < uv.count; j++) uv.setY(j, 1 - (i * 168 + 2 + 160 * (1 - uv.getY(j))) / 2048)
    const obj = new T.Mesh(box, material)
    obj.rotation.y = rotation
    obj.position.set(x, y, z)
    parent.add(obj)
  }
}

export function shop(scene, mats, map, sign, plan, seed) {
  const { x, z, w, d, h, theme, style } = plan
  const rnd = rng(6540 + seed)
  const root = group(scene, x, 0, z),
    g = new Ink(),
    front = -Math.sign(x)
  const color = [0xc3cbd4, 0xeae1d2, 0xcaa993, 0xd0d4db, 0xeae6dc, 0x9ba8ae][seed % 6]
  const at = [0x26909b, 0xcf5335, 0x617999, 0x3f4857, 0xa13e2c, 0x306b6c][seed % 6]
  const sections = Math.max(1, Math.round((h - 4) / 22))
  for (let i = 0; i < sections; i++) {
    const f = (h - 4) / sections
    g.box(0, 4 + f * (i + 0.5), 0, w, f, d, color, grey, tile(style, clamp(f / 22, 0.29, 1)))
  }
  g.box(0, 2.1, 0, w - 0.5, 4, d - 0.5, 0x384e63)
  g.box(0, 4.3, 0, w + 0.38, 0.62, d + 0.3, 0xe1dfd6)
  g.box(0, h, 0, w + 0.5, 0.51, d + 0.53, white, grey)
  g.box(w * 0.17, h + 1.62, -2, w * 0.36, 2.9, d * 0.39, grey, white)
  g.box(w * 0.17, h + 3.03, -2, w * 0.37, 0.35, d * 0.4, steel)
  for (let a of [-1, 1]) {
    g.box(w * 0.5 * a, h + 0.65, 0, 0.19, 1, d, grey)
    g.box(0, h + 0.65, d * 0.5 * a, w, 1, 0.19, grey)
    g.box((w * 0.5 - 0.26) * a, h / 2, d / 2 - 0.07, 0.49, h, 0.38, white)
    g.box((w * 0.5 - 0.26) * a, h / 2, -d / 2 + 0.07, 0.49, h, 0.38, white)
  }
  for (let i = 0; i < 4; i++) {
    const X = w * -0.25,
      Z = (i - 1.5) * 1.91
    g.box(X, h + 1, Z, 2.55, 1.47, 1.66, grey)
    g.box(X, h + 1.81, Z, 1.34, 0.19, 1.32, edge)
  }
  if (seed % 2 === 0) {
    g.pipe([0, h, 0], [0, h + 8.5, 0], 0.12, 0.083, edge)
    for (let i = 0; i < 5; i++) g.box(0, h + 5 + i * 0.72, 0, 3 - i * 0.29, 0.091, 0.14, edge)
  }
  if (seed % 4 === 1) {
    g.pipe([w * 0.18, h + 2, 0], [w * 0.18, h + 6.75, 0], 2, 2, 0xd7d6c6, 14)
    g.pipe([w * 0.18, h + 6.7, 0], [w * 0.18, h + 7.6, 0], 2.25, 0.16, 0x73818d, 14)
  }
  for (let i = 0; i < 10; i++) {
    const dz = ((i - 4.5) * (d - 0.3)) / 10
    const cx = front * (w / 2 - 0.11)
    g.box(cx, 1.94, dz, 0.21, 3.8, 0.13, grey)
    g.box(cx, 1, dz, 0.13, 0.24, d / 10, at)
    if (i % 4 === 0) g.box(cx, 1.9, dz, 0.55, 3.81, 0.35, color)
    for (let side of [-1, 1]) {
      const px = ((i - 4.5) * (w - 0.3)) / 10,
        pz = side * (d / 2 - 0.14)
      g.box(px, 1.94, pz, 0.15, 3.8, 0.21, grey)
      g.box(px, 1, pz, w / 10, 0.22, 0.16, at)
    }
  }
  g.box(front * w * 0.5, 3.54, 0, 2.63, 0.41, d + 0.42, at, white)
  g.box(front * w * 0.5, 3.19, 0, 2.68, 0.35, d + 0.43, at)
  g.box(0, 3.5, d * 0.5, w, 0.77, 1.15, at, white)
  for (let i = 0; i < 5; i++) {
    const Y = 5.6 + i * 2.32
    if (Y < h - 1) g.box(front * (w / 2 + 0.08), Y, d * 0.32, 1.14, 1.04, 1.37, grey)
  }
  if (seed % 3 !== 1)
    for (let side of [-1, 1]) {
      g.box(front * (w * 0.5 + 0.31), h * 0.5 + 2, side * d * 0.44, 0.31, h - 4, 0.31, steel)
      g.box(front * (w * 0.5 + 0.31), h * 0.5 + 2, side * d * 0.44 + 0.51, 0.16, h - 4, 0.17, steel)
    }
  const bx = front * (w * 0.5 + 1.38)
  g.box(bx, 7.85, d * 0.33, 2.41, 6.79, 0.57, 0xffffff, grey, [
    ((theme % 8) * 256 + 5) / 2048,
    0.877,
    ((theme % 8) * 256 + 240) / 2048,
    0.998,
  ])
  g.box(bx, 11.42, d * 0.33, 2.55, 0.17, 0.76, edge)
  if (seed % 2 === 0 || h > 21) {
    g.box(-front * w * 0.1, h + 2.57, d * 0.39, 13, 3.96, 0.5, steel)
    sign(root, theme, -front * w * 0.1, h + 2.57, d * 0.39 + 0.26, 12.95, 3.86)
  }
  sign(root, theme, front * (w * 0.5 + 0.11), 4.87, 0, min(d * 0.79, 12.7), 2.19, (front * PI) / 2)
  g.mount(root, mats.town)
  const collision = map.add(x, z, w, d, h)
  return { root, collision }
}

function signal(g, x, z, s, mats, parent, sign, traffic) {
  g.pipe([x, 0, z], [x, 8.7, z], 0.18, 0.108, steel, 9)
  g.box(x, 0.71, z, 0.45, 1.42, 0.43, edge)
  g.pipe([x, 7, z], [x + s * 5.24, 7, z], 0.092, 0.092, steel)
  g.pipe([x, 8.6, z], [x + s * 5.02, 7, z], 0.06, 0.055, steel)
  const X = x + s * 4.3
  g.box(X, 6.53, z, 2.13, 0.88, 0.56, 0x343d4b)
  for (let i = 0; i < 3; i++) {
    let cx = X + (i - 1) * 0.67
    g.pipe([cx, 6.53, z + 0.24], [cx, 6.53, z + 0.411], 0.297, 0.289, 0x0d1923, 10)
    g.box(cx, 6.88, z + 0.3, 0.63, 0.075, 0.89, edge)
    g.pipe([cx, 6.53, z + 0.411], [cx, 6.53, z + 0.429], 0.228, 0.228, [0x17352e, 0x402b16, 0x371822][i], 12)
  }
  const lamp = new Ink().ball(X + 0.67, 6.53, z + 0.427, 0.22, 0.22, 0.09, 0xff3923, 12).mount(parent, mats.lit)
  traffic.push(lamp)
  g.box(x + s * 0.58, 3.9, z, 0.65, 1.3, 0.42, 0x292d33)
  g.pipe([x + s * 0.58, 4.21, z + 0.21], [x + s * 0.58, 4.21, z + 0.28], 0.21, 0.21, 0xd6281f, 12)
  if (s === -1) {
    const board = x + s * 2.37
    g.box(board, 8.76, z, 5.22, 1.56, 0.27, steel)
    sign(parent, 7, board, 8.76, z + 0.147, 5.18, 1.54)
  }
}

function vending(g, x, z, s) {
  g.box(x, 1.16, z, 1.28, 2.23, 0.83, 0xc42c2d)
  g.box(x, 1.47, z + s * 0.43, 1.06, 0.94, 0.093, 0xe9f0e2)
  g.box(x, 0.49, z + s * 0.43, 0.88, 0.24, 0.085, 0x272d36)
  for (let i = -3; i <= 3; i++)
    for (let j = 0; j < 3; j++)
      g.box(
        x + i * 0.134,
        1.15 + j * 0.31,
        z + s * 0.5,
        0.088,
        0.22,
        0.067,
        [0xd2331d, 0x96d2d3, 0xf09236, 0x386293][(i + j + 4) % 4],
      )
}

function sedan(parent, mats, map, x, z, rot, c) {
  const car = group(parent, x, 0, z)
  car.rotation.y = rot
  const g = new Ink()
  const pane = 0x253b57
  g.loft(
    [
      [0.245, 0.88, 2.19],
      [0.43, 1, 2.39],
      [0.85, 1.02, 2.38],
      [1, 0.98, 2.11],
    ],
    c,
    8,
    'y',
    true,
    PI / 8,
  )
  g.box(0, 0.66, 0, 1.92, 0.64, 4.29, c)
  g.loft(
    [
      [0.89, 1.01, 1.88, 0, -0.34],
      [1.46, 0.816, 1.16, 0, -0.47],
    ],
    pane,
    8,
    'y',
    true,
    PI / 8,
  )
  g.box(0, 1.43, -0.5, 1.51, 0.113, 1.94, c)
  for (let side of [-1, 1]) {
    g.pipe([0.74 * side, 1.46, 0.38], [0.86 * side, 0.92, 1.24], 0.061, 0.07, c)
    g.pipe([0.74 * side, 1.46, -1.42], [0.9 * side, 0.93, -2.03], 0.12, 0.135, c)
    g.pipe([0.75 * side, 1.46, -0.42], [0.91 * side, 0.8, -0.33], 0.054, 0.05, edge)
    g.box(side * 1.01, 1.09, 0.78, 0.275, 0.15, 0.23, c)
    g.box(side * 0.99, 0.81, -0.23, 0.049, 0.05, 0.27, edge)
    for (let a of [-1, 1]) {
      let Z = a * 1.46
      g.pipe([side * 0.73, 0.446, Z], [side * 1.028, 0.446, Z], 0.395, 0.395, 0x111723, 16)
      g.pipe([side, 0.446, Z], [side * 1.042, 0.446, Z], 0.263, 0.263, grey, 12)
      g.pipe([side * 1.04, 0.446, Z], [side * 1.07, 0.446, Z], 0.137, 0.137, edge, 8)
      g.box(side * 0.67, 0.73, a * 2.179, 0.51, 0.2, 0.15, a === 1 ? 0xffefb8 : 0xd62621)
      g.box(side * 0.92, 0.73, a * 2.13, 0.108, 0.18, 0.116, 0xff721b)
    }
    g.box(0, 0.48, side * 2.18, 0.71, 0.235, 0.137, white)
    g.box(0, 0.72, side * 2.14, 0.8, 0.14, 0.14, edge)
    for (let i = 0; i < 4; i++) g.box((i - 1.5) * 0.12, 0.48, side * 2.25, 0.072, 0.096, 0.013, 0x405657)
  }
  if (c === 0x1a459b) {
    g.box(0, 1.18, -1.92, 1.93, 0.092, 0.32, c)
    for (const a of [-1, 1]) g.box(0.6 * a, 1.05, -1.92, 0.12, 0.32, 0.13, c)
  }
  g.mount(car, mats.town)
  map.add(x, z, 2 + abs(sin(rot)) * 3.2, 4.68, 1.5, 'car')
}

export function streets({ scene, mats }, map) {
  const sign = lettering(),
    signals = []
  const g = new Ink()
  for (const base of [0, 1101]) {
    for (const z of [48, 100, 154, 220]) {
      const p = z + base
      for (let i = -7; i <= 7; i++) g.box(i * 1.58, 0.171, p, 1.04, 0.027, 4.78, 0xf0ead8)
      g.box(0, 0.17, p + 3.9, 23, 0.046, 0.46, 0xefecde)
      for (let s of [-1, 1]) {
        signal(g, 13 * s, p - 6, -s, mats, scene, sign, signals)
        map.add(s * 13, p - 6, 0.38, 0.38, 7, 'post')
        vending(g, 17 * s, p - 4.1, 1)
        map.add(17 * s, p - 4.1, 1.31, 0.91, 2, 'post')
        for (let i = 0; i < 16; i++) {
          const Z = p - 10 - i * 2.21
          g.box(12.63 * s, 0.51, Z, 0.081, 0.91, 0.091, grey)
          g.box(12.63 * s, 0.79, Z, 0.15, 0.12, 2.22, white)
          g.box(12.63 * s, 0.51, Z, 0.111, 0.073, 2.22, steel)
          if (i % 5 === 0) g.box(12.63 * s, 0.98, Z, 0.17, 0.23, 0.13, 0xf97e33)
        }
        map.add(12.63 * s, p - 26.5, 0.12, 35, 0.9, 'rail')
        g.box(s * 12.4, 0.12, p - 26.5, 0.44, 0.19, 35, grey)
        for (let i = 0; i < 18; i++) {
          const Z = p - 9 - i * 2
          g.box(15.6 * s, 0.115, Z, 5.32, 0.033, 1.96, i % 2 ? 0xa2a4a0 : 0xacada7)
        }
      }
    }
    for (let i = 0; i < 17; i++) {
      const z = 4 + i * 13.9 + base
      g.pipe([-5, 0.137, z], [-5, 0.163, z], 0.43, 0.43, edge, 16)
      g.pipe([-5, 0.164, z], [-5, 0.173, z], 0.32, 0.32, steel, 16)
    }
    for (const [x, z, rot, c] of [
      [6.6, 157.5, -0.27, 0x1a459b],
      [-10.42, 157, 0.15, 0xebeadf],
      [8, 139, 0.03, 0x9b3935],
      [-8, 128, 2.77, 0x616e81],
      [9.3, 113, -0.19, 0xe1dccd],
      [10.5, 84, -0.54, 0x414656],
      [-9.3, 62, 3, 0xd4d4cc],
      [3.5, 198, 0.26, 0xd99129],
    ]) {
      sedan(scene, mats, map, x, z + base, rot, c)
    }
    for (const z of [132, 190]) {
      for (const s of [-1, 1]) {
        let X = s * 15.5,
          Z = base + z
        g.box(X, 2.6, Z, 4.06, 0.17, 7.1, 0x3c586c, grey)
        g.box(X + s * 1.6, 1.25, Z, 0.15, 2.6, 6.7, 0x637a88)
        g.box(X, 0.61, Z, 1.04, 0.14, 5.8, 0xb16f4e)
        for (let d of [-1, 1]) g.box(X, 0.35, Z + d * 2.42, 0.98, 0.58, 0.15, steel)
        g.box(X, 2.29, Z + 3.4, 4, 0.64, 0.31, 0x167867)
        sign(scene, 9, X, 2.29, Z + 3.56, 3.98, 0.61)
        map.add(X, Z, 1.06, 5.9, 0.81, 'rail')
      }
    }
  }
  g.mount(scene, mats.town)
  return {
    sign,
    update(t) {
      for (const lamp of signals) lamp.visible = (t * 1.48) % 1 < 0.73
    },
  }
}
