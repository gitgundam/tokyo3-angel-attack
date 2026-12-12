import { clamp, mix, smooth, sin, PI } from './shape.js'

// Authored time zero is the first street encounter. Elapsed seconds on the
// event strip are independent of the rates of each part of the simulation.
export const FIRST = -42,
  LAST = 138
export const beats = [
  [0, FIRST, '水下接近'],
  [8, -34, '近岸现身'],
  [20, -21, '登岸'],
  [31, -10, '山间迎击'],
  [43, 0, '街区交战'],
  [75, 26, '使徒反击'],
  [88, 36, '跃起落地'],
  [102, 47, '机群撤离'],
  [108, 51, '山谷爆炸'],
  [115, 56, '使徒再生'],
  [121, 59, '翻越山脊'],
  [143, 65, '山巅强光'],
  [149, 67, '下山进城'],
  [181, 75, '第三新东京市'],
  [243, LAST, '初号机出击'],
]
export const duration = beats.at(-1)[0]
function convert(value, axis) {
  for (let i = 1; i < beats.length; i++) {
    const a = beats[i - 1],
      b = beats[i]
    if (value <= b[axis]) return mix(a[1 - axis], b[1 - axis], clamp((value - a[axis]) / (b[axis] - a[axis])))
  }
  return beats.at(-1)[1 - axis] + value - beats.at(-1)[axis]
}
export const eventTime = (seconds) => convert(seconds, 0)
export const elapsed = (t) => convert(t, 1)
export const chapterAt = (seconds) => beats.findLastIndex(([at]) => seconds >= at)
// 按名称跳到画面中能看清动作的一刻。事件目录和前后切换则从每段开头播放。
export const landmarks = [
  [0, '海岸'],
  [36, '迎击'],
  [79.65, '反击'],
  [109.24, '爆炸'],
  [145.6, '山脊'],
  [182, '市区'],
  [duration, '出击'],
]
export const blastZ = 317,
  ridgeZ = 593

// Z increases inland. A short airborne arc is confined to the wrecked block.
// The pass and the actor share the same height function.
export function passHeight(z) {
  return z <= 237 || z >= 877 ? 0 : 84 * sin((PI * (z - 237)) / 640) ** 2
}
export function route(t) {
  const sea = 1 - smooth(-35, -29.6, t)
  const water = 0.68 * (1 - smooth(-34.4, -28, t)) + 0.32 * (1 - smooth(-28, -21, t))
  const jump = t > 35.46 && t < 38.98 ? sin((PI * (t - 35.46)) / 3.52) : 0
  const leap = jump ** 2
  const frozen = smooth(49.9, 51, t) - smooth(58, 59.28, t)
  const summit = smooth(64.3, 65, t) - smooth(66.95, 67.65, t)
  const ramp = (x) => (x < 0 ? 0 : x > 1 ? x - 0.5 : x * x * x * (1 - x * 0.5))
  const walk = Math.min(t, 35) - 4 * ramp((Math.min(t, 35) - 19) / 4)
  const town = 4 * ramp((t - 79) / 4) - 4 * ramp((t - 118) / 4)
  let z, step
  if (t < 0) {
    z = t * 10.5 - 76 * smooth(-21, -34, t)
    if (t > -6) z += 5.7 * -t * (1 + t / 6) ** 2
    step = smooth(-32, -24, t)
  } else if (t < 35) {
    z = walk * 4.8
    step = 1 - smooth(19, 23, t)
  } else if (t < 39) {
    z = mix(100.8, 138, smooth(35.46, 38.98, t))
    step = 0
  } else if (t < 51) {
    z = mix(138, blastZ, smooth(39, 51, t))
    step = smooth(39, 40.1, t) * (1 - frozen)
  } else if (t < 59) {
    z = blastZ
    step = 0
  } else if (t < 65) {
    z = mix(blastZ, ridgeZ, smooth(59, 65, t))
    step = smooth(59, 59.48, t) * (1 - summit)
  } else if (t < 67) {
    z = ridgeZ
    step = 0
  } else if (t < 75) {
    z = mix(ridgeZ, 1151, smooth(67, 75, t))
    step = smooth(67, 67.5, t) * (1 - smooth(74.54, 75, t))
  } else {
    z = 1151 + 4.8 * town
    step = smooth(79, 83, t) - smooth(118, 122, t)
  }
  const lift = passHeight(z) + 47 * leap - 69 * water
  return { z, lift, sea, water, leap, step, phase: (z / 35.52) * PI * 2 + 0.98 }
}
