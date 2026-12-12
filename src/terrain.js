import { clamp, max, mix, abs } from './shape.js'

// One map for pedestrian collisions, ground picking and the city radar.
export function cityMap() {
  const cells = new Map(),
    blocks = [],
    blockSize = 24
  let hills
  function address(x, z) {
    return Math.floor(x / blockSize) + Math.floor(z / blockSize) * 1000
  }
  function add(x, z, w, d, h = 4, type = 'building') {
    const item = { x, z, w, d, h, type, active: true, broken: false }
    blocks.push(item)
    for (let a = Math.floor((x - w * 0.5 - 1) / blockSize); a <= Math.floor((x + w * 0.5 + 1) / blockSize); a++) {
      for (
        let b = Math.floor((z - d * 0.5 - 1) / blockSize);
        b <= Math.floor((z + d * 0.5 + 1) / blockSize);
        b++
      ) {
        const key = a + 1000 * b
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key).push(item)
      }
    }
    return item
  }
  function ground(x, z) {
    if (z < -193 && x >= 100 && x <= 126) return 0.11 + 44 * clamp((-z - 193) / 70)
    if (!hills || z < 237 || z >= 877) return 0.11
    let u = clamp(x / 9 + 80, 0, 160.999),
      v = (z - 237) / 10
    const i = Math.floor(u),
      j = Math.floor(v),
      base = (j * 162 + i) * 3 + 1
    u -= i
    v -= j
    const a = hills[base],
      b = hills[base + 3],
      c = hills[base + 486],
      d = hills[base + 489]
    const y = u > v ? a + (b - a) * u + (d - b) * v : a + (c - a) * v + (d - c) * u
    return max(0.11, y + 0.06)
  }
  function blocked(x, z, r = 0.42, y = 0) {
    if (x < -357 || x > 357 || z < -292.38 || (z < -206 && (x < 100.6 || x > 125.4)) || z > 1580) return true
    const near = cells.get(address(x, z))
    if (!near) return false
    for (const b of near) {
      if (
        b.active &&
        !(b.type === 'rail' && y >= b.h) &&
        abs(b.x - x) < b.w * 0.5 + r &&
        abs(b.z - z) < b.d * 0.5 + r
      )
        return true
    }
    return false
  }
  function nearest(x, z, view = null) {
    x = clamp(x, -351, 351)
    z = clamp(z, -292.1, 1577)
    if (z < -206 && (x < 100 || x > 126)) x = 112
    let fallback = null
    const open = (X, Z) => {
      if (blocked(X, Z, 1.25)) return false
      if (!fallback) fallback = [X, Z]
      if (!view) return true
      const point = { x: X, z: Z, y: ground(X, Z) + 1.63 }
      return !screened(point, view)
    }
    if (open(x, z)) return [x, z]
    for (let radius = 1; radius <= 65; radius += 1.5) {
      for (let j = 0; j < 24; j++) {
        const a = (j * Math.PI) / 12
        const X = x + Math.cos(a) * radius,
          Z = z + Math.sin(a) * radius
        if (open(X, Z)) return [X, Z]
      }
      if (radius > 32 && fallback) break
    }
    return fallback || [0, z]
  }
  function move(pos, dx, dz, clearance = 0) {
    const n = max(1, Math.ceil(Math.hypot(dx, dz) / 0.26))
    for (let i = 0; i < n; i++) {
      if (!blocked(pos.x + dx / n, pos.z, 0.42, clearance)) pos.x += dx / n
      if (!blocked(pos.x, pos.z + dz / n, 0.42, clearance)) pos.z += dz / n
    }
    pos.y = ground(pos.x, pos.z)
  }
  function screened(a, b) {
    const n = clamp(Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 3), 1, 175)
    for (let i = 1; i < n; i++) {
      let x = mix(a.x, b.x, i / n),
        z = mix(a.z, b.z, i / n),
        h = mix(a.y, b.y, i / n)
      if (ground(x, z) > h) return true
      if (
        cells
          .get(address(x, z))
          ?.some(
            (p) =>
              p.active && p.type === 'building' && h < p.h && abs(x - p.x) < p.w / 2 && abs(z - p.z) < p.d / 2,
          )
      )
        return true
    }
    return false
  }
  return {
    add,
    blocks,
    blocked,
    ground,
    nearest,
    move,
    screened,
    setHills(vertices) {
      hills = vertices
    },
  }
}
