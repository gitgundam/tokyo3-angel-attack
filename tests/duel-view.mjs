import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, MeshBasicMaterial } from 'three'
import { createDuelCamera } from '../src/duel-camera.js'
import { createMech } from '../src/mech.js'
import { createAngel } from '../src/angel.js'
import { Encounter, duelMoves } from '../src/duel.js'
import { vec } from '../src/shape.js'

// camera-controls 为可选的 DOM 交互区预留矩形。这里不连接任何画布。
const rect = globalThis.DOMRect
globalThis.DOMRect ??= class {}
for (const aspect of [16 / 9, 393 / 852, 844 / 390]) {
  const camera = new PerspectiveCamera(53, aspect, 0.1, 4800)
  const view = createDuelCamera(camera)
  const game = new Encounter()
  game.skipLaunch()
  game.boss.wait = 30
  const tick = (dt = 1 / 60) => {
    view.input(game.input)
    game.update(dt)
    view.update(game, dt, true)
  }
  const point = (pos, y) => pos.clone().setY(y).project(camera)
  const visible = (pos, y) => {
    const p = point(pos, y)
    assert(Math.abs(p.x) < 0.93 && Math.abs(p.y) < 0.92 && p.z < 1, 'fighter out of frame ' + p.toArray())
  }
  const h = game.hero.pos
  const b = game.boss.pos
  tick()
  game.input.y = 1
  for (let i = 0; i < 130; i++) {
    tick()
    visible(h, 103)
    visible(b, 95)
  }
  assert.equal(Math.round(game.range), game.contactRange)
  game.input.y = 0
  game.input.x = 1
  const facing = vec()
  for (let i = 0; i < 360; i++) {
    camera.getWorldDirection(facing)
    tick()
    assert(
      facing.angleTo(camera.getWorldDirection(vec())) < 0.05,
      'follow without camera cuts around the yaw seam',
    )
    assert(point(b, 68).x > point(h, 86).x, 'boss should stay on the same side of the screen')
  }
  game.input.x = 0
  game.attack('leap')
  for (let i = 0; i < 120; i++) {
    tick()
    visible(h, 0)
    visible(b, 95 + game.leap * 75)
  }
  view.toggleLock()
  assert.equal(view.locked, false)
  view.turn(-350, 18)
  for (let i = 0; i < 48; i++) tick()
  const f = camera.getWorldDirection(vec()).setY(0).normalize()
  const before = h.clone()
  game.input.y = 1
  for (let i = 0; i < 12; i++) tick()
  assert(h.clone().sub(before).normalize().dot(f) > 0.99, 'free movement follows the lens')
  view.recenter()
  game.input.y = 0
  for (let i = 0; i < 60; i++) tick()
  assert.equal(view.locked, true)
  visible(b, 68)
  view.overhead()
  for (let i = 0; i < 55; i++) tick()
  assert(camera.getWorldDirection(vec()).y < -0.7)
  visible(b, 68)
}
if (!rect) delete globalThis.DOMRect

// 在实际骨骼上量拳面和鞋尖与核心球心的距离，核心半径为 8.53。
const scene = new Group()
const mat = new MeshBasicMaterial()
const uni = { anchor: { value: vec() } }
const mech = createMech(scene, mat)
const angel = createAngel({ scene, mats: { body: mat, lit: mat, core: mat }, uni })
for (const yaw of [Math.PI, 0.32]) {
  for (const kind of ['jab', 'hook', 'kick', 'heavy']) {
    const game = new Encounter()
    game.skipLaunch()
    const dir = vec(Math.sin(yaw), 0, Math.cos(yaw))
    game.hero.pos.set(0, 0, 1429)
    game.boss.pos.copy(game.hero.pos).addScaledVector(dir, game.contactRange)
    game.face()
    const spec = duelMoves[kind]
    game.hero.action = { kind, dir, age: spec.hit, spec }
    angel.update(148, 0, game)
    mech.update(game, false, uni.anchor.value)
    const contact =
      kind === 'kick'
        ? mech.legs[0].foot.localToWorld(vec(0, -4, 8))
        : mech.arms[kind === 'jab' ? 0 : 1].palm.localToWorld(vec(0, -4, 0))
    assert(Math.abs(contact.distanceTo(uni.anchor.value) - 8.53) < 2, kind + ' should reach the core surface')
  }
}
console.log('Target tracking, leap framing, manual steering and rig contact OK')
