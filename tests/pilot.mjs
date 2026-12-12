import assert from 'node:assert/strict'
import { Encounter, launchOrigin } from '../src/duel.js'
import { vec } from '../src/shape.js'

function practice() {
  const g = new Encounter()
  g.skipLaunch()
  g.boss.wait = 10
  return g
}
function run(g, seconds, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) g.update(1 / fps)
}
{
  const g = new Encounter()
  g.command('heavy')
  run(g, 10.4)
  assert.equal(g.round, 'ready', 'the intro must not buffer a stray attack')
  g.input.x = 0.05
  g.input.y = -0.06
  run(g, 1)
  assert.equal(g.round, 'ready', 'stick drift should not initiate combat')
  assert.deepEqual(g.hero.pos, launchOrigin)
}
for (const fps of [24, 60, 120]) {
  const g = practice()
  g.input.locked = false
  g.input.forward = vec(1, 0, 0)
  g.input.y = 1
  run(g, 0.5, fps)
  assert(g.hero.pos.x - launchOrigin.x > 21)
  assert.equal(g.hero.pos.z, launchOrigin.z)
  g.input.y = 0
  const stop = g.hero.pos.x
  run(g, 0.25, fps)
  assert(g.hero.pos.x - stop < 2.5, 'release should brake within a footstep')
  const at = g.hero.pos.clone()
  run(g, 0.5, fps)
  assert(at.distanceTo(g.hero.pos) < 0.005)
  g.input.x = 1
  g.command('dodge')
  run(g, 0.5, fps)
  assert(g.hero.pos.z > at.z + 28, 'dodge toward the right side of the screen')
}
{
  const g = practice()
  g.hero.pos.set(0, 0, 1400 + g.contactRange)
  g.boss.pos.set(0, 0, 1400)
  g.input.y = 1
  run(g, 1)
  assert(Math.abs(g.boss.pos.z - 1400) < 0.01, 'walking into target should not push it')
  g.input.x = 1
  g.input.y = 0
  run(g, 0.35)
  assert(g.hero.pos.x > 11 && Math.abs(g.range - g.contactRange) < 2, 'circle the locked enemy')
}
{
  const g = practice()
  const start = g.range
  g.command('dodge')
  run(g, 0.4)
  assert(g.range > start + 28, 'neutral dodge should back away')
}
{
  const g = practice()
  g.input.y = 1
  g.hero.pos.set(0, 0, 1480)
  g.boss.pos.set(0, 0, 1400)
  g.command('heavy')
  run(g, 0.56)
  assert(g.boss.field < 84, 'step into a heavy strike')
  g.input.guard = true
  run(g, 0.13)
  assert(g.hero.guard, 'block during recovery')
}
{
  const g = practice()
  const before = g.range
  g.input.y = 1
  g.command('dodge')
  g.input.y = 0
  run(g, 0.26)
  assert(g.range < before - 30, 'the dodge direction is captured on press, even for a sub-frame tap')
}
{
  const g = practice()
  g.command('guard')
  run(g, 0.05)
  assert(g.hero.guard, 'a quick tap must be able to parry')
  run(g, 0.3)
  assert(!g.hero.guard)
}
{
  const g = practice()
  g.hero.energy = 1
  g.hero.pos.set(0, 0, 1430)
  g.boss.pos.set(0, 0, 1380)
  g.boss.hp = 0
  g.round = 'last'
  g.attack('final')
  g.input.guard = true
  run(g, 0.1)
  assert(!g.hero.guard, 'the field must stay down while there is not enough energy')
  run(g, 1)
  assert(g.hero.guard && g.hero.energy >= 10, 'holding guard must recover enough energy to actually block')
  run(g, 5)
  assert.equal(g.round, 'won')
  assert(g.hero.hp > 0 && g.hero.hp < 150)
}
console.log('Launch, stick dead zone, camera-relative movement, braking, contact, dash and guard OK')
