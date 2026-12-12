import { passHeight } from './chronology.js'
import { cityMap } from './terrain.js'
import * as T from 'three'
import { Ink, rng, PI, tau, sin, cos, abs, mix, min, max, smooth } from './shape.js'

function facade() {
  const rnd = rng(1234)
  const c = document.createElement('canvas')
  c.width = c.height = 2048
  const ctx = c.getContext('2d')
  function rect(x, y, w, h, col) {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  rect(0, 0, 2048, 2048, '#fff')
  const signs = ['箱根', '中央', '電力', '第三新東京', '本屋', '南口', 'HOTEL', '東京電鉄']
  for (let i = 0; i < 8; i++) {
    rect(
      i * 256 + 1,
      0,
      250,
      255,
      ['#267d9b', '#f8f5dc', '#d95c39', '#293c58', '#eaaa39', '#198786', '#254c87', '#d23e32'][i],
    )
    ctx.fillStyle = i === 1 ? '#32434c' : '#fffcf6'
    ctx.textAlign = 'center'
    ctx.font = '900 86px "Hiragino Sans GB","PingFang SC",sans-serif'
    if (i === 6) {
      ctx.fillText(signs[i], 125 + i * 256, 160, 211)
      continue
    }
    let y = signs[i].length > 2 ? 92 : 100
    for (const ch of signs[i]) {
      ctx.fillText(ch, i * 256 + 125, y)
      y += 100
    }
  }
  for (let i = 0; i < 12; i++) {
    ctx.save()
    ctx.translate((i % 4) * 512, 272 + Math.floor(i / 4) * 588)
    const glass = i >= 8,
      rail = i === 2 || i === 7,
      border = i === 1 || i === 3 || i === 4
    const panel = glass ? '#5585a6' : ['#edeadd', '#f6f7f9', '#e8ebe9', '#f2f3ed'][i % 4]
    const windows = [
      '#294165',
      '#54839a',
      '#344166',
      '#4a6587',
      '#425874',
      '#515375',
      '#5c7e8d',
      '#425b73',
      '#397ca1',
      '#417790',
      '#4a8195',
      '#4779a7',
    ]
    const n = [6, 5, 6, 4, 4, 7, 5, 5, 12, 9, 7, 8][i],
      m = glass ? 12 : 7
    const w = 512 / n,
      h = 576 / m
    rect(0, 0, 512, 576, panel)
    for (let r = 0; r < m; r++) {
      let y = r * h,
        hh = h * (glass ? 0.95 : border ? 0.61 : 0.59),
        pad = border ? 0.19 * w : 2
      if (rail) hh = h * 0.81
      rect(0, y, 512, glass ? 3 : 6, glass ? '#254364' : '#a0a8b7')
      for (let j = 0; j < n; j++) {
        let x = j * w + pad,
          top = y + (glass ? 2 : rail ? 4 : 13),
          ww = w - pad * 2
        rect(x, top, ww, hh, windows[i])
        rect(x, top, ww, hh * (glass ? 0.19 : 0.26), '#11264985')
        if (rnd() > 0.61) rect(x + 3, top + 4, ww - 6, hh - 6, rnd() > 0.54 ? '#c4d7ec55' : '#06153350')
        if (rnd() > 0.88) rect(x + 2, top + 2, ww - 6, hh * rnd() * 0.8, '#c4cdd5b2')
        if (!glass && j % 2 === 0) rect(x + ww * 0.5, top, 3, hh, '#b2baca')
        rect(x, top, 3, hh, glass ? '#223559' : '#526278')
        rect(x, top + hh - 2, ww, 3, '#98b4cf')
        if (!glass && rnd() > 0.86) {
          rect(x + ww - 12, top + hh + 3, 23, 16, '#798497')
          rect(x + ww - 10, top + hh + 2, 22, 14, '#ececdf')
          rect(x + ww - 6, top + hh + 4, 10, 9, '#919aac')
        }
      }
      if (rail) {
        rect(0, y + h * 0.61, 512, h * 0.4, '#f7f7ef')
        rect(0, y + h * 0.51, 512, 3, '#b2bace')
        for (let j = 0; j < 512; j += 15) rect(j, y + h * 0.5, 2, h * 0.14, '#d6d4ce')
      }
      if (i === 5 || i === 9) rect(0, y + h - 10, 512, 7, i === 5 ? '#8795ad' : '#b5cedf')
    }
    if (glass) {
      ctx.beginPath()
      ctx.moveTo(0, 550)
      ctx.lineTo(512, 50)
      ctx.lineTo(512, 315)
      ctx.lineTo(0, 570)
      ctx.fillStyle = '#beefff27'
      ctx.fill()
    }
    ctx.restore()
  }
  const map = new T.CanvasTexture(c)
  map.anisotropy = 4
  return map
}
export function tile(i, h = 1, w = 1) {
  const x = (i % 4) * 512,
    y = 272 + Math.floor(i / 4) * 588
  return [(x + 2) / 2048, 1 - (y + 575) / 2048, (x + 510 * w) / 2048, 1 - (y + 576 - 574 * h) / 2048]
}
function tower(g, x, z, h) {
  const red = 0xe24d27,
    white = 0xfff4dc,
    shade = 0x753f38
  const levels = [0, 0.112, 0.206, 0.293, 0.38, 0.46, 0.53, 0.6, 0.67, 0.74, 0.81, 0.88, 0.94, 1]
  const radius = (k) => h * (0.014 + 0.102 * max(0, 1 - k * 1.5) ** 1.32 + 0.008 * (1 - k))
  for (let i = 0; i < levels.length - 1; i++) {
    let p = levels[i],
      q = levels[i + 1],
      a = radius(p),
      b = radius(q)
    const col = i < 4 || i % 4 > 1 ? red : white
    for (let s of [-1, 1])
      for (let v of [-1, 1]) {
        const A = [x + s * a, h * p, z + v * a],
          B = [x + s * b, h * q, z + v * b]
        g.pipe(A, B, h * 0.0046, h * 0.0041, col, 5)
        g.pipe(A, [x - s * b, h * q, z + v * b], h * 0.0021, h * 0.00185, col, 4)
        g.pipe(A, [x + s * b, h * q, z - v * b], h * 0.0021, h * 0.00185, col, 4)
        if (v === -1) g.pipe(B, [x + s * b, h * q, z - v * b], h * 0.002, h * 0.002, col, 4)
        if (s === -1) g.pipe(B, [x - s * b, h * q, z + v * b], h * 0.002, h * 0.002, col, 4)
      }
    if ([6, 8, 10, 12].includes(i)) {
      const reach = i === 12 ? 0.107 : 0.172
      for (const s of [-1, 1]) {
        g.box(x + s * h * reach * 0.53, h * p, z, h * reach, 0.38, h * 0.038, col)
        for (let v of [-1, 1]) {
          const tip = [x + s * h * reach, h * p, z + v * h * 0.014]
          g.pipe(tip, [x + s * b, q * h, z + v * b], 0.16, 0.147, col)
          g.pipe(tip, [x + s * a, p * h, z + v * a], 0.16, 0.16, col)
          g.pipe(tip, [tip[0], p * h - 1.51, tip[2]], 0.2, 0.2, shade)
          if (i !== 12)
            for (let k = 0; k < 4; k++) g.box(tip[0], p * h - 1.3 + k * 0.26, tip[2], 0.45, 0.12, 0.45, white)
        }
      }
    }
  }
  g.pipe([x, h, z], [x, h + 2, z], 0.23, 0.09, red)
}

function cable(g, a, b, sag, r = 0.065, c = 0x222a3f) {
  const points = []
  for (let i = 0; i <= 14; i++) {
    const t = i / 14
    points.push([mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * t * (1 - t) * 4, mix(a[2], b[2], t)])
  }
  g.path(points, r, c, 4)
}
export function pylons(g, line) {
  line.forEach(([x, z, h], i) => {
    tower(g, x, z, h)
    if (i)
      for (let s of [-1, 1])
        for (const k of [0.53, 0.67, 0.81, 0.94]) {
          const point = ([x, z, h]) => [x + s * h * (k === 0.94 ? 0.107 : 0.172), h * k - 1.51, z]
          cable(g, point(line[i - 1]), point(line[i]), 10, 0.081)
        }
  })
}

function poleRow(g, positions, h) {
  let previous
  for (const [x, z] of positions) {
    const charcoal = 0x2d354b
    g.pipe([x, 0, z], [x, h, z], h * 0.0148, h * 0.01, 0x585965, 10)
    g.box(x + 0.69, h - 3.3, z, 1.04, 1.9, 1.08, charcoal)
    g.pipe([x - 0.75, h - 4, z], [x - 0.75, h - 2, z], 0.57, 0.57, 0x485065, 10)
    for (let k = 0; k < 3; k++) {
      const y = h - 0.6 - 2.52 * k
      g.box(x, y, z, 6.9, 0.18, 0.22, charcoal)
      for (let s of [-1, 1]) {
        g.pipe([x + s * 2.8, y, z], [x, y - 1.75, z], 0.086, 0.084, charcoal)
        const end = [x + s * 3.02, y + 0.61, z]
        g.pipe([x + s * 3.02, y, z], end, 0.15, 0.12, 0x969eb1)
        if (previous)
          cable(
            g,
            [previous[0] + s * 3.02, y + 0.61, previous[1]],
            end,
            1.05 + k * 0.31,
            0.043 + 0.012 * k,
            charcoal,
          )
      }
    }
    if (previous) cable(g, [previous[0], h - 4.69, previous[1]], [x, h - 4.69, z], 2.1, 0.17, charcoal)
    previous = [x, z]
  }
}
const colors = [0xcacddd, 0xe1e1db, 0xc4c9cb, 0xfff6e4, 0xe8e9ed, 0xd3c6b9, 0xb8c0d5, 0xbdc8ca]
export function building(g, x, z, w, d, h, style, rnd, detail, metro) {
  const base = colors[Math.floor(rnd() * colors.length)],
    roof = 0xb8bdc6
  const uv = tile(style, min(1, Math.ceil(h / 3.4) / (style >= 8 ? 12 : 7)), min(1, w / 15))
  g.box(x, h / 2, z, w, h, d, base, roof, uv, false)
  if (!detail && h < 24) return
  g.box(x, h + 0.16, z, w + 0.38, 0.46, d + 0.38, base, roof, undefined, false)
  if (detail) {
    // Recessed roof, parapets, stair cores, water tanks and ventilation units.
    for (let s of [-1, 1]) {
      g.box(x, h + 0.66, z + s * (d / 2 - 0.1), w, 0.69, 0.24, base)
      g.box(x + s * (w / 2 - 0.1), h + 0.66, z, 0.24, 0.69, d, base)
    }
    if (rnd() > 0.15) {
      const px = x + w * 0.19,
        pz = z - d * 0.18
      g.box(px, h + 1.8, pz, w * 0.33, 3.18, d * 0.36, base)
      g.box(px, h + 3.43, pz, w * 0.33 + 0.41, 0.21, d * 0.36 + 0.41, 0x6d7989, 0xd6d5c9)
      g.box(px, h + 1.79, pz + d * 0.18, 1.45, 2.54, 0.09, 0x798293)
      if (rnd() > 0.59) {
        g.pipe([px, h + 3.5, pz], [px, h + 6.93, pz], 1.28, 1.26, 0xf5ebd9, 12)
        g.pipe([px, h + 6.9, pz], [px, h + 7.51, pz], 1.4, 0.14, 0xa4a7a6, 12)
      } else if (rnd() > 0.54) {
        g.pipe([px, h + 3.4, pz], [px, h + 9.4, pz], 0.09, 0.086, 0x49505b)
        for (let j = 0; j < 3; j++) g.box(px, h + 7.83 + j * 0.42, pz, 2 - j * 0.3, 0.09, 0.11, 0x5f6870)
      }
    }
    for (let j = 0; j < 3; j++) {
      const X = x - w * 0.28 + j * 1.66,
        Z = z + d * 0.23
      g.box(X, h + 1, Z, 1.5, 1.18, 1.24, 0xe2e0cd)
      g.box(X, h + 1, Z + 0.63, 1.1, 0.73, 0.06, 0x677788)
    }
    if (rnd() > 0.65 && h > 9) {
      let i = Math.floor(rnd() * 8)
      const X = x - w * 0.42,
        Y = h - 3,
        Z = z + d * 0.5
      g.box(X, Y, Z + 0.42, 2.15, 7.2, 1, 0xffffff, base, [
        (i * 256 + 4) / 2048,
        0.877,
        (i * 256 + 243) / 2048,
        0.998,
      ])
    }
    if (rnd() > 0.6)
      for (let j = 0; j < 3; j++) g.box(x - w * 0.5 + 0.42 * j, h * 0.5, z + d * 0.51, 0.17, h, 0.21, 0x969699)
  }
  if (metro && h > 27) {
    const steel = 0xcad2d5,
      accent = rnd() > 0.58 ? 0xe3583b : 0x405874
    const j = h * 0.032
    for (let s of [-1, 1]) {
      for (const v of [-1, 1])
        g.box(x + s * (w * 0.5 - 0.8), h * 0.5 + 0.8, z + v * (d * 0.5 - 1.2), 2.15, h + 2, 3.21, steel)
      g.box(x + (s * w) / 2, h - j, z, 0.6, j, d - 2, accent)
      g.box(x, h - j, z + (s * d) / 2, w - 2, j, 0.6, accent)
      if (h > 45) g.box(x, h * 0.32, z + (s * d) / 2, w, 1.65, 0.8, steel)
    }
    g.box(x, h + 2, z, w * 0.67, 4.5, d * 0.75, 0x7b8b9f, steel)
    if (rnd() > 0.49) {
      g.pipe([x, h + 4, z], [x, h * 1.23 + 5, z], 0.82, 0.19, accent)
      g.box(x, h * 1.23 + 5, z, 0.54, 0.61, 0.54, 0xff522c)
    }
  }
}

// Intersecting avenues, traffic markings and service blocks give the aerial shots a scale.
function avenues(scene, mats, metro, start, step, rows, half) {
  const g = new Ink(),
    rand = rng(1158)
  const length = rows * step,
    mid = start + length / 2
  const pave = 0x9ba3a3,
    road = 0x5c6873,
    paint = 0xe8e6d4
  const deck = (x, z, w, d, col, h = 0.047) =>
    g.quad(
      [x - w / 2, h, z + d / 2],
      [x + w / 2, h, z + d / 2],
      [x + w / 2, h, z - d / 2],
      [x - w / 2, h, z - d / 2],
      col,
    )
  function zebra(x, z) {
    for (let i = -5; i <= 5; i++) deck(x + 2 * i, z, 1.14, 4, paint, 0.19)
  }
  function lamp(x, z, side) {
    const h = 7.4
    g.pipe([x, 0, z], [x, h, z], 0.124, 0.075, 0x4a5560)
    g.pipe([x, h, z], [x + side * 2.4, h + 0.52, z], 0.093, 0.084, 0x546975)
    g.box(x + side * 2.6, h + 0.51, z, 1.45, 0.25, 0.52, 0xb7c0bf)
  }
  deck(0, mid, 24, length, road, -0.005)
  for (let i = 0; i < rows; i++) {
    const z = start + step * (i + 0.5)
    deck(0, z, step * half * 2 + 64, metro ? 7 : 3.2, road, 0.013)
    if (i % 3 === 1) {
      for (const sign of [-1, 1]) {
        zebra(0, z + sign * 6)
        deck(0, z + sign * 9, 23, 0.29, paint, 0.18)
        for (let j = 0; j < half * 2; j++) {
          deck(sign * (18 + step * 0.5 * j), z, step * 0.31, 0.17, paint, 0.081)
        }
      }
    }
    for (const sign of [-1, 1]) {
      const x = sign * 14
      if (i % 3 !== 1) lamp(x, z, -sign)
      for (let j = 1; j <= half; j++) {
        const bx = sign * (step * j + 12)
        if (metro && j < 3) {
          deck(bx, z - step / 2, step - 6, step - 7, 0x77936b)
          deck(bx, z - step / 2, step - 10, step - 11, 0x567957, 0.087)
          deck(bx, z - step / 2, step - 9, 2.65, pave, 0.11)
        }
        if (i === 0) {
          deck(bx + (sign * step) / 2, mid, metro ? 7 : 3.25, length, road, 0.025)
          if (j === 1) deck(sign * (metro ? 23 : 21), mid, metro ? 9 : 5, length, road, 0.043)
        }
      }
    }
  }
  for (let i = 0; i < (metro ? 80 : 45); i++) {
    const sign = rand() > 0.5 ? 1 : -1
    const z = start + rand() * length,
      x = sign * (metro ? 23 : 21)
    if (metro || (z > -45 && z < 245)) continue
    const color = [0xddd8c4, 0xa2a9a5, 0x3d5681, 0xa63625, 0x929598][Math.floor(rand() * 5)]
    g.box(x, 0.65, z, 1.8, 0.81, 3.88, color)
    g.box(x, 1.22, z, 1.56, 0.65, 2.35, 0x35465b, color)
    for (let s of [-1, 1]) g.box(x + 0.6 * s, 0.76, z + sign * 1.95, 0.37, 0.18, 0.07, 0xe74b32)
  }
  g.mount(scene, mats.town)
}

function fortress(g, x, z, height, style) {
  const slate = 0x435672,
    panel = 0xbac3c6,
    light = 0xebe9de,
    red = 0xdd4a32
  const w = 34,
    d = 39
  const step = height / 10
  g.box(x, 6, z, w + 12, 12, d + 12, slate)
  g.box(x, 12, z, w + 12, 1.5, d + 12, panel)
  g.box(x, height / 2, z, w, height, d, 0xf0eff1, panel, tile(style))
  for (const side of [-1, 1]) {
    for (const edge of [-1, 1]) {
      const X = x + (w * 0.5 - 2.25) * side,
        Z = z + (d * 0.5 - 2.5) * edge
      g.box(X, height * 0.5, Z, 5.5, height + 4, 6, light)
      g.box(X + 2.76 * side, height * 0.47, Z, 0.12, height * 0.86, 1.22, slate)
      g.box(X, height * 0.47, Z + 3 * edge, 1.3, height * 0.86, 0.2, slate)
      for (let i = 1; i < 11; i++) g.box(X, i * step, Z, 5.76, 1.43, 6.21, i % 5 ? panel : red)
    }
    g.box(x + (side * w) / 2, height * 0.5, z, 2.1, height - 10, 10, panel)
    g.box(x + (w / 2 + 1.2) * side, height * 0.5, z, 0.56, height - 15, 4, slate)
    for (let j = 0; j < 13; j++) {
      g.box(x + side * (w / 2 + 1.51), height - 9 - j * 3.7, z, 0.35, 0.66, 4.26, light)
    }
    g.box(x, height * 0.71, z + (side * d) / 2, w, 1.65, 1.28, panel)
    g.box(x, height * 0.69, z + (side * d) / 2, w, 1.65, 1.28, red)
    g.box(x + side * w * 0.21, height + 6, z, 9.6, 11.3, 24, slate)
    g.box(x + side * w * 0.21, height + 11, z, 10.3, 2.59, 25, red)
    g.box(x + side * w * 0.21, height + 15, z, 8.35, 6.72, 22, light)
  }
  g.box(x, height + 3, z, w + 1, 4.85, d + 2, light)
  for (let i = -1; i <= 1; i++) {
    const h = height + 22 + 17 * (1 - Math.abs(i))
    g.pipe([x + 7 * i, height, z], [x + i * 7, h, z], 0.89, 0.24, slate)
    g.pipe([x + 7 * i, h, z], [x + i * 7, h + 6.15, z], 0.31, 0.22, red)
  }
}

function downtown(scene, mats, map) {
  const g = new Ink(),
    rnd = rng(1585)
  // Staggered height and setback prevent the view down the boulevard from becoming a wall.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const x = s * (59 + rnd() * 8)
      const z = 873 + j * 76 + (s === 1 ? 9 : 0)
      const w = 17 + rnd() * 6,
        h = 12 + rnd() * 16
      map.add(x, z, w, 25, h)
      map.add(s * 75, z + 31, 18, 17, 15)
      building(g, x, z, w, 25, h, Math.floor(rnd() * 8), rnd, true, true)
      building(g, s * 75, z + 31, 18, 17, 9 + rnd() * 8, 3, rnd, true, false)
    }
    for (let j = 0; j < 5; j++) {
      const z = 1330 + j * 76
      const x = s * (64 + rnd() * 5),
        h = 21 + rnd() * 47
      map.add(x, z, 22, 22, h)
      building(g, x, z, 22, 22, h, 9, rnd, true, true)
    }
    map.add(s * 158, 1009 + 18 * s, 46, 51, 103 + s * 12)
    map.add(s * 170, 1276 + 29 * s, 46, 51, 146 - s * 17)
    map.add(s * 255, 1478 - 38 * s, 46, 51, 183 + s * 8)
    fortress(g, s * 158, 1009 + 18 * s, 103 + s * 12, 11)
    fortress(g, s * 170, 1276 + 29 * s, 146 - s * 17, 8)
    fortress(g, s * 255, 1478 - 38 * s, 183 + s * 8, 9)
    for (let i = 0; i < 3; i++) {
      const tx = s * 86,
        tz = 916 + 190 * i
      tower(g, tx, tz, 55 + 11 * i)
    }
    // A raised expressway parallel to the central road.
    const cx = s * 33.5
    g.box(cx, 9, 1247, 9, 2.1, 806, 0x7c8994, 0x535e6c)
    for (let j = 0; j < 24; j++) {
      const z = 862 + 33 * j
      map.add(cx, z, 3.35, 4.1, 8.8, 'post')
      g.box(cx, 4.4, z, 3.35, 8.8, 4.1, 0xa5b4bf)
      g.box(cx, 7.65, z, 7.48, 1.78, 4.12, 0x98a3b4)
    }
    for (let k of [-1, 1]) {
      g.box(cx + k * 4.38, 10.61, 1247, 0.56, 1.2, 806, 0xd1d4d9)
      g.box(cx + k * 3.38, 10.09, 1247, 0.18, 0.07, 806, 0xf3ebd3)
    }
    for (let j = 0; j < 80; j++) g.box(cx, 10.09, 852 + j * 10, 0.21, 0.07, 5.6, 0xefddc2)
  }
  const cross = 0x4e5b76
  for (let j = 0; j < 3; j++) {
    const z = 1050 + j * 120
    for (let i = 0; i < 14; i++) {
      const x = 50 * i - 328
      if (j > 0 && abs(x) < 50) continue
      g.box(x, 14.25, z, 49, 1.56, 6, 0x788797)
      g.box(x, 14.42, z + 4.51, 48.1, 0.9, 0.3, cross)
      g.box(x, 14.42, z - 4.51, 48.1, 0.9, 0.3, cross)
      g.box(x, 17.7, z - 3.77, 0.38, 4.1, 0.38, 0x44525d)
      g.box(x, 19.51, z, 0.24, 0.25, 8, 0x455769)
    }
    for (let s of [-1, 1])
      for (let side of [-1, 1]) {
        const gap = j === 0 ? 0 : 43
        g.box((side * (331 + gap)) / 2, 19.44, z + s * 2, 331 - gap, 0.14, 0.15, 0x3d4b63)
      }
    if (j !== 1)
      for (let i = 0; i < 7; i++) {
        let X = 104 + i * 13.4
        g.box(X, 17.62, z, 12.99, 2.49, 3.6, 0xe5e4de)
        g.box(X, 17.4, z, 12.96, 0.37, 3.71, 0xe1452a)
        for (let k = 0; k < 7; k++) g.box(X + k * 1.62 - 5, 18.12, z, 1.28, 0.81, 3.65, 0x34405c)
      }
  }
  g.mount(scene, mats.town)
}

