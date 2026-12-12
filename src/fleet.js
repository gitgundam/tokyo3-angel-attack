import * as T from 'three'
import { vec, Ink, PI, tau, sin, cos, smooth, mix, abs } from './shape.js'
import { motion } from './angel.js'

const white = 0xe1e1d9,
  gray = 0xb0b3b1,
  steel = 0x747990,
  ink = 0x20283b,
  red = 0xe23824,
  orange = 0xffac38
const sides = [-1, 1]
function airframe(detail) {
  const g = new Ink()
  const hull = (rows, c, n = 8) => g.loft(rows, c, n, 'z', true, PI / n)
  hull(
    [
      [-8.1, 0.66, 0.86, 0.5, 0],
      [-5.2, 1.15, 1.39, 0.54, 0],
      [-3.7, 1.6, 2, 0.25, 0],
      [-0.9, 2.41, 2.55, -0.16, 0],
      [3.65, 2.6, 2.31, -0.16, 0],
      [5.2, 2.2, 1.65, -0.08, 0],
      [5.75, 1.28, 1.12, 0.0, 0],
    ],
    gray,
  )
  hull(
    [
      [-7.6, 0.48, 1.19, 0.92, 0],
      [-4, 0.88, 1.73, 1.12, 0],
      [2.5, 0.93, 2.12, 1.31, 0],
      [4.2, 1.24, 1.86, 1.41, 0],
    ],
    white,
  )
  hull(
    [
      [-3.9, 0.38, 1.01, -1.86, 0],
      [0.6, 0.67, 1.43, -2.23, 0],
      [4.42, 0.39, 1.4, -2.22, 0],
    ],
    steel,
  )
  for (let s of sides) {
    const y = s * 1.53
    hull(
      [
        [3.15, 1.1, 1.54, y, 0],
        [5.12, 1.21, 1.62, y, 0],
        [6.71, 1.12, 1.36, y - 0.09, 0],
        [7.35, 0.82, 0.93, y - 0.19, 0],
      ],
      white,
    )
    hull(
      [
        [5.47, 1.07, 1.5, y, 0],
        [6.66, 1.06, 1.45, y, 0],
        [7.48, 0.78, 0.9, y - 0.1, 0],
      ],
      ink,
    )
    hull(
      [
        [7.43, 0.64, 0.82, y - 0.1, 0],
        [7.57, 0.54, 0.71, y - 0.1, 0],
      ],
      s === 1 ? 0x75432b : orange,
    )
    g.pipe([0, y - 0.69, 7.6], [0, y + 0.55, 7.6], 0.066, 0.059, gray)
    for (let side of sides) {
      g.pipe([side * 0.71, y + 0.68, 7.49], [side * 1.21, y + 0.82, 6.15], 0.095, 0.082, white)
      g.pipe([side * 0.69, y + 0.54, 7.49], [side * 0.9, y + 0.36, 7.5], 0.077, 0.086, gray)
    }
    g.box(s * 4.85, 0.71, 0.06, 6.75, 0.53, 2.91, gray, white)
    g.box(s * 5.34, 0.67, 1.54, 5.71, 0.41, 0.28, red)
    g.box(s * 4.88, 0.75, -1.54, 6.53, 0.32, 0.31, steel)
    g.box(s * 3.28, 0.76, -6.48, 5.06, 0.34, 2.55, gray, white)
    g.box(s * 5.92, 0.81, -6.63, 0.24, 0.49, 2.6, red)
    // Tall wingtip pods, with separate end caps, service panels and vents.
    const x = s * 8
    const pod = (rows, c) =>
      g.loft(
        rows.map(([y, w, d, z]) => [y, w, d, x, z]),
        c,
        8,
        'y',
        true,
        PI / 8,
      )
    pod(
      [
        [-5.1, 0.76, 1.76, 0.42],
        [-4.5, 1.12, 2.39, 0.3],
        [-3.4, 1.23, 2.94, 0.24],
        [-0.42, 1.56, 3.53, 0.1],
        [1.86, 1.33, 3.02, 0.05],
        [4.5, 0.83, 1.85, -0.77],
        [5.34, 0.5, 1.23, -1.27],
      ],
      white,
    )
    pod(
      [
        [-5.14, 0.97, 2.18, 0.34],
        [-4.23, 1.18, 2.56, 0.23],
      ],
      red,
    )
    pod(
      [
        [-5.62, 0.74, 1.62, 0.46],
        [-5.04, 0.92, 1.98, 0.4],
      ],
      ink,
    )
    pod(
      [
        [3.68, 1.04, 2.27, -0.51],
        [5.7, 0.47, 1.28, -1.5],
      ],
      ink,
    )
    pod(
      [
        [-0.45, 1.59, 3.56, 0.06],
        [-0.32, 1.58, 3.55, 0.06],
      ],
      steel,
    )
    pod(
      [
        [1.68, 1.41, 3.16, 0.03],
        [1.78, 1.4, 3.16, 0.03],
      ],
      steel,
    )
    g.box(x, 0.13, 3.27, 1.37, 1.68, 0.33, steel)
    g.box(x, 0.15, 3.459, 0.95, 1.23, 0.11, ink)
    g.box(x, 5.74, -1.99, 0.54, 0.22, 0.75, s === 1 ? 0x72fff5 : 0xff392a)
    g.box(x, 0.23, -3.17, 1.43, 1.82, 0.54, ink)
    g.box(x, 0.23, -3.47, 1.18, 1.41, 0.12, orange)
    g.box(x, 0.23, -3.55, 0.91, 1.04, 0.09, 0xffffc2)
    g.box(s * 5.1, 1.31, -6.35, 0.63, 1.27, 1.21, gray)
    g.loft(
      [
        [-1.12, 0.21, 0.56, 5.37 * s, -7.35],
        [0.78, 0.4, 1.72, 5.31 * s, -6.6],
        [3.52, 0.18, 0.72, 5.12 * s, -7.53],
      ],
      white,
      6,
      'y',
      true,
    )
    g.box(s * 5.12, 3.38, -7.58, 0.29, 0.31, 1.55, red)
    g.box(s * 4.65, -0.11, -0.3, 1.89, 1.56, 1.9, steel)
    for (const a of [3.83, 5.59]) {
      const X = s * a
      hull(
        [
          [-2.53, 0.54, 0.55, -1.17, X],
          [-1.75, 0.78, 0.78, -1.17, X],
          [1.54, 0.78, 0.78, -1.17, X],
        ],
        steel,
        10,
      )
      hull(
        [
          [1.56, 0.79, 0.79, -1.17, X],
          [1.8, 0.78, 0.78, -1.17, X],
        ],
        ink,
        10,
      )
      if (detail)
        for (let k = 0; k < 7; k++) {
          const p = (tau * k) / 7
          g.ball(X + 0.48 * cos(p), -1.17 + 0.48 * sin(p), 1.815, 0.158, 0.158, 0.04, 0x090f14, 6)
        }
    }
    if (detail) {
      for (let j = 0; j < 5; j++) {
        g.box(x, 0.78 - j * 0.32, 3.58, 0.89, 0.088, 0.05, gray)
        g.box(x, -1.82 - j * 0.32, -2.86 + j * 0.11, 1.06, 0.091, 0.16, ink)
        g.box(x + 1.39 * s, 0.1 + j * 0.25, -0.83, 0.13, 0.085, 1.34, ink)
      }
      for (let j = 0; j < 4; j++) {
        g.box(x, -1.57 - j * 0.32, 3.11 - j * 0.137, 1.09, 0.086, 0.16, ink)
        g.box(x, 2.01 + j * 0.19, -2.82 + j * 0.04, 0.86, 0.064, 0.31, ink)
        g.box((3.65 + j * 0.84) * s, 1, 0.03, 0.047, 0.09, 2.81, steel)
      }
      for (let k = 0; k < 2; k++) {
        const z = 3.68 - k * 1.53
        g.pipe([s * 1.7, 0.76, z], [s * 2.36, 0.76, z], 0.73, 0.72, steel, 14)
        g.pipe([s * 2.35, 0.76, z], [s * 2.48, 0.76, z], 0.63, 0.55, white, 14)
      }
      g.box(s * 1.78, -1.01, 3.18, 0.69, 0.7, 0.68, ink)
      g.pipe([s * 0.8, 0.0, 6.13], [s * 0.8, 0.0, 8.66], 0.09, 0.045, steel)
      g.box(s * 1.49, -0.21, -4.39, 0.11, 0.15, 2.7, red)
      g.box(s * 1.35, 1.02, -4.4, 0.14, 0.61, 1.21, ink)
      for (let j = 0; j < 3; j++) g.box(s * 1.43, 1.02, -4.8 + 0.37 * j, 0.12, 0.49, 0.075, white)
      g.box(s * 0.24, 1.53, -7.96, 0.16, 0.16, 3.4, ink)
    }
  }
  g.loft(
    [
      [1.49, 0.36, 2.29, 0, -4.51],
      [3.28, 0.24, 1.52, 0, -5.33],
      [4.7, 0.16, 0.86, 0, -6.4],
    ],
    gray,
    6,
    'y',
    true,
  )
  g.box(0, 4.66, -6.42, 0.26, 0.34, 1.56, ink)
  g.pipe([0, 2, -3], [0, 4.2, -3.86], 0.08, 0.04, ink)
  return g.geometry()
}

