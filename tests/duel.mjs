import assert from 'node:assert/strict'
import { Encounter, skills, heroVitals, bossVitals } from '../src/duel.js'

function run(g, seconds) {
  for (let t = 0; t < Math.ceil(seconds * 60); t++) g.update(1 / 60)
}
{
  const g = new Encounter()
  run(g, 5)
  assert(g.height < -100)
  run(g, 0.5)
  assert(g.height > -90 && g.height < -60)
  run(g, 1.2)
  assert.equal(g.height, 0)
  assert.equal(g.events.filter((e) => e.type === 'dust').length, 1)
  assert.equal(g.round, 'launch')
  g.command('heavy')
  g.skipLaunch()
  run(g, 0.1)
  assert.equal(g.round, 'ready')
  assert.equal(g.hero.action, null)
  g.input.y = 1
  run(g, 0.1)
  assert.equal(g.round, 'fight')
}
function match(distance = 52) {
  const g = new Encounter()
  run(g, 10.3)
  assert.equal(g.round, 'ready')
  g.round = 'fight'
  g.hero.pos.set(0, 0, 1380 + distance)
  g.boss.pos.set(0, 0, 1380)
  g.boss.wait = 10
  g.face()
  return g
}
for (const move of ['lance', 'cross', 'grab', 'leap']) {
  const g = match()
  g.attack(move)
  run(g, skills[move].wind + 0.08)
  assert(g.hero.hp < heroVitals.hp, move + ' should connect')
  const after = g.hero.hp
  run(g, 0.52)
  assert.equal(g.hero.hp, after, 'one hit for each attack')
}
{
  const g = match(120)
  g.attack('lance')
  run(g, 0.68)
  g.input.x = 1
  g.command('dodge')
  run(g, 0.74)
  assert.equal(g.hero.hp, heroVitals.hp)
}
{
  const g = match(90)
  g.attack('cross')
  run(g, 0.8)
  g.input.x = -1
  run(g, 1.07)
  assert.equal(g.hero.hp, heroVitals.hp)
}
{
  const g = match()
  g.attack('lance')
  run(g, 1.03)
  g.input.guard = true
  run(g, 0.3)
  assert.equal(g.perfect, 1)
  assert.equal(g.hero.hp, heroVitals.hp)
  assert(g.boss.stun > 0)
}
{
  const g = match()
  g.command('heavy')
  run(g, 1.02)
  assert(g.boss.field > 0 && g.boss.field < bossVitals.field)
  assert.equal(g.boss.hp, bossVitals.hp)
  g.command('heavy')
  run(g, 1.1)
  assert.equal(g.boss.field, 0)
  g.input.light = true
  run(g, 1.6)
  assert(g.boss.hp < bossVitals.hp && g.hits >= 3)
}
{
  const g = match()
  g.boss.field = 0
  g.boss.hp = 343
  g.command('heavy')
  run(g, 0.83)
  assert.equal(g.boss.action.kind, 'heal')
  run(g, 2.81)
  assert(g.boss.hp > 343 && g.boss.field > 0)
}
{
  const g = match()
  g.boss.field = 0
  g.boss.hp = 343
  g.command('heavy')
  run(g, 1.09)
  g.command('heavy')
  run(g, 0.91)
  assert.equal(g.boss.stun > 0, true)
  assert(!g.boss.action)
  assert(g.boss.hp < 300)
}
for (const defense of ['guard', 'retreat', 'none']) {
  const g = match()
  g.boss.regen = true
  g.boss.field = 0
  g.boss.hp = 12
  g.command('light')
  run(g, 0.59)
  assert.equal(g.round, 'last')
  if (defense === 'guard') g.input.guard = true
  if (defense === 'retreat') {
    g.input.y = -1
    g.command('dodge')
  }
  run(g, 6)
  assert.equal(g.round, defense === 'none' ? 'lost' : 'won', defense)
  g.reset()
  assert.equal(g.boss.field, bossVitals.field)
  assert.equal(g.hero.hp, heroVitals.hp)
  assert.equal(g.events.length, 0)
}
console.log('Duel skills, movement, parry, armor, regeneration, self-destruction and retry OK')
