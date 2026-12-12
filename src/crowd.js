import * as T from 'three'
import { Ink, vec, group, rng, PI, cos, sin, abs, tau, smooth, min, max } from './shape.js'

const next = rng(31)
const skin = 0xe8b58e
function pedestrian(scene, mats, style) {
  const root = group(scene)
  root.scale.setScalar(0.91 + next() * 0.137)
  const trunk = group(root, 0, 0.92, 0)
  const fabric = [0xe7dfce, 0x6f899e, 0xb38757, 0x314256, 0xa54933, 0xb0d5d6][style % 6]
  const pants = [0x203042, 0x354256, 0x484952, 0x374146][style % 4]
  const hair = [0x161a2a, 0x28222b, 0x453335][style % 3]
  const h = new Ink()
  h.loft(
    [
      [-0.08, 0.157, 0.111],
      [0.083, 0.171, 0.128],
      [0.361, 0.206, 0.145],
      [0.502, 0.212, 0.138],
      [0.546, 0.104, 0.105],
    ],
    fabric,
    10,
  )
  h.pipe([0, 0.47, 0.02], [0, 0.69, 0.024], 0.081, 0.075, skin, 8)
  h.ball(0, 0.694, 0.034, 0.128, 0.164, 0.142, skin, 10)
  h.ball(0, 0.782, -0.001, 0.142, 0.127, 0.165, hair, 10)
  h.ball(0, 0.695, -0.036, 0.134, 0.155, 0.102, hair, 8)
  h.box(0, 0.704, 0.172, 0.156, 0.018, 0.013, 0x5a3935)
  h.box(0, 0.652, 0.17, 0.04, 0.054, 0.037, skin)
  if (style % 2 === 0) {
    h.box(0, 0.24, -0.166, 0.312, 0.429, 0.2, 0x423a3b)
    h.box(0, 0.283, -0.266, 0.267, 0.18, 0.064, 0x554a41)
    for (const side of [-1, 1])
      h.pipe([side * 0.128, 0.54, -0.076], [side * 0.103, 0.128, 0.134], 0.029, 0.026, 0x38333a)
  } else if (style % 3 === 0) {
    h.box(0, 0.467, 0.129, 0.04, 0.188, 0.04, 0x9b3333)
  }
  h.mount(trunk, mats.town)
  const sides = []
  for (const s of [-1, 1]) {
    const thigh = group(root, s * 0.088, 0.9, 0),
      calf = group(thigh, 0, -0.423, 0)
    new Ink().pipe([0, 0.07, 0], [0, -0.468, 0], 0.108, 0.075, pants, 8).mount(thigh, mats.town)
    const leg = new Ink()
    leg.pipe([0, 0.047, 0], [0, -0.408, 0], 0.084, 0.063, pants, 8)
    leg.box(0, -0.4, 0.061, 0.134, 0.135, 0.26, 0x1b1c23)
    leg.box(0, -0.466, 0.061, 0.14, 0.025, 0.27, 0x95948f)
    leg.mount(calf, mats.town)
    const arm = group(trunk, s * 0.2, 0.445, 0),
      fore = group(arm, 0, -0.315, 0)
    new Ink().pipe([0, 0.04, 0], [0, -0.348, 0], 0.081, 0.063, fabric, 8).mount(arm, mats.town)
    const lower = new Ink()
    lower.pipe([0, 0.032, 0], [0, -0.293, 0], 0.061, 0.041, style % 2 ? fabric : skin, 7)
    lower.ball(0, -0.31, 0.02, 0.049, 0.073, 0.067, skin, 7)
    lower.mount(fore, mats.town)
    sides.push({ s, thigh, calf, arm, fore })
  }
  return { root, trunk, sides }
}