function town(scene, mats, map, metro = false) {
  const rnd = rng(metro ? 526 : 36)
  const step = metro ? 36 : 22
  const start = metro ? 865 : -190,
    rows = metro ? 22 : 21
  const half = metro ? 15 : 18
  for (let zi = 0; zi < rows; zi += 4) {
    const g = new Ink(),
      trees = new Ink()
    for (let zi2 = zi; zi2 < min(rows, zi + 4); zi2++) {
      let z = zi2 * step + start
      for (let i = -half; i <= half; i++) {
        if (!i) continue
        const x = i * step + (i < 0 ? -12 : 12)
        const close = abs(x) < 215 && z > -130 && z < 245
        let skip = rnd() < 0.081 || zi2 % 7 === 0 || i % 8 === 0
        if (metro && abs(x) < 98) skip = true
        if (
          metro &&
          [
            [158, 1009 + 18 * Math.sign(x)],
            [170, 1276 + 29 * Math.sign(x)],
            [255, 1478 - 38 * Math.sign(x)],
          ].some(([bx, bz]) => abs(bx - abs(x)) < 37 && abs(bz - z) < 40)
        )
          skip = true
        if (!metro && ((abs(x) < 52 && z < 248) || z < -72)) continue
        if (metro && abs(x) < 98) continue
        if (!skip) {
          const w = step * (0.55 + rnd() * 0.31),
            d = step * (0.53 + rnd() * 0.34)
          let h = (rnd() ** 2 * 19 + 6) * (metro ? 1.35 : 1)
          if (close && z > 20 && abs(x) < 90) h = 4 + rnd() * 8
          if (metro && z > 1020 && abs(x) < 390) h += rnd() ** 1.7 * 74
          const style = metro && h > 26 ? 8 + Math.floor(rnd() * 4) : Math.floor(rnd() * 8)
          map.add(x, z, w, d, h)
          building(g, x, z, w, d, h, style, rnd, close || (metro && z > 995 && z < 1450 && abs(x) < 260), metro)
        }
        if (skip || rnd() > 0.72) {
          let clusters = skip ? (close ? 8 : 3) : 1
          for (let k = 0; k < clusters; k++) {
            const X = x + (skip ? rnd() - 0.5 : 0.43) * step,
              Z = z + (rnd() - 0.5) * step,
              r = (2.3 + rnd() * 2.9) * (skip ? 1.18 : 0.77)
            const c = [0x346850, 0x4b7b4a, 0x4b874a, 0x236149, 0x5b8d43][Math.floor(rnd() * 5)]
            map.add(X, Z, r * 1.17, r * 1.17, r, 'tree')
            if (close) trees.pipe([X, 0, Z], [X, r, Z], 0.35, 0.14, 0x665e46, 5)
            const H = r * (0.85 + rnd() * 0.64)
            trees.ball(X, r * 0.86, Z, r * 0.87, H, r, c, close ? 7 : 5)
            if (close || (metro && Math.abs(x) < 194))
              for (let k = 0; k < 6; k++) {
                const q = k * 2.4
                trees.ball(
                  X + r * 0.61 * cos(q),
                  r * 0.58 + H * (0.28 + 0.11 * k),
                  Z + r * 0.6 * sin(q),
                  r * 0.61,
                  H * 0.54,
                  r * 0.66,
                  c,
                  5,
                )
              }
          }
        }
      }
    }
    g.mount(scene, mats.town)
    trees.mount(scene, mats.tree)
  }
  const roads = new Ink(),
    length = rows * step
  const mid = start + length * 0.5
  roads.box(0, -0.43, mid, step * half * 2 + 80, 0.71, length + 42, 0x707981, 0x738089)
  for (let s of [-1, 1]) {
    roads.box(s * 16, 0.01, mid, 6, 0.14, length, 0x9caaae)
    roads.box(s * 11.5, 0.013, mid, 0.32, 0.12, length, 0xd2d4ce)
    roads.box(s * 0.32, 0.013, mid, 0.18, 0.12, length, 0xe5ab45)
    for (let z = start; z < start + length; z += 9) roads.box(s * 6, 0.013, z, 0.21, 0.12, 4.9, 0xd7dbd1)
  }
  if (!metro) {
    pylons(roads, [
      [-249, -81, 66],
      [-108, -6, 52],
      [-146, 179, 64],
      [-253, 298, 69],
    ])
    pylons(roads, [
      [286, -40, 72],
      [126, -49, 62],
      [135, 151, 68],
      [221, 277, 60],
    ])
    poleRow(
      roads,
      [
        [-186, 70],
        [-142, 72],
        [-102, 76],
        [-66, 82],
        [-34, 79],
      ],
      24,
    )
    poleRow(
      roads,
      [
        [38, 58],
        [89, 64],
        [135, 71],
        [177, 80],
      ],
      23,
    )
    for (const s of [-1, 1])
      poleRow(
        roads,
        Array.from({ length: 11 }, (_, k) => [s * 17, -188 + k * 43]),
        12,
      )
  } else {
    for (let i = -1; i <= 1; i++) {
      let z = 1170 + i * 120
      const gap = i === -1 ? 0 : 36
      for (let side of [-1, 1]) {
        const cx = side * (500 + gap) * 0.5
        roads.box(cx, 15, z, 500 - gap, 2.5, 9, 0xb3b8b8)
        for (let s of [-1, 1]) roads.box(cx, 16.76, z + s * 4.46, 500 - gap, 1.21, 0.34, 0xd0dbdc)
      }
      for (let x = -468; x < 480; x += 42) {
        if (abs(x) < gap) continue
        map.add(x, z, 3.6, 3.7, 14, 'post')
        roads.box(x, 7, z, 3.6, 14, 3.7, 0xa3aabb)
      }
      if (gap) {
        roads.box(-36, 7, z, 3.6, 14, 3.7, 0xa3aabb)
        map.add(-36, z, 3.6, 3.7, 14, 'post')
      }
    }
    for (let s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        let x = s * (126 + i * 72),
          z = 1360 + i * 49,
          h = 126 - i * 24
        map.add(x, z, 34, 35, h)
        building(roads, x, z, 34, 35, h, 9 + i, rnd, true, true)
        roads.box(x, h + 6, z, 22, 12, 24, 0xe9e6d9)
        tower(roads, x + s * 65, 1046 + i * 129, 77 + i * 9)
      }
  }
  roads.mount(scene, mats.town)
  avenues(scene, mats, metro, start, step, rows, half)
  if (metro) downtown(scene, mats, map)
}

