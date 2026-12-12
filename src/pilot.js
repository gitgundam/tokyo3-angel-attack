import { MathUtils } from 'three'
import { vec, clamp, sin, cos } from './shape.js'

const deadZone = 0.13
export const moving = ({ x, y }) => x * x + y * y > deadZone * deadZone

// 锁定时沿敌我连线进退，自由镜头和俯视时按屏幕坐标移动。
// 摇杆按半径去掉死区，剩余行程仍对应完整的速度范围。
export function movement(input, target) {
  const length = Math.hypot(input.x, input.y)
  if (length <= deadZone) return vec()
  const forward = input.forward ?? target
  const amount = clamp((length - deadZone) / (1 - deadZone)) / length
  return vec(
    forward.x * input.y - forward.z * input.x,
    0,
    forward.z * input.y + forward.x * input.x,
  ).multiplyScalar(amount)
}

export function turnPilot(hero, facing, dt) {
  if (!facing || facing.lengthSq() < 0.001) return
  const diff = Math.atan2(facing.x, facing.z) - hero.yaw
  const angle = Math.atan2(sin(diff), cos(diff))
  hero.yaw += clamp(angle, -dt * 15, dt * 15)
}

export function advance(hero, move, dt) {
  const v = hero.velocity
  if (hero.stun > 0 || hero.action?.kind === 'dodge') {
    v.set(0, 0, 0)
    return
  }
  const speed = hero.guard ? 21 : hero.action ? (hero.action.spent ? 33 : 15) : 58
  const response = !move.lengthSq() ? 32 : v.dot(move) < 0 ? 30 : 18
  v.x = MathUtils.damp(v.x, move.x * speed, response, dt)
  v.z = MathUtils.damp(v.z, move.z * speed, response, dt)
  if (v.lengthSq() < 0.01) v.set(0, 0, 0)
  hero.pos.addScaledVector(v, dt)
}

// 由碰撞修正后的实际位移决定落脚。身体朝向和脚步方向可以不同。
export function stepPose(hero, old, dt) {
  const dx = hero.pos.x - old.x,
    dz = hero.pos.z - old.z
  const distance = Math.hypot(dx, dz)
  const walking = hero.action?.kind !== 'dodge' && !hero.stun
  const intensity = walking ? clamp(distance / (dt * 49)) : 0
  hero.pace = MathUtils.damp(hero.pace, intensity, 18, dt)
  if (intensity < 0.01) return
  const side = (dx * cos(hero.yaw) - dz * sin(hero.yaw)) / distance
  const front = (dx * sin(hero.yaw) + dz * cos(hero.yaw)) / distance
  hero.walkSide = MathUtils.damp(hero.walkSide, side, 24, dt)
  hero.walkFront = MathUtils.damp(hero.walkFront, front, 24, dt)
  hero.stride += distance * (0.117 + 0.062 * Math.abs(side))
}
