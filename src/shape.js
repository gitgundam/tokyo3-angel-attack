import * as T from 'three'

export const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const { sin, cos, PI, abs, pow, max, min, sqrt } = Math
export const tau = PI * 2
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v))
export const mix = (a, b, t) => a + (b - a) * t
export function smooth(a, b, v) {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function rng(seed = 42) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  return g
}

// Coordinates use Y for height. Each batch shares one draw call.
export class Ink {
  constructor() {
    this.p = []
    this.c = []
    this.idx = []
    this.uv = []
  }
  vertex(x, y, z, color, u = 0, v = 0) {
    const n = this.p.length / 3
    this.p.push(x, y, z)
    this.c.push((color >> 16) & 255, (color >> 8) & 255, color & 255)
    this.uv.push(u, v)
    return n
  }
  quad(a, b, c, d, col, uv = [0, 0, 0, 0]) {
    const [u, v, s, t] = uv
    const i = this.vertex(...a, col, u, v)
    this.vertex(...b, col, s, v)
    this.vertex(...c, col, s, t)
    this.vertex(...d, col, u, t)
    this.idx.push(i, i + 1, i + 2, i + 2, i + 3, i)
    return this
  }
  box(x, y, z, w, h, d, col, top = col, uv, bottom = true) {
    let a = x - w / 2,
      b = x + w / 2,
      c = y - h / 2,
      e = y + h / 2,
      f = z - d / 2,
      g = z + d / 2
    this.quad([a, c, g], [b, c, g], [b, e, g], [a, e, g], col, uv)
    this.quad([b, c, f], [a, c, f], [a, e, f], [b, e, f], col, uv)
    this.quad([b, c, g], [b, c, f], [b, e, f], [b, e, g], col, uv)
    this.quad([a, c, f], [a, c, g], [a, e, g], [a, e, f], col, uv)
    this.quad([a, e, g], [b, e, g], [b, e, f], [a, e, f], top)
    if (bottom) this.quad([a, c, f], [b, c, f], [b, c, g], [a, c, g], col)
    return this
  }
  // Sections are [axis coordinate, radii, offsets]. Independent centers allow bent silhouettes.
  loft(rows, col, n = 16, axis = 'y', flat = false, phase = 0) {
    const point = (r, j) => {
      let a = (j * tau) / n + phase,
        x = cos(a) * r[1] + (r[3] || 0),
        z = sin(a) * r[2] + (r[4] || 0)
      if (axis === 'x') return [r[0], z, x]
      if (axis === 'z') return [z, x, r[0]]
      return [x, r[0], z]
    }
    const i = this.p.length / 3
    for (let k = 0; k < rows.length; k++) {
      const row = rows[k]
      for (let j = 0; j < n; j++) {
        if (flat) {
          if (k) this.quad(point(rows[k - 1], j), point(row, j), point(row, j + 1), point(rows[k - 1], j + 1), col)
        } else {
          this.vertex(...point(row, j), col)
          if (k) {
            let a = i + (k - 1) * n + j,
              b = i + (k - 1) * n + ((j + 1) % n)
            this.idx.push(a, a + n, b, b, a + n, b + n)
          }
        }
      }
    }
    for (const k of [0, rows.length - 1]) {
      const start = this.p.length / 3
      for (let j = 0; j < n; j++) this.vertex(...point(rows[k], k ? -j : j), col)
      for (let j = 1; j < n - 1; j++) this.idx.push(start, start + j, start + j + 1)
    }
    return this
  }
  ball(x, y, z, w, h, d, col, n = 16) {
    const rows = [],
      lat = max(4, Math.ceil(n * 0.68))
    for (let k = 0; k <= lat; k++) {
      const a = PI * (k / lat - 0.5),
        r = max(0.002, cos(a))
      rows.push([y + h * sin(a), w * r, d * r, x, z])
    }
    return this.loft(rows, col, n)
  }
  pipe(a, b, r, s, col, n = 6) {
    const A = vec(...a),
      B = vec(...b),
      w = B.clone().sub(A).normalize()
    const u = (abs(w.x) > 0.95 ? vec(0, 1) : vec(1)).cross(w).normalize(),
      v = w.clone().cross(u)
    const i = this.p.length / 3
    for (let k = 0; k < 2; k++) {
      for (let j = 0; j < n; j++) {
        const t = (j * tau) / n,
          rad = k ? s : r
        const p = (k ? B : A)
          .clone()
          .addScaledVector(u, rad * cos(t))
          .addScaledVector(v, rad * sin(t))
        this.vertex(p.x, p.y, p.z, col)
        if (k) {
          const a = i + j,
            b = i + ((j + 1) % n)
          this.idx.push(a, b, a + n, b, b + n, a + n)
        }
      }
    }
    for (let j = 1; j < n - 1; j++) this.idx.push(i, i + j + 1, i + j, i + n, i + n + j, i + n + j + 1)
    return this
  }
  path(points, r, col, n = 5) {
    for (let j = 1; j < points.length; j++) this.pipe(points[j - 1], points[j], r, r, col, n)
    return this
  }
  // A beveled plate facing +Z, outline in counterclockwise order.
  plate(points, z, d, col, bevel = 0.1) {
    let outline = points.map(([x, y]) => new T.Vector2(x, y))
    if (T.ShapeUtils.isClockWise(outline)) outline.reverse()
    const center = outline.reduce((p, q) => p.add(q), new T.Vector2()).multiplyScalar(1 / outline.length)
    const rim = outline.map((p) => p.clone().lerp(center, bevel))
    const l = outline.length
    for (let j = 0; j < l; j++) {
      let k = (j + 1) % l,
        a = outline[j].toArray(),
        b = outline[k].toArray()
      this.quad([...a, z - d], [...b, z - d], [...b, z], [...a, z], col)
      if (bevel)
        this.quad(
          [...a, z],
          [...b, z],
          [...rim[k].toArray(), z + d * 0.44],
          [...rim[j].toArray(), z + d * 0.44],
          col,
        )
    }
    const i = this.p.length / 3
    for (const p of rim) this.vertex(p.x, p.y, z + (bevel ? d * 0.44 : 0), col)
    for (const p of outline) this.vertex(p.x, p.y, z - d, col)
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(outline, []))
      this.idx.push(i + a, i + b, i + c, i + c + l, i + b + l, i + a + l)
    return this
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new T.Uint8BufferAttribute(this.c, 3, true))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
  mount(parent, mat) {
    const obj = new T.Mesh(this.geometry(), mat)
    parent.add(obj)
    return obj
  }
}