function mountainRoad(scene, mats, map) {
  const road = new Ink(),
    trees = new Ink(),
    random = rng(818)
  const samples = []
  const line = (x, z) => [x, map.ground(x, z) + 0.078, z]
  for (let i = 0; i <= 128; i++) {
    const z = 237 + 5 * i,
      t = i / 128
    const X = 15 * sin(t * PI * 3) * sin(t * PI)
    const pt = (dx) => line(X + dx, z)
    if (i) {
      const last = samples[i - 1]
      const strip = (a, b, color, y) => {
        const at = (fn, d) => {
          const p = fn(d)
          p[1] += y
          return p
        }
        road.quad(at(pt, a), at(pt, b), at(last, b), at(last, a), color)
      }
      strip(-8.21, 8.21, 0x536070, 0)
      strip(-0.15, 0.15, 0xf2a731, 0.027)
      for (const s of [-1, 1]) {
        strip(s * 6.42 - 0.12, s * 6.42 + 0.12, 0xeae6d4, 0.022)
        if (i % 2 === 0) strip(s * 3.2 - 0.07, s * 3.2 + 0.07, 0xdacdb1, 0.021)
        let top = pt(7.85 * s),
          before = last(7.85 * s)
        const bottom = top.slice()
        top[1] += 0.86
        before[1] += 0.86
        road.pipe(top, bottom, 0.104, 0.096, 0x959798)
        road.pipe(before, top, 0.141, 0.152, 0xa3acac, 6)
        if (i % 4 === 0) road.box(top[0], top[1] + 0.17, z, 0.17, 0.31, 0.23, 0xe9a843)
      }
    }
    samples.push(pt)
    for (let j = 0; j < 5; j++) {
      let x = X + (10.3 + random() ** 2 * 78) * (random() > 0.5 ? 1 : -1)
      let h = map.ground(x, z)
      let ht = 4 + random() * 8
      if (z > 817 || z < 286 || (abs(z - 606) < 69 && abs(x) < 41)) continue
      trees.pipe([x, h - 1, z], [x, h + ht * 0.54, z], 0.28, 0.13, 0x4d5145, 5)
      for (let k = 0; k < 3; k++) {
        const y = h + ht * (0.1 + 0.195 * k),
          w = ht * (0.26 - 0.055 * k)
        trees.loft(
          [
            [y, w, w, x, z],
            [y + ht * 0.48, 0.05, 0.05, x + 0.21, z],
          ],
          [0x22573d, 0x38744e, 0x5e8440][k],
          7,
        )
      }
      map.add(x, z, 0.44, 0.44, ht, 'tree')
    }
  }
  road.mount(scene, mats.town)
  trees.mount(scene, mats.tree)
}

