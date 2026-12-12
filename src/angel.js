import { route } from './chronology.js'
import * as T from 'three'
import { Ink, vec, group, smooth, sin, cos, clamp, PI, tau, max, sqrt } from './shape.js'

const skin = 0x12463e,
  green = 0x135344,
  dark = 0x081f23,
  black = 0x020309
const bone = 0xe5debf,
  tip = 0xfff3d5,
  ivory = 0xffebda
const down = vec(0, -1, 0)
const sides = [-1, 1]
const profile = (coords, s) => coords.map(([x, y]) => [x * s, y])
function flank(t, s) {
  return t.map(([y, rx, rz, x, z]) => [y, rx, rz, x * s, z])
}

function torso(g, mat) {
  const m = new Ink()
  m.loft(
    [
      [-3, 8.8, 7, 0, -2],
      [1, 10.3, 7, 0, -2],
      [7, 7.7, 6.4, 0, -2.4],
      [12, 7.4, 6.8, 0, -2.1],
      [17, 8.8, 7.8, 0, -0.4],
      [21, 11.5, 9, 0, 0],
      [24, 11, 9, 0, 0],
    ],
    skin,
    28,
  )
  m.loft(
    [
      [14, 6, 8, 0, -0.3],
      [17, 11, 10, 0, -0.3],
      [24, 14, 11.4, 0, 0.3],
      [31, 18.3, 12.7, 0, 1.3],
      [36.5, 22.8, 12, 0, 1.6],
      [43, 24.5, 11.2, 0, 1.5],
      [48.2, 20, 10, 0, 1.1],
      [51, 12, 8.4, 0, 0],
      [53.1, 3, 3, 0, 0],
      [53.55, 0.4, 0.5, 0, 0],
    ],
    dark,
    32,
  )
  m.loft(
    [
      [23, 5.5, 3, 0, -10.5],
      [31, 6.5, 5, 0, -11],
      [42, 8, 6, 0, -9.6],
      [49, 11, 5, 0, -7.6],
      [52, 6.1, 4, 0, -4.6],
      [53.5, 1.9, 2.5, 0, -0.5],
    ],
    skin,
    22,
  )
  for (const s of sides) {
    // A continuous mantle over the back and the high shoulder.
    m.loft(
      flank(
        [
          [32, 6.5, 6, 13.5, 3],
          [35, 12, 10.5, 13.6, 3],
          [39, 14.5, 12.3, 13, 3],
          [44.3, 14.8, 12.4, 14.4, 2.2],
          [47.6, 13.6, 11.6, 14, 1],
          [50.3, 12.3, 10, 12.5, 0.6],
          [52.5, 7.7, 7.8, 10, -0.5],
          [54.1, 3.9, 4, 8.85, -0.7],
          [54.7, 0.64, 0.95, 8, -1],
        ],
        s,
      ),
      skin,
      22,
    )
    m.loft(
      flank(
        [
          [27, 4.3, 3, 14, 3],
          [30, 8, 7, 13.6, 4.6],
          [33, 11.5, 9.5, 13.2, 5.5],
          [35, 11.9, 10.4, 13.6, 5.5],
          [37.7, 10, 9.2, 14, 5.1],
          [40, 8.6, 8.1, 14, 4.65],
        ],
        s,
      ),
      dark,
      24,
    )
    m.loft(
      flank(
        [
          [32.5, 5, 0.65, 12.6, 14.4],
          [33.4, 7.8, 1.34, 13.55, 14.7],
          [35, 9.5, 1.65, 14.35, 14.3],
          [37, 8.4, 2.75, 15.6, 13.5],
          [38.2, 4.7, 1.7, 16.2, 13.7],
        ],
        s,
      ),
      skin,
      18,
    )
    // The slit and small bone ridges above the chest.
    m.loft(
      flank(
        [
          [39, 0.1, 0.15, 15, 14.7],
          [42.8, 3.3, 3.2, 15.75, 14.1],
          [44, 3.5, 3.4, 16, 14],
          [49.3, 0.08, 0.11, 17.3, 14.7],
        ],
        s,
      ),
      bone,
      6,
      'y',
      true,
    )
    m.pipe([s * 14, 35.9, 15.7], [s * 17.6, 34.4, 17.0], 1.1, 0.05, tip, 7)
    m.pipe([s * 13.9, 31.2, 13.85], [s * 16.3, 29.5, 15.5], 1.08, 0.04, bone, 7)
    // Clavicle and hooked shell. Holes have an inset dark center and a raised lip.
    m.loft(
      flank(
        [
          [21, 0.1, 0.13, 32.7, 9.4],
          [26, 1.25, 2.1, 32.2, 9.0],
          [32.5, 2.55, 4.35, 31.5, 8.35],
          [38.9, 5.35, 8, 29.6, 6.65],
          [42.8, 6.53, 10, 28.4, 5.2],
          [46, 6.4, 10.2, 27.5, 4.3],
          [49.1, 5.6, 8.1, 25.2, 3.6],
          [50.5, 4.4, 6, 24.1, 3.2],
          [51.45, 2.2, 3.1, 22.1, 2.8],
          [51.8, 0.25, 0.51, 20.8, 2.7],
        ],
        s,
      ),
      bone,
      24,
    )
    for (const [x, y, z, w, h] of [
      [27.6, 43, 15.1, 2.05, 1.48],
      [31.25, 35, 13.85, 1.25, 1.83],
    ]) {
      m.ball(x * s, y, z, w + 0.39, h + 0.41, 0.68, 0xc2b99d)
      m.ball(x * s, y, z + 0.33, w, h, 0.61, black)
    }
    m.ball(s * 34.35, 41, 5, 0.64, 2.14, 2.78, dark)
    m.ball(s * 28, 42.8, -5, 2.2, 1.9, 0.72, black)
    // Pointed ribs clasp the red core.
    m.loft(
      flank(
        [
          [15, 0.2, 0.22, 12, 1],
          [17, 2.1, 3.8, 11, 3.7],
          [21, 3.1, 6.9, 11.3, 6.35],
          [26, 2.7, 6.2, 13.7, 4.9],
          [32, 0.2, 0.25, 16.4, 2.5],
        ],
        s,
      ),
      bone,
      16,
    )
    m.plate(
      profile(
        [
          [4.7, 24.6],
          [8.95, 25.9],
          [11.3, 30.1],
          [12.6, 25.8],
          [17.25, 28.5],
          [14.1, 23],
          [16.3, 19.5],
          [11.7, 20.75],
          [10.2, 17.5],
          [8.9, 21.8],
          [5.9, 22.9],
        ],
        s,
      ),
      14.9,
      4.35,
      bone,
      0.19,
    )
    m.pipe([s * 10.8, 24, 14.6], [s * 4.45, 24.1, 19.8], 2, 0.05, tip, 8)
    m.pipe([s * 11.7, 20.7, 12.9], [s * 6.1, 17.6, 17], 1.95, 0.1, bone, 8)
    m.pipe([s * 8.3, 3.55, 1.4], [s * 7.4, 12.9, 1.65], 1.31, 0.12, dark, 10)
    for (let k = 0; k < 3; k++)
      m.pipe([s * 3.6, 27 + k * 4, -14.5], [s * (8.7 + k * 1.3), 29 + k * 4, -11.9], 1.1, 0.2, green)
  }
  for (let i = 0; i < 5; i++) m.ball(0, 25 + i * 4.55, -14.65 + (i < 1 ? 1.3 : 0), 1.75, 2.47, 1.45, dark)
  m.mount(g, mat)
}
function mask(g, mat) {
  const m = new Ink()
  m.ball(0, 0, -1.3, 6.25, 6.1, 4.2, black, 24)
  m.loft(
    [
      [-5.6, 1.3, 1.5, 0, 2],
      [-4.7, 3.5, 2.8, 0, 1.45],
      [-3, 5, 3.96, 0, 0.94],
      [0, 5.92, 4.65, 0, 0.74],
      [2.7, 5.28, 4.24, 0, 0.48],
      [4.8, 3.65, 3.1, 0, 0.45],
      [5.9, 1.34, 1.54, 0, 0.44],
      [6.05, 0.5, 0.7, 0, 0.5],
    ],
    ivory,
    32,
  )
  for (const s of sides) {
    m.ball(s * 3.3, 0.3, 4.46, 1.11, 1.22, 0.55, black, 18)
    m.ball(s * 3.28, 0.35, 4.94, 0.48, 0.51, 0.076, 0x210e13, 14)
  }
  m.loft(
    [
      [-17.9, 0.06, 0.06, 0, 8.95],
      [-10, 1.18, 1.31, 0, 6.35],
      [-4.1, 1.87, 2.04, 0, 4.27],
      [-2.25, 2.6, 1.27, 0, 4.26],
      [-1.2, 1.2, 0.43, 0, 5.02],
    ],
    ivory,
    6,
    'y',
    true,
    PI / 2,
  )
  m.mount(g, mat)
}
function arm(g, s, mat) {
  let upper = group(g, s * 26.5, 38.8, 3.4)
  const a = new Ink()
  a.loft(
    [
      [-29, 1.47, 1.47],
      [-27, 1.97, 1.89],
      [-24, 1.64, 1.52],
      [-14.8, 2.01, 2.23],
      [-9, 2.69, 3.18],
      [-3.3, 3.54, 4.87],
      [1.2, 3.7, 4.05],
      [4.6, 1.6, 1.7],
    ],
    skin,
    18,
  )
  a.ball(0, -27.6, -0.84, 1.98, 2.13, 2.09, dark)
  a.mount(upper, mat)
  const fore = group(upper, 0, -27.5, 0)
  const b = new Ink()
  b.loft(
    [
      [-26.3, 1.43, 1.61],
      [-24, 1.88, 1.67],
      [-17, 2.34, 2.23],
      [-11.7, 3.15, 3.47, 0, -0.2],
      [-9.3, 3.19, 3.31, 0, -0.22],
      [-6.2, 2.65, 2.51],
      [-1.7, 1.72, 1.77],
      [0.5, 1.73, 1.78],
    ],
    skin,
    16,
  )
  b.loft(
    flank(
      [
        [-20, 0.02, 0.02, 1.75, -0.3],
        [-12, 0.82, 1.66, 2.53, -0.43],
        [-7.3, 1.14, 1.65, 2.73, -1.06],
        [-1, 0.24, 0.64, 2.3, -1.22],
        [5.65, 0.04, 0.14, 2.31, -1.95],
      ],
      s,
    ),
    green,
    7,
    'y',
    true,
  )
  b.mount(fore, mat)
  const palm = group(fore, 0, -25.65, 0),
    c = new Ink()
  c.loft(
    [
      [-5.5, 1.5, 2.5],
      [-3.4, 1.8, 3.05],
      [-1, 1.62, 2.1],
      [0.2, 1.51, 1.58],
    ],
    dark,
    14,
  )
  for (let k = -1; k <= 1; k++) {
    const z = k * 2.06
    c.loft(
      flank(
        [
          [-10.27 + Math.abs(k), 0.085, 0.076, -2.3, z],
          [-9.67 + Math.abs(k), 0.45, 0.49, -1.24, z * 1.16],
          [-7.95 + 0.62 * Math.abs(k), 0.81, 0.8, 0.28, z * 1.17],
          [-5.2, 0.98, 0.91, 0.46, z],
          [-3.1, 0.84, 0.88, 0.51, z * 0.85],
        ],
        s,
      ),
      skin,
      10,
    )
  }
  c.loft(
    flank(
      [
        [-7.05, 0.12, 0.1, -3.63, 1.6],
        [-5.53, 0.65, 0.67, -3.2, 2.38],
        [-3.5, 1.01, 1.02, -2.6, 2.23],
        [-1.16, 0.71, 0.72, -0.71, 1.23],
      ],
      s,
    ),
    skin,
    10,
  )
  c.mount(palm, mat)
  return { upper, fore, palm }
}
function leg(root, s, mat) {
  const hip = group(root, s * 7.5, 0, 0),
    a = new Ink()
  a.loft(
    flank(
      [
        [-27, 2.73, 2.95, 0, 0],
        [-24.4, 3.65, 3.75, 0, 0],
        [-19.4, 4.18, 4.2, 0.16, -0.18],
        [-13, 5.11, 5.66, 0.35, -0.31],
        [-7.1, 6.35, 7.21, 0.71, -0.63],
        [0.55, 6.65, 7.61, 0.54, -0.64],
        [4.1, 5.67, 5.6, -0.85, -1.1],
        [6.7, 2.57, 3, -0.93, -1.7],
        [7.2, 0.4, 0.5, -0.82, -2],
      ],
      s,
    ),
    skin,
    22,
  )
  for (let i = 0; i < 3; i++) {
    a.loft(
      flank(
        [
          [-10.3 + 1.94 * i, 0.08, 0.08, 3.41, 3.8],
          [-6.76 + 1.8 * i, 1.11, 0.91, 2.65, 5.58],
          [-4.75 + i * 1.52, 1.79, 1.14, 1.89, 5.92],
          [-3.15 + 1.84 * i, 1.35, 1.04, 0.15, 6.36],
          [-2 + i * 1.87, 0.12, 0.11, -2.82, 6.45],
        ],
        s,
      ),
      bone,
      9,
    )
  }
  a.ball(0, -25.7, 0.75, 3.44, 3.86, 3.9, dark)
  a.mount(hip, mat)
  const shin = group(hip, 0, -26, 0),
    b = new Ink()
  b.loft(
    [
      [-24, 2.54, 2.77, 0, 0],
      [-21, 2.26, 2.05, 0, -0.39],
      [-16, 2.47, 2.83, 0, -0.71],
      [-9.8, 3.69, 4.57, 0, -1.56],
      [-6.15, 3.51, 4.19, 0, -1.37],
      [-2.21, 2.75, 2.89, 0, -0.8],
      [0.5, 2.79, 2.6, 0, 0],
    ],
    skin,
    18,
  )
  b.loft(
    [
      [-6, 0.26, 0.4, 0, 1.25],
      [-0.7, 2.78, 2, 0, 2.6],
      [2.17, 1.39, 1.46, 0, 3.24],
      [3.9, 0.1, 0.1, 0, 3.61],
    ],
    green,
    9,
  )
  b.mount(shin, mat)
  const foot = group(shin, 0, -24, 0),
    c = new Ink()
  c.loft(
    [
      [-3.3, 3.9, 8.4, 0, 2.4],
      [-2.27, 4.41, 8.79, 0, 2.43],
      [0.12, 3.55, 6.1, 0, 1.17],
      [2.78, 2.65, 3.2, 0, 0],
      [4.27, 1.71, 2, 0, 0],
    ],
    dark,
    18,
  )
  c.loft(
    [
      [-3.25, 4, 8.52, 0, 2.53],
      [-2.31, 4.47, 9.27, 0, 2.9],
      [-1.1, 4.06, 6.61, 0, 5.71],
      [0.27, 2.55, 2.88, 0, 7.2],
    ],
    bone,
    16,
  )
  c.mount(foot, mat)
  return { hip, shin, foot }
}
export const footfalls = [
  -24.4, -20.8, -17.42, -14.03, -10.66, -7.28, -3.71, 2.55, 6.25, 9.95, 13.65, 17.35, 39, 42.26, 44.4, 46.32,
  48.25, 83.3, 87, 90.7, 94.4, 98.1, 101.8, 105.5, 109.2, 112.9, 116.6,
]
export const motion = route