// A ribbon follows a time-parameterized flight path and can be reconstructed after any seek.
export class Wake {
  constructor(parent, color, segments = 36, alpha = 0.7) {
    this.n = segments
    this.alpha = alpha
    const geometry = new T.BufferGeometry()
    this.xyz = new T.BufferAttribute(new Float32Array(6 * (segments + 1)), 3).setUsage(T.DynamicDrawUsage)
    const uv = [],
      idx = []
    for (let i = 0; i <= segments; i++) {
      const k = i * 2
      uv.push(0, i / segments, 1, i / segments)
      if (i) idx.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
    geometry.setAttribute('position', this.xyz)
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geometry.setIndex(idx)
    this.mat = new T.ShaderMaterial({
      uniforms: {
        col: { value: vec((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255) },
        opacity: { value: alpha },
      },
      vertexShader:
        'varying vec2 vUv;void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv;uniform vec3 col;uniform float opacity;
        void main(){float f=1.-abs(vUv.x*2.-1.); gl_FragColor=vec4(col,opacity*pow(f,.54)*(1.-smoothstep(.28,1.,vUv.y)));}`,
      depthWrite: false,
      transparent: true,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
    this.obj = new T.Mesh(geometry, this.mat)
    this.obj.frustumCulled = false
    parent.add(this.obj)
  }
  update(camera, fn, width, opacity = this.alpha) {
    const prev = vec(),
      side = vec(),
      p = vec(),
      eye = vec()
    this.mat.uniforms.opacity.value = opacity
    this.obj.visible = opacity > 0.001
    if (!this.obj.visible) return
    for (let i = 0; i <= this.n; i++) {
      let v = i / this.n
      p.copy(fn(v))
      if (i === 0) prev.copy(fn(-1 / this.n))
      side.copy(p).sub(prev).cross(eye.copy(camera.position).sub(p)).normalize()
      side.multiplyScalar(width * (0.77 + v * 1.6))
      this.xyz.setXYZ(i * 2, p.x + side.x, p.y + side.y, p.z + side.z)
      this.xyz.setXYZ(i * 2 + 1, p.x - side.x, p.y - side.y, p.z - side.z)
      prev.copy(p)
    }
    this.xyz.needsUpdate = true
  }
}
export function aircraftPosition(i, t) {
  const { z, lift } = motion(t),
    p = vec()
  const a = t * 0.22 + i * 1.539
  let x = (86 + i * 3) * cos(a),
    y = 63 + sin(t * 0.27 + i * 1.8) * 18,
    l = 81 * sin(a)
  if (i === 0) {
    x = -42 - 21 * smooth(0, 6, t) + sin(t * 0.35) * 29
    y = 54 + sin(t * 0.29) * 10 + 8 * smooth(1, 8, t)
    l = 71 + sin(t * 0.4) * 11
  } else if (i === 1) {
    x = 44 + sin(t * 0.56) * 21
    y = 78 + 12 * sin(t * 0.36)
    l = 38 + 31 * sin(t * 0.29)
  } else if (i === 2) {
    x = -36 + sin(t * 0.53) * 27
    y = 95 + 15 * sin(t * 0.25)
    l = -51 + 77 * sin(t * 0.23)
  } else if (i === 3) {
    x = -26 + 42 * sin(t * 0.29)
    y = 76 + 16 * cos(t * 0.31)
    l = -166 + 224 * smooth(0, 11, t)
  } else if (i === 4) {
    x = 126 - 38 * sin(t * 0.43)
    y = 104 + 12 * cos(t * 0.4)
    l = -79 + 59 * sin(t * 0.25)
  } else if (i === 5) {
    x = -114 + 24 * sin(t * 0.62)
    y = 74 + sin(t * 0.55) * 13
    l = -76 + 134 * smooth(1, 9, t)
  }
  if (i === 6) {
    const approach = smooth(0, 6, t)
    x = mix(-30 - 6 * t, x, approach)
    y = mix(76 + 3 * t, y, approach)
    l = mix(54 + 4 * t, l, approach)
  }
  if (i === 1) {
    const target = smooth(23, 28, t)
    x = mix(x, -112 + (t - 30) * 4, target)
    y = mix(y, 90 + sin((t - 30) * 0.7) * 3, target)
    l = mix(l, -38 + (t - 30) * 2, target)
    const crash = smooth(30, 35.03, t)
    x = mix(x, -6.8, crash)
    y = mix(y, 3.69, crash)
    l = mix(l, 138 - z, crash)
  }
  const chase = smooth(41, 51, t)
  x = mix(x, (-1) ** i * (47 + i * 10) + sin(t * 0.77 + i) * 19, chase)
  y = mix(y, 44 + 11 * i + 20 * sin(t * 0.47 + 2 * i), chase)
  l = mix(l, -85 + 29 * i + 61 * sin(t * 0.33 + i), chase)
  // The combat flight joins at the foothills, then withdraws from the valley.
  const scatter = smooth(45, 51, t)
  const intercept = 1 - smooth(-21, -8, t)
  const azimuth = (i * tau) / 7 + 0.38
  const radius = 365 * intercept + scatter * (489 + Math.max(0, t - 51) * 26)
  x += radius * cos(azimuth)
  l += radius * sin(azimuth)
  y += radius * 0.24
  return p.set(x, y + Math.max(0, lift), z + l)
}

export function createFleet({ scene, mats, camera }) {
  const detailed = airframe(true),
    simple = airframe(false)
  const craft = Array.from({ length: 7 }, (_, i) => {
    const obj = new T.Mesh(i < 3 ? detailed : simple, mats.craft)
    obj.scale.setScalar([1.09, 0.89, 0.77, 0.65, 0.67, 0.74, 0.6][i])
    scene.add(obj)
    const wakes = sides.map(() => new Wake(scene, 0xe7f8ff, 36))
    return { obj, wakes }
  })
  function update(t) {
    const { z, lift } = motion(t)
    craft.forEach(({ obj }, i) => {
      const p = aircraftPosition(i, t)
      obj.position.copy(p)
      obj.visible = t >= -21 && t < 53 && (i !== 1 || t < 35.03)
      const heading = vec(0, 73 + lift, z).sub(p)
      const flyout = smooth(45, 48.5, t)
      const a = (i * tau) / 7 + 0.38
      heading.normalize().lerp(vec(Math.cos(a), 0.25, Math.sin(a)), flyout)
      const crash = i === 1 ? smooth(30, 35, t) : 0
      obj.rotation.order = 'YXZ'
      obj.rotation.y =
        Math.atan2(heading.x, heading.z) +
        0.18 * sin(t * 0.5 + i) +
        crash * 5 +
        (i === 0 ? 0.22 * (1 - smooth(0, 4, t)) : 0)
      obj.rotation.x = -Math.atan2(heading.y, Math.hypot(heading.z, heading.x)) + 0.05 * cos(i + t * 2.9) + crash
      obj.rotation.z = 0.16 * sin(t * 1.5 + i) + 0.51 * cos(t * 0.51 + i * 5.2) - crash * 10
    })
  }
  function trails(t) {
    const chase = smooth(42, 49, t) - smooth(64, 72, t)
    craft.forEach(({ obj, wakes }, i) => {
      const p = obj.position
      const f = vec(0, 0, -1).applyQuaternion(obj.quaternion)
      const right = vec(1).applyQuaternion(obj.quaternion)
      const curve = sin(t * 0.51 + 1.5 * i + 0.7)
      for (let j = 0; j < 2; j++)
        wakes[j].update(
          camera,
          (v) => {
            const k = v * 130
            return p
              .clone()
              .addScaledVector(right, (j ? 1 : -1) * 8 * obj.scale.x + k * v * curve * 0.65)
              .addScaledVector(f, 3 * obj.scale.x + k)
              .add(vec(0, v * v * (38 + 25 * cos(i + t * 0.58)), 0))
          },
          0.32 + 0.46 * chase,
          obj.visible ? 0.32 + 0.18 * chase : 0,
        )
    })
  }
  return { craft, update, trails }
}
