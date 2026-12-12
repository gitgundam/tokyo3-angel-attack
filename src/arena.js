import { duelFX } from './duel-fx.js'
import { Ink, group, sin, cos, tau, rng } from './shape.js'
import { createDuelCamera } from './duel-camera.js'
import { launchShaft } from './launch.js'
import { arenaZ, launchOrigin } from './duel.js'
import { createMech } from './mech.js'

const skyBlue = 0x54edff,
  orange = 0xff7038
function floor(scene, mats) {
  const deck = new Ink(),
    strips = new Ink()
  const rnd = rng(883)
  // A transport plaza in the northern district with an opening elevator.
  for (let i = -7; i <= 7; i++)
    for (let j = -7; j <= 7; j++) {
      const x = i * 17,
        z = j * 17 + arenaZ
      const color = [0x334563, 0x334360, 0x314261, 0x394b65][Math.floor(rnd() * 4)]
      deck.quad(
        [x - 8.42, 0.277, z + 8.42],
        [x + 8.42, 0.277, z + 8.42],
        [x + 8.42, 0.277, z - 8.42],
        [x - 8.42, 0.277, z - 8.42],
        color,
      )
      if ((i % 4 === 0 || j % 4 === 0) && (Math.abs(x + 8) > 28 || Math.abs(z - launchOrigin.z) > 27))
        strips.box(x, 0.31, z, 0.36, 0.04, 0.36, 0x698ca5)
      if (Math.abs(i) === 6) {
        strips.box(x, 0.33, z, 0.22, 0.05, 16.91, 0x3185b1)
        if (j % 2 === 0) strips.box(x, 0.34, z, 1.5, 0.04, 3.28, 0x98dfff)
      }
      if (Math.abs(j) === 6) strips.box(x, 0.33, z, 16.91, 0.05, 0.21, 0x3185b1)
    }
  for (let s of [-1, 1]) {
    for (let i = -8; i < 9; i++) {
      const z = i * 14.4 + arenaZ
      deck.box(s * 16, 0.32, z, 0.26, 0.068, 14.2, 0xdbceac)
      deck.box(s * 1.73, 0.32, z, 0.22, 0.052, 7.91, 0xc89736)
      for (let k = 0; k < 3; k++) deck.box(s * (24 + k * 1.84), 0.33, z, 0.94, 0.04, 4.8, 0xa3afba)
      deck.box(s * 121.9, 0.36, z, 8.7, 0.15, 13.94, 0x6a8090)
      strips.box(s * 122.1, 0.47, z, 5.4, 0.11, 0.68, i % 3 === 0 ? skyBlue : orange)
    }
    for (let k = 0; k < 16; k++) {
      const z = k * 15.41 + 1310
      deck.box(s * 115, 0.33, z, 2.54, 0.09, 5.42, 0xe5a247)
      deck.box(s * 118, 0.33, z, 1.81, 0.09, 5.42, 0x141a32)
    }
  }
  for (let k = 0; k < 100; k++) {
    const a = (k * tau) / 100,
      b = a + 0.046
    const point = (a, r) => [r * cos(a), 0.338, arenaZ + sin(a) * r]
    deck.quad(point(a, 95), point(b, 95), point(b, 96.3), point(a, 96.3), 0x96b2bc)
    if (k % 5 === 0) strips.quad(point(a, 97), point(b, 97), point(b, 98), point(a, 98), 0x6191ad)
  }
  deck.mount(scene, mats.town)
  strips.mount(scene, mats.lit)
  return launchShaft(scene, mats, launchOrigin)
}

export function createArena(stage, angel) {
  const { scene, mats, uni, camera } = stage
  const root = group(scene)
  root.visible = false
  const mech = createMech(root, mats.mech)
  const deck = floor(root, mats)
  const effects = duelFX(stage, root, mech, angel)
  const vp = createDuelCamera(camera)
  function setVisible(on) {
    root.visible = on
    uni.combat.value = on ? 1 : 0
    if (!on) {
      uni.playerHurt.value = uni.bossHurt.value = uni.overload.value = 0
      angel.root.visible = true
    }
  }
  function render(game, dt, calm) {
    deck(game)
    mech.update(game, false, uni.anchor.value)
    uni.playerHurt.value = game.hero.blink
    uni.bossHurt.value = game.boss.blink
    uni.overload.value = game.hero.charge >= 100 ? 1 : 0
    uni.flash.value += game.star * 0.24
    effects(game)
    vp.update(game, dt, calm)
  }
  return { root, mech, setVisible, render, vp }
}
