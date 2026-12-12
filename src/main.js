import { mountLandscape } from './landscape.js'
import { createArena } from './arena.js'
import { createStage } from './render.js'
import { createAngel } from './angel.js'
import { createWorld } from './world.js'
import { createFleet } from './fleet.js'
import { createAction } from './action.js'
import { createCameras } from './camera.js'
import { streets } from './streets.js'
import { createCrowd, createBystander } from './crowd.js'
import { createDamage } from './damage.js'
import { createValley } from './valley.js'
import { createCoast } from './coast.js'
import { enter } from './player.js'

function init() {
  const stage = createStage(document.querySelector('#scene'))
  const map = createWorld(stage)
  const coast = createCoast(stage, map)
  const valley = createValley(stage)
  const angel = createAngel(stage)
  const street = streets(stage, map)
  const fleet = createFleet(stage)
  const crowd = createCrowd(stage)
  const damage = createDamage(stage, map, street.sign, fleet)
  const action = createAction(stage, angel, fleet)
  const cameras = createCameras(stage, map)
  const arena = createArena(stage, angel)
  const bystander = createBystander(stage, cameras)
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  let shake = 0
  function draw(t, dt, life, game = null) {
    angel.update(t, 0, game)
    stage.uni.time.value = t
    coast(t)
    fleet.update(t)
    const actor = game ? { speed: 0, walking: 0 } : cameras.update(t, dt, calm ? 0 : shake, life)
    fleet.trails(t)
    crowd(t)
    bystander(actor, t)
    street.update(t)
    shake = action.update(t) + damage.update(t) + valley(t)
    if (game) arena.render(game, dt, calm)
    if (calm) stage.uni.flash.value *= 0.24
    stage.draw()
    return actor
  }
  enter({ stage, map, cameras, fleet, draw, arena })
}
try {
  if (!mountLandscape()) init()
} catch (e) {
  console.error(e)
  document.querySelector('#loading').textContent = '3D 场景未能启动，请使用支持 WebGL 2 的浏览器并开启硬件加速。'
}
