import { Ink, group, vec, smooth, clamp, sin } from './shape.js'

// 从素材 01:29.200 的路面镜头起算，单位为秒。
export const launch = { face: 5.28, legs: 6.12, stop: 6.68, side: 7.64, release: 8.55, ready: 10.2 }
export function carriageHeight(t) {
  // 深井内加速，出井后恒速通过镜头，最后一段减速至零。
  const remaining = Math.max(0, launch.stop - t)
  if (remaining === 0) return 0
  if (remaining < 0.24) return (-68 * remaining ** 2) / 0.48
  if (remaining < 2) return -68 * (remaining - 0.12)
  return -68 * (1.88 + 1.5 * (1 - clamp((t - 1.68) / 3) ** 2))
}

const red = 0xff2917,
  steel = 0x455365,
  dark = 0x101521
function stripes(m, x, y, z, across, count) {
  for (let i = 0; i < count; i++) {
    const u = (i - count / 2) * 2
    const p = (a, b) => (across ? [x + u + a, y, z + b] : [x + b, y, z + u + a])
    m.quad(p(0, -0.83), p(0.94, -0.83), p(1.94, 0.83), p(1, 0.83), red)
    m.quad(p(1, 0.83), p(1.94, 0.83), p(0.94, -0.83), p(0, -0.83), red)
  }
}

export function launchShaft(parent, mats, origin) {
  const gate = group(parent, origin.x, 0, origin.z)
  const wall = new Ink(),
    rim = new Ink(),
    carrier = new Ink()
  const doors = []
  wall.box(0, -243, 0, 60, 2, 58, 0x040510)
  carrier.box(0, -0.63, 0, 56, 2.1, 54, steel)
  for (let j = -12; j <= 12; j++) carrier.box(0, 0.45, j * 2, 55, 0.06, 0.17, dark)
  for (const s of [-1, 1]) {
    rim.box(s * 29, 0.14, 0, 2, 0.7, 56, steel)
    wall.box(s * 29, -121, 0, 2, 242, 56, 0x536f91)
    wall.box(0, -121, s * 28, 58, 242, 2, dark)
    rim.box(s * 29, 0.52, 0, 2, 0.25, 56, dark)
    rim.box(0, 0.52, s * 28, 60, 0.25, 2, dark)
    stripes(rim, s * 29, 0.66, 0, false, 27)
    stripes(rim, 0, 0.66, s * 28, true, 30)
    for (let j = 0; j < 12; j++) {
      const y = -10 - j * 20
      wall.box(0, y, s * 26, 56, 3, 2, steel)
      wall.box(s * 27, y, 0, 2, 1, 54, 0x253450)
      for (const k of [-1, 1]) {
        wall.box(s * 27.6, y, 11 * k, 1, 18.9, 20, 0x375079)
        wall.box(s * 26, y, 16 * k, 2, 20, 3, 0x192634)
        wall.box(s * 24.9, y, 16 * k, 0.25, 16, 0.83, 0xc7faff)
        wall.box(s * 18, y, k * 24, 2, 20, 2, 0x788299)
      }
    }
    const outer = new Ink(),
      inner = new Ink()
    outer.box(0, 0, 0, 27.88, 0.52, 54, 0x253648, 0x37565d)
    for (const x of [-7, 7]) outer.box(x, 0.27, 0, 0.25, 0.04, 54, 0x657a78)
    inner.box(0, 0, 0, 56, 2, 26.92, dark, steel)
    inner.box(0, 1.03, -s * 12, 56, 0.1, 2, dark)
    stripes(inner, 0, 1.1, -s * 12, true, 28)
    for (let j = -2; j <= 2; j++) inner.box(j * 10, 1.04, 0, 1, 0.1, 21, 0x232e40)
    doors.push({ s, outer: outer.mount(gate, mats.lit), inner: inner.mount(gate, mats.lit) })

    // 两侧纵梁、固定爪和限位灯随底座同步上行。
    carrier.box(s * 12, 2, 0, 3, 4, 18, dark)
  }
  const brace = new Ink()
  brace.box(0, 42, 12, 18, 84, 6, dark)
  for (const s of [-1, 1]) {
    brace.box(s * 12, 45, 12, 7, 90, 8, 0x283443, steel)
    brace.box(s * 12, 48, 7.9, 4, 80, 0.3, 0x101421)
    for (let j = 0; j < 6; j++) {
      brace.box(s * 12, 9 + j * 14, 12, 8, 4, 10, steel)
      brace.box(s * 16.1, 9 + j * 14, 12, 0.3, 1, 6, 0xff7431)
    }
    for (const y of [31, 64, 77]) brace.box(s * 13, y, 5, 5, 6, 14, 0x3b4553)
  }
  const shaft = wall.mount(gate, mats.lit)
  rim.mount(gate, mats.lit)
  const lift = carrier.mount(gate, mats.lit)
  const rack = brace.mount(gate, mats.mech)
  return (game) => {
    const t = game.age
    for (const { s, outer, inner } of doors) {
      outer.visible = t < 3.16
      inner.visible = t < 3.94
      outer.position.set(s * (14 + 28 * smooth(0.08, 3.16, t)), 0.34 - 0.57 * smooth(0, 0.28, t), 0)
      inner.position.set(0, -3.5, s * (13.5 + 28 * smooth(1.45, 3.94, t)))
    }
    shaft.visible = t < launch.stop
    lift.position.y = game.height
    rack.visible = t < launch.ready
    rack.position.set(0, game.height - 94 * smooth(8.94, launch.ready, t), 7 * smooth(launch.release, 8.98, t))
  }
}

export function launchCamera(camera, hero, t, portrait, calm) {
  const shot = (x, y, z, aim, fov) => {
    camera.position.set(x, y, z).add(hero.pos)
    camera.up.set(0, 1, 0)
    camera.lookAt(vec(0, aim, 0).add(hero.pos))
    camera.fov = fov
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  if (t < launch.face) {
    const push = smooth(0, launch.face, t)
    shot(0, 89 - 19 * push + portrait * 44, -56 + 20 * push, -5, 49 + portrait * 15)
  } else if (t < launch.legs) {
    shot(1, 9, -37, 10, 43 + portrait * 22)
  } else if (t < launch.stop) {
    shot(38, 8, -12, 13, 45 + portrait * 22)
  } else {
    const shake = calm ? 0 : 1.4 * sin(74 * t) * Math.exp(-6 * (t - launch.stop))
    if (t < launch.side) shot(39, 65 + shake, -49, 82, 39 + portrait * 20)
    else shot(120, 37, -52, 50, 60 + portrait * 14)
  }
}