export function createAngel({ scene, mats, uni }) {
  const root = group(scene),
    body = group(root),
    face = group(body, 0, 40.6, 15.52)
  torso(body, mats.body)
  mask(face, mats.body)
  const newFace = group(body, 0, 40.6, 15.57)
  mask(newFace, mats.body)
  const eyes = new Ink()
  for (const s of [-1, 1]) eyes.ball(s * 3.3, 0.3, 5.02, 0.93, 1.08, 0.37, 0xfff8d2)
  const gaze = eyes.mount(newFace, mats.lit)
  const core = new Ink().ball(0, 0, 0, 8.53, 8.53, 8.53, 0xff2030, 40).mount(body, mats.core)
  core.position.set(0, 22.7, 12.45)
  const hip = new Ink()
  hip.ball(0, -1.1, -1, 10.95, 7.55, 7.6, skin, 22)
  hip.loft(
    [
      [-8.9, 0.52, 0.49, 0, 1.19],
      [-5.4, 4.25, 3.96, 0, 2.74],
      [-0.99, 5.36, 5.61, 0, 2.67],
      [3.48, 4.1, 4.1, 0, 1.6],
    ],
    dark,
    18,
  )
  hip.mount(root, mats.body)
  const limbs = sides.map((s) => ({ s, ...arm(body, s, mats.body), ...leg(root, s, mats.body) }))
  const hand = limbs[0].palm
  function update(t, ambient, combat = null) {
    let { z, lift, phase, step, sea, leap } = motion(t)
    const enemy = combat?.boss
    const act = enemy?.action,
      kind = act?.kind
    const progress = act?.progress || 0
    const weight = act
      ? smooth(0.07, 0.79, progress) *
        (1 - smooth(act.wind + act.spec.hold * 0.25, act.wind + act.spec.hold + 0.5, act.age))
      : 0
    const collapse = kind === 'final' ? (act.spent ? 1 : 0) : 0
    root.visible = !collapse && combat?.round !== 'won' && !(combat?.round === 'lost' && enemy.hp <= 0)
    if (enemy) {
      z = enemy.pos.z
      phase = enemy.stride
      step = enemy.pace
      leap = combat.leap
      lift = leap * 75
    }
    const raise = smooth(26, 28.6, t) - smooth(32.4, 35.7, t)
    const hit = (smooth(16, 17, t) - smooth(22, 24, t)) * 0.66 + (smooth(38.6, 39.5, t) - smooth(40, 42, t)) * 0.47
    const fly = leap
    const bend =
      (enemy
        ? (kind === 'leap' ? Math.sin(PI * clamp(progress / 0.17)) : 0) +
          enemy.blink * 0.26 +
          clamp(enemy.stun) * 0.37 +
          (kind === 'heal' ? weight * 0.84 : 0)
        : 0) +
      smooth(34.71, 35.46, t) -
      smooth(35.46, 36.26, t) +
      0.74 * (smooth(38.19, 39, t) - smooth(39, 40.14, t)) +
      0.85 * (smooth(51, 51.9, t) - smooth(55.48, 58.46, t))
    const regrown = smooth(55.7, 58.64, t)
    face.position.set(-6.6 * regrown, 40.6 + regrown, 15.52 - regrown * 1.61)
    face.scale.setScalar(1 - 0.29 * regrown)
    newFace.visible = regrown > 0
    newFace.scale.setScalar(0.04 + 0.96 * regrown)
    newFace.position.set(1.63 * regrown, 40.61, 14.41 + 3.3 * regrown)
    gaze.visible = t >= 65.23 && t < 66.65
    newFace.rotation.x = 0.065 + 0.08 * sin(t * 0.62)
    newFace.rotation.y = -0.24 + 0.15 * sin(t * 0.39)
    const sweep = smooth(85.72, 87.65, t) - smooth(89.03, 91.53, t)
    const strike = smooth(97, 98.87, t) - smooth(100.22, 102.68, t)
    const shoulderReach = smooth(106, 108.8, t) - smooth(109.9, 112.86, t)
    const breath = sin(ambient * 1.83 + t * 1.78)
    root.position.set(
      sin(phase) * 1.4 * step,
      lift + 48 + cos(phase * 2) * 0.97 * step - 11 * bend + fly * sin(t * 1.06) * 2,
      z,
    )
    root.rotation.y =
      -0.34 +
      0.115 * sin(phase) * step +
      0.31 * fly * sin(t * 0.43) -
      raise * 0.65 +
      0.28 * smooth(69, 77, t) +
      0.48 * sweep -
      0.5 * strike -
      0.58 * shoulderReach
    root.rotation.x = sea * (1.395 + 0.06 * sin(t * 1.37))
    root.rotation.order = 'YXZ'
    root.rotation.y += sea * (0.21 + 0.11 * sin(t * 0.74)) + 0.81 * (1 - smooth(-23, -12, t)) * (1 - sea)
    body.rotation.set(
      0.143 +
        breath * 0.022 +
        step * 0.035 * cos(phase) -
        hit * 0.33 +
        fly * 0.65 +
        bend * 0.37 +
        0.13 * sweep +
        0.26 * strike,
      -0.065 + 0.095 * sin(phase + 0.55) * step - raise * 0.47,
      -0.08 + 0.049 * cos(phase) * step + 0.22 * hit + 0.055 * fly * sin(t * 0.86),
    )
    face.rotation.set(
      0.07 - 0.14 * sea + sin(t * 0.87 + ambient * 0.6) * 0.062 - 0.78 * fly - 0.29 * bend,
      -0.18 + 0.096 * sin(t * 0.6 + 0.6) - raise * 0.38,
      0.055 * cos(t * 1.47),
    )
    core.scale.setScalar(1 + 0.016 * breath + 0.066 * raise)
    if (enemy) {
      root.position.x += enemy.pos.x
      root.rotation.y = enemy.yaw
      body.rotation.x += weight * (kind === 'cross' ? -0.26 : kind === 'grab' ? 0.174 : 0) - enemy.blink * 0.33
      body.rotation.y += kind === 'lance' ? weight * act.side * 0.23 : 0
      body.rotation.z += enemy.blink * 0.18
      newFace.rotation.y = 0.04 * sin(t * 1.64)
      gaze.visible = kind === 'cross' || kind === 'final' || (enemy.phase === 2 && enemy.blink > 0.27)
      core.scale.setScalar((kind === 'final' ? 1 + 0.46 * progress : 1) + 0.03 * sin(t * 4))
    }
    for (const { s, hip, shin, foot, upper, fore, palm } of limbs) {
      const angle = phase + (s === 1 ? PI : 0)
      const u = (((angle / tau) % 1) + 1) % 1
      const ahead = u < 0.5 ? 1 - u * 4 : -cos((u - 0.5) * tau)
      const up = u > 0.5 ? sin((u - 0.5) * tau) ** 2 : 0
      let ankle = vec(
        s * (9.65 + 2.5 * (1 - step)),
        3.25 - root.position.y + lift + step * up * 6.3,
        step * ahead * 8.88 + s * 4.34 * (1 - step) - 1.6,
      )
      ankle.lerp(vec(s * 4.6, -40 + 4 * s, -19 + s * 3.2), fly)
      ankle.lerp(vec(s * 4.9, -46, 6.7 * s * sin(t * 2.09)), sea)
      const len = clamp(ankle.length(), 8, 49.96)
      const axis = ankle.normalize()
      const plane = vec(s * 0.38, 0, 1)
      plane.addScaledVector(axis, -plane.dot(axis)).normalize()
      const along = (26 * 26 - 24 * 24 + len * len) / (2 * len)
      const knee = axis
        .clone()
        .multiplyScalar(along)
        .addScaledVector(plane, sqrt(max(0, 26 ** 2 - along ** 2)))
      const lower = axis.multiplyScalar(len).sub(knee)
      hip.quaternion.setFromUnitVectors(down, knee.normalize())
      const q = new T.Quaternion().setFromUnitVectors(down, lower.normalize())
      shin.quaternion.copy(hip.quaternion).invert().multiply(q)
      foot.quaternion
        .copy(q)
        .invert()
        .multiply(new T.Quaternion().setFromEuler(new T.Euler(0.25 * up * step + fly * 1.19, s * 0.18, 0)))

      const reach = s === -1 ? raise + shoulderReach : 0
      const smash = s === -1 ? strike : sweep
      const upperDir = vec(
        s * (0.177 + 0.065 * sin(phase) * step + 0.12 * hit + 0.53 * fly),
        -1 + fly * 0.46,
        -0.106 - ahead * 0.38 * step - hit * 0.24 - fly * 0.76,
      )
      upperDir.lerp(vec(s * (0.18 + 0.13 * cos(t * 1.5)), -1, -0.03), sea)
      upperDir
        .normalize()
        .lerp(vec(-0.38, 0.09, 0.925), reach)
        .lerp(vec(0.54 * s, -0.48, 0.83), smash)
        .normalize()
      if (act) {
        if (kind === 'lance' && s === act.side) upperDir.lerp(vec(-s * 0.25, -0.01, 1), weight)
        if (kind === 'grab' || kind === 'final') upperDir.lerp(vec(s * 0.21, -0.12, 1), weight)
        if (kind === 'shield' || kind === 'heal' || kind === 'cross')
          upperDir.lerp(vec(s * 0.87, -0.31, 0.43), weight)
        upperDir.normalize()
      }
      upper.quaternion.setFromUnitVectors(down, upperDir)
      const lowerDir = vec(
        s * (0.06 + 0.04 * sin(phase + 0.3) + 0.69 * fly),
        -1 + 0.67 * fly,
        0.27 - ahead * 0.33 * step + 0.17 * hit - 1.22 * fly,
      )
      lowerDir.lerp(vec(s * 0.28, -1, -0.03 + 0.19 * sin(t * 1.3)), sea)
      lowerDir
        .normalize()
        .lerp(vec(-0.38, 0.09, 0.925), reach)
        .lerp(vec(0.2 * s, -0.91, 0.56), smash)
        .normalize()
      if (act) {
        if (kind === 'lance' && s === act.side) lowerDir.lerp(vec(-s * 0.33, 0.11, 0.96), weight)
        if (kind === 'grab' || kind === 'final') lowerDir.lerp(vec(-s * 0.88, 0.18, 0.55), weight)
        if (kind === 'shield' || kind === 'heal' || kind === 'cross')
          lowerDir.lerp(vec(-s * 0.24, 0.66, 0.61), weight)
        lowerDir.normalize()
      }
      fore.quaternion
        .copy(upper.quaternion)
        .invert()
        .multiply(new T.Quaternion().setFromUnitVectors(down, lowerDir))
      palm.rotation.set(0.06 - 0.14 * step * up, 0.23 * s + 0.16 * sin(t * 0.7), -0.12 * s * (1 - reach))
    }
    core.getWorldPosition(uni.anchor.value)
    return { root, hand, body, z, lift, fly }
  }
  return { update, root, hand, body, core, limbs, newFace, gaze }
}