export function createCrowd(stage) {
  const { scene, mats, camera } = stage
  const people = []
  const add = (zone, x, z, until, start, speed) => {
    const p = pedestrian(scene, mats, people.length)
    people.push({ ...p, zone, x, z, until, start, speed, offset: next() * tau })
  }
  // Pedestrians take the parallel sidewalks and crosswalks to flee the advancing front.
  for (let zone of [0, 1101]) {
    const start = zone === 0 ? 0 : 62
    for (let i = 0; i < 12; i++) {
      const s = i % 2 === 0 ? -1 : 1
      let x = s * (i % 3 ? 3.8 + next() * 2.1 : 10.3)
      add(zone, x, zone + 145 - i * 6.91, zone + 217, start + i * 0.34, 3.7 + 1.93 * next())
    }
    for (let i = 0; i < 4; i++)
      add(zone, i % 2 ? -14.21 : 14.1, zone + 56 - i * 16, zone + 236, start + i * 4, 4.7 + next())
  }
  for (let i = 0; i < 6; i++) add(1101, 3.1 * (-1) ** i, 1260 + i * 8.16, 1480, 89 + i * 2, 4.5 + next())
  return (t) => {
    for (const p of people) {
      const f = t - p.start
      const z = p.z + p.speed * max(0, f)
      let x = p.x + 0.47 * sin(z * 0.157 + p.offset)
      const local = z - p.zone
      for (const [X, Z] of [
        [6.6, 157.5],
        [-10.42, 157],
        [8, 139],
        [-8, 128],
        [9.3, 113],
        [10.5, 84],
        [-9.3, 62],
        [3.5, 198],
        [-6.8, 138],
      ]) {
        const gap = X === -6.8 ? 7.5 : 2.28
        if (X === -6.8 && (t < 34.6 || p.zone > 0)) continue
        const diff = x - X
        if (abs(diff) < gap)
          x += Math.sign(diff || 1) * (gap - abs(diff)) * smooth(gap + 5.6, gap * 0.89, abs(local - Z))
      }
      if (p.zone > 0 && t < 46) {
        p.root.visible = false
        continue
      }
      x +=
        Math.sign(x - camera.position.x || 1) *
        0.9 *
        smooth(2.1, 0.45, Math.hypot(camera.position.x - x, camera.position.z - z))
      const dist = Math.hypot(camera.position.x - x, camera.position.z - z)
      const g = p.root
      g.visible = z < p.until && dist < 220 && dist > 0.745
      if (!g.visible) continue
      const u = f > 0 ? f * (p.speed * 0.7 + 7) + p.offset : p.offset
      const a = f > 0 ? 1 : 0.061
      g.position.set(x, 0.227 + cos(u * 2) * 0.042 * a, z)
      g.rotation.y = cos(z * 0.157 + p.offset) * 0.089
      p.trunk.rotation.set(0.261 * a, 0.23 * sin(u) * a, 0.062 * cos(u))
      for (const { s, thigh, calf, arm, fore } of p.sides) {
        const swing = s * sin(u) * a
        thigh.rotation.x = 0.88 * swing - 0.216 * a
        calf.rotation.x = 0.24 * a + 1.19 * max(0, cos(u) * s) * a
        arm.rotation.x = -0.95 * swing + 0.33 * a
        fore.rotation.x = -1.27 * a
        arm.rotation.z = s * 0.136
      }
    }
  }
}

// Your standing point is preserved while inspecting the scene from above.
export function createBystander(stage, cameras) {
  const body = pedestrian(stage.scene, stage.mats, 5)
  body.root.scale.setScalar(1)
  const tip = document.createElement('div')
  tip.id = 'my-marker'
  tip.textContent = '你'
  tip.hidden = true
  document.getElementById('hud').append(tip)
  const world = vec(),
    eye = vec()
  return (walk, t) => {
    const p = cameras.foot,
      a = cameras.observer.yaw
    const speed = cameras.overhead ? 0 : Math.min(walk.speed / 4.2, 1)
    body.root.position.copy(p)
    body.root.position.y += 0.013 + Math.max(0, cameras.overhead ? 0 : stage.camera.position.y - p.y - 1.635)
    body.root.rotation.y = PI - a
    body.trunk.visible = cameras.overhead
    body.root.visible = cameras.overhead || cameras.observer.pitch < -0.82
    const cycle = walk.walking * 2.25
    for (let { s, thigh, calf } of body.sides) {
      const turn = speed * sin(cycle) * s
      thigh.rotation.x = turn * 0.58 - 0.09 * speed
      calf.rotation.x = 0.17 * speed + max(0, -turn) * 0.52
    }
    if (!cameras.overhead) {
      tip.hidden = true
      return
    }
    eye.copy(p)
    eye.y += 2.39
    world.copy(eye).project(stage.camera)
    const behind = world.z >= 1 || world.z <= -1
    if (behind) {
      world.x *= -1
      world.y *= -1
    }
    const scale = max(1, abs(world.x) / 0.86, abs(world.y) / 0.73)
    const x = (world.x / scale + 1) * 0.5 * innerWidth
    const y = (1 - world.y / scale) * 0.5 * innerHeight
    tip.hidden = false
    tip.classList.toggle('edge-marker', behind || scale > 1)
    tip.style.setProperty(
      '--rotation',
      Math.atan2(-world.y * innerHeight, world.x * innerWidth) - PI * 0.5 + 'rad',
    )
    tip.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-145%)'
  }
}