function mountains(scene, mats, map) {
  const rnd = rng(831)
  for (let layer = 0; layer < 4; layer++) {
    const g = new Ink(),
      n = 780,
      slices = 13
    const r = [860, 1185, 1520, 1980][layer],
      y = [99, 172, 231, 312][layer]
    const phase = rnd() * tau
    let prev = []
    for (let k = 0; k <= slices; k++) {
      const line = [],
        t = k / slices
      for (let j = 0; j < n; j++) {
        const a = (j * tau) / n
        const crest = 0.79 + sin(a * 6 + phase) * 0.167 + cos(a * 13 + phase) * 0.098 + sin(a * 24) * 0.049
        const R =
          r -
          (1 - t) * (340 + 95 * layer) +
          32 * sin(a * 14 + phase + 1.8 * t) +
          27 * sin(a * 9 + t * 4) +
          rnd() * 12
        const height =
          y *
            (t * crest +
              0.06 * sin(a * 31 + phase + t * 5) +
              0.063 * rnd() +
              0.054 * cos(a * 19 + phase) +
              0.03 * sin(a * 58.2 + t * 2.8)) +
          t * 44 -
          35
        const col = [0x32725f, 0x35688a, 0x356280, 0x536697][layer]
        let X = sin(a) * R,
          Z = cos(a) * R * 1.32 + 550
        if (Z > 945) Z += 335 * smooth(945, 1340, Z)
        if (Z < -85) Z -= 130 * smooth(-85, -245, Z) + 750 * smooth(-90, -275, Z) * (1 - smooth(210, 1030, abs(X)))
        let idx = g.vertex(X, mix(-94, height, max(smooth(520, 1150, abs(X)), smooth(-286, -106, Z))), Z, col)
        line.push(idx)
      }
      if (k)
        for (let j = 0; j < n; j++) {
          let q = (j + 1) % n
          g.idx.push(prev[j], line[j], prev[q], prev[q], line[j], line[q])
        }
      prev = line
    }
    g.mount(scene, mats.hill)
  }
  const hills = new Ink(),
    nx = 161,
    nz = 64
  for (let k = 0; k <= nz; k++)
    for (let j = 0; j <= nx; j++) {
      let x = (j - 80) * 9,
        z = 237 + k * 10,
        center = sin(z * 0.021) * 38
      const dist = abs(x - center)
      const base = sin((PI * k) / nz)
      const rugged =
        base *
          (78 +
            27 * cos(x * 0.019 + z * 0.014) +
            17 * sin(z * 0.048 + x * 0.031) +
            45 * smooth(66, 360, dist) +
            sin(x * 0.091 + z * 0.062) * 6 +
            rnd() * 11) -
        11
      const r = k / nz,
        road = 15 * sin(r * PI * 3) * sin(PI * r),
        clear = smooth(24, 67, abs(x - road))
      const h = mix(passHeight(z), rugged, clear)
      const i = hills.vertex(x, h, z, 0x45874f)
      if (j && k) hills.idx.push(i - nx - 2, i - 1, i, i - nx - 2, i, i - nx - 1)
    }
  map.setHills(hills.p)
  hills.mount(scene, mats.hill)
  mountainRoad(scene, mats, map)
  new Ink().box(0, -0.24, 547, 950, 0.42, 638, 0x587964).mount(scene, mats.hill)
  const sea = new Ink()
  sea.quad([-3600, -1, 3600], [3600, -1, 3600], [3600, -1, -3600], [-3600, -1, -3600], 0x007788)
  sea.mount(scene, mats.water)
}

export function createWorld({ scene, mats, uni }) {
  uni.atlas.value = facade()
  const map = cityMap()
  mountains(scene, mats, map)
  town(scene, mats, map)
  town(scene, mats, map, true)
  return map
}
