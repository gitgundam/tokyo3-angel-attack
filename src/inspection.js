import { Ink, group, clamp, cos, sin, PI, tau, rng, max, smooth } from './shape.js'
import { building, pylons } from './world.js'
import { Encounter } from './duel.js'

// Inspection uses another render layer of the same world and the very same rig.
function backdrop(stage) {
  const { scene, mats } = stage,
    root = group(scene),
    random = rng(981)
  const build = new Ink(),
    trees = new Ink()
  for (let layer = 0; layer < 3; layer++) {
    const hills = new Ink(),
      n = 408
    for (let i = 0; i <= n; i++) {
      const a = (i * tau) / n
      const r = 325 + layer * 206 + 32 * sin(13 * a + layer)
      const height =
        42 + layer * 26 + 21 * sin(7 * a + layer) + 12 * sin(13 * a - layer) + 5 * cos(33 * a) + random() * 8
      const col = [0x297a5e, 0x316c76, 0x397199][layer]
      for (let k = 0; k < 5; k++) {
        const rad = r - 103 + k * 25 + random() * 16
        const v = hills.vertex(sin(a) * rad, -10 + ((height + 10) * k) / 4, cos(a) * rad, col)
        if (i && k) hills.idx.push(v - 6, v - 5, v - 1, v - 5, v, v - 1)
      }
    }
    hills.mount(root, mats.hill)
  }
  for (let row = 0; row < 3; row++)
    for (let j = 0; j < 23 + row * 7; j++) {
      const a = (j * tau) / (23 + row * 7),
        r = 71 + row * 29 + random() * 7
      const x = sin(a) * r,
        z = cos(a) * r
      const h = 5 + random() ** 2 * (8 + row * 2.5)
      if (Math.abs(x) > 43 || z < 0)
        building(
          build,
          x,
          z,
          11 + random() * 7,
          12 + random() * 5,
          h,
          Math.floor(random() * 8),
          random,
          true,
          false,
        )
      for (let k = 0; k < 4; k++) {
        const d = 3 + random() * 4
        trees.ball(x - 14 + random() * 24, d * 0.49, z + 8 * random(), d, d * 1.28, d, 0x396e4a, 7)
      }
    }
  build.box(0, -0.69, 0, 740, 1.31, 740, 0x777e78, 0x8c98a2)
  build.box(0, 0.0, 0, 29, 0.11, 421, 0x647280)
  for (let s of [-1, 1]) {
    build.box(s * 0.28, 0.08, 0, 0.25, 0.05, 418, 0xc8a34c)
    build.box(s * 12, 0.08, 0, 0.23, 0.05, 418, 0xe7ddce)
    pylons(build, [
      [s * 157, 133, 64],
      [s * 59, 27, 48],
      [s * 102, -124, 57],
    ])
  }
  for (let k = 0; k < 74; k++) {
    const a = (tau * k) / 74,
      r = 46 + random() * 21,
      d = 2.5 + random() * 4
    if (Math.abs(sin(a)) < 0.55) continue
    trees.ball(sin(a) * r, d * 0.65, cos(a) * r, d, d * 1.43, d, 0x378452, 8)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const r = 11 - i * 1.29,
        span = 18 - i * 1.55,
        x = s * 25
      build.loft(
        [
          [0.06 + i * 0.009, r, span, x, 1.3],
          [0.071 + i * 0.009, r, span, x, 1.3],
        ],
        [0x586374, 0x424c5f, 0x29344b, 0x172133][i],
        28,
      )
    }
  }
  build.mount(root, mats.town)
  trees.mount(root, mats.tree)
  root.traverse((o) => o.layers.set(2))
  return root
}

export function inspection(stage, arena) {
  const { camera, uni } = stage
  const pose = new Encounter()
  pose.round = 'ready'
  pose.age = 4
  pose.hero.pos.set(0, 0.07, 0)
  pose.hero.yaw = 0
  let azimuth = 0,
    height = 0,
    zoom = 1,
    active = false,
    setting = null
  const el = (id) => document.getElementById(id)
  const page = el('hangar')
  const fingers = new Map()
  let sep = 0
  function reset() {
    azimuth = 0
    height = -0.041
    zoom = 1
  }
  function enter() {
    setting ??= backdrop(stage)
    setting.visible = true
    active = true
    reset()
    document.body.classList.add('inspecting')
    page.hidden = false
    camera.layers.set(2)
    arena.root.visible = true
    arena.mech.root.traverse((o) => o.layers.enable(2))
    uni.playerHurt.value = 0
    uni.overload.value = 0
    uni.bossHurt.value = 0
    uni.combat.value = 0
    uni.flash.value = 0
    uni.energy.value = 0
    uni.anchor.value.set(0, 72, 7)
  }
  function exit(inFight) {
    active = false
    fingers.clear()
    setting.visible = false
    document.body.classList.remove('inspecting')
    page.hidden = true
    camera.layers.set(0)
    arena.setVisible(inFight)
  }
  function frame(dt) {
    const f = smooth(1, 0.4, zoom)
    const h = 49.3 + 28.9 * f
    const portrait = 1 - smooth(0.48, 1.31, camera.aspect)
    const r = (179 + portrait * 108) * zoom
    pose.age += dt
    uni.time.value = pose.age * 0.3
    arena.mech.update(pose, true)
    camera.position.set(
      sin(azimuth) * r * cos(height),
      max(3, h + r * sin(height)),
      cos(azimuth) * r * cos(height),
    )
    camera.lookAt(0, h, 0)
    camera.fov = 36.15
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    stage.draw()
  }
  const pinch = () => {
    const [a, b] = fingers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  function wheel(delta) {
    zoom = clamp(zoom * Math.exp(clamp(delta, -460, 460) * 0.00131), 0.21, 1.35)
  }
  function key(e) {
    if (e.code === 'ArrowLeft') azimuth -= 0.13
    if (e.code === 'ArrowRight') azimuth += 0.13
    if (e.code === 'ArrowUp') height = clamp(height + 0.13, -0.51, 1.24)
    if (e.code === 'ArrowDown') height = clamp(height - 0.13, -0.51, 1.24)
    if (e.code === 'KeyR') reset()
    if (e.code === 'Equal') wheel(-121)
    if (e.code === 'Minus') wheel(121)
  }
  function start(e) {
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (fingers.size === 2) sep = pinch()
  }
  function move(e) {
    const p = fingers.get(e.pointerId)
    if (!p) return
    if (fingers.size === 1) {
      azimuth -= (e.clientX - p.x) * 0.008
      height = clamp(height + (e.clientY - p.y) * 0.006, -0.53, 1.21)
    }
    p.x = e.clientX
    p.y = e.clientY
    if (fingers.size === 2) {
      const d = pinch()
      if (d > 5 && sep > 5) zoom = clamp((zoom * sep) / d, 0.21, 1.35)
      sep = d
    }
  }
  el('front').onclick = reset
  el('side').onclick=()=>{azimuth=PI/2;height=0;zoom=1}
  el('back').onclick = () => {
    azimuth = PI
    height = 0
    zoom = 1
  }
  el('detail').onclick = () => {
    height = -0.064
    zoom = window.innerWidth < 600 ? 0.31 : 0.381
  }
  return {
    frame,
    enter,
    exit,
    key,
    wheel,
    move,
    start,
    end(e) {
      fingers.delete(e.pointerId)
    },
    get active() {
      return active
    },
  }
}
