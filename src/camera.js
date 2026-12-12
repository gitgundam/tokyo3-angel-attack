import { vec, clamp, max, min, sin, cos, mix, smooth } from './shape.js'
import { motion } from './angel.js'
import { FIRST } from './chronology.js'

const forward = (a, p) => vec(sin(a) * cos(p), sin(p), -cos(a) * cos(p))
const wrap = (a) => Math.atan2(sin(a), cos(a))
const UP = vec(0, 1, 0)

export const places = [
  ['海岸观测台', 101.96, -292.08],
  ['沿岸山谷', -6, -35],
  ['南区十字路口', -2.8, 167],
  ['商业街', 11, 71],
  ['山脊观景点', -11.4, 606],
  ['第三新东京市', -1.4, 1268],
  ['北区大街', 4.8, 1444],
]

export function createCameras({ camera }, map) {
  const foot = vec(),
    focus = vec(),
    flying = vec()
  const observer = { mode: 'street', pos: foot, yaw: 0, pitch: 0.26, look: true }
  const god = { mode: 'god', guide: true, yaw: 0.48, pitch: -0.48, distance: 218, look: true, pos: focus }
  const free = { mode: 'roam', pos: vec(), yaw: 0, pitch: 0, fov: 52 }
  const velocity = vec()
  let active = god,
    walking = 0,
    pace = 0,
    aim = 0,
    speed = 0,
    jump = 0,
    jumpV = 0,
    grounded = true
  const keys = new Set()
  const stick = { x: 0, y: 0 }
  function setPlace(x, z, t, openView = false) {
    const where = motion(t)
    const [X, Z] = map.nearest(x, z, openView ? vec(0, 54 + where.lift, where.z) : null)
    foot.set(X, map.ground(X, Z), Z)
    active = observer
    observer.look = true
    observer.yaw = Math.atan2(-X, Z - motion(t).z)
    observer.pitch = t < -30 ? -0.27 : 0.254
    aim = 0
    walking = 0
    pace = 0
    jump = 0
    jumpV = 0
    grounded = true
    clear()
  }
  function clear() {
    keys.clear()
    stick.x = stick.y = 0
    velocity.set(0, 0, 0)
  }
  function enterRoam() {
    if (active === free) return
    // Copy the optical axis. A displaced camera above a roof can have a
    // different true pitch from the requested orbit angle.
    const direction = camera.getWorldDirection(vec())
    free.pos.copy(camera.position)
    free.yaw = Math.atan2(direction.x, -direction.z)
    free.pitch = Math.asin(clamp(direction.y, -1, 1))
    free.fov = camera.fov
    velocity.set(0, 0, 0)
    active = free
  }
  function select(mode, t) {
    clear()
    if (mode === 'roam') enterRoam()
    else if (mode === 'god') {
      active = god
      centerView(t)
    } else active = observer
  }
  function flyTo(x, z) {
    enterRoam()
    clear()
    free.pos.set(x, max(map.ground(x, z) + 43, free.pos.y), z)
    limitFlight()
  }
  function limitFlight() {
    // Clip to the visible world, with clearance over the mountains and
    // water. Do not snap the camera up to a rooftop while flying in streets.
    const p = free.pos
    p.x = clamp(p.x, -770, 770)
    p.z = clamp(p.z, -1280, 2080)
    const bottom = p.z < -210 && !(p.x >= 100 && p.x <= 126 && p.z >= -293) ? 0.86 : map.ground(p.x, p.z) + 1.56
    p.y = clamp(p.y, bottom, 1060)
  }
  function fly(f, r, vertical, dt, sprint) {
    const { pos, yaw, pitch } = free
    const front = forward(yaw, pitch)
    const right = vec(cos(yaw), 0, sin(yaw))
    const direction = front.multiplyScalar(f).addScaledVector(right, r)
    direction.y += vertical
    direction.divideScalar(max(direction.length(), 1))
    const height = pos.y - map.ground(pos.x, pos.z)
    const rate = mix(18, 123, smooth(2, 156, height)) * (sprint ? 3.2 : 1)
    // Small acceleration ramp keeps analog input smooth. Releasing all
    // controls stops immediately so the user can frame a precise shot.
    if (direction.lengthSq() === 0) velocity.set(0, 0, 0)
    else velocity.lerp(direction.multiplyScalar(rate), 1 - Math.exp(-dt * 19))
    pos.addScaledVector(velocity, dt)
    limitFlight()
    camera.position.copy(pos)
    camera.rotation.set(pitch, -yaw, 0, 'YXZ')
    camera.fov = free.fov
  }
  function turn(dx, dy) {
    const k = active === god ? 0.0047 : 0.0037
    if (active === observer) active.look = false
    else if (active === god) god.guide = false
    active.yaw = wrap(active.yaw + dx * k)
    active.pitch = clamp(
      active.pitch - dy * k,
      active === observer ? -1.36 : -1.566,
      active === god ? -0.055 : 1.566,
    )
  }
  function zoom(delta) {
    if (active === god) god.distance = clamp(god.distance * Math.exp(delta * 0.00119), 60, 870)
    else if (active === free) {
      const step = clamp(delta, -350, 350) * clamp(free.pos.y * 0.00155, 0.024, 0.46)
      free.pos.addScaledVector(forward(free.yaw, free.pitch), -step)
      limitFlight()
    } else aim = clamp(aim - delta * 0.0014, 0, 1)
  }
  function leap() {
    if (active === observer && grounded) {
      grounded = false
      jumpV = 5.72
    }
  }
  function update(t, dt, shake, elapsed) {
    const { z, lift } = motion(t)
    let d = (key) => (keys.has(key) ? 1 : 0)
    let f = d('KeyW') - d('KeyS') + stick.y,
      r = d('KeyD') - d('KeyA') + stick.x
    const norm = max(1, Math.hypot(f, r))
    f /= norm
    r /= norm
    let a = active.yaw
    let dx = cos(a) * r + sin(a) * f,
      dz = sin(a) * r - cos(a) * f
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('run')
    if (d('ArrowLeft') || d('ArrowRight') || d('ArrowUp') || d('ArrowDown')) {
      turn(dt * 365 * (d('ArrowRight') - d('ArrowLeft')), dt * 302 * (d('ArrowDown') - d('ArrowUp')))
    }
    const vertical = d('KeyE') + d('Ascend') + d('Space') - d('KeyQ') - d('Descend')
    if (active === god && (f || r || vertical)) enterRoam()
    if (active === free) {
      fly(f, r, vertical, dt, sprint)
      speed = 0
    } else if (active === god) {
      if (god.guide && god.look) {
        const sea = 1 - smooth(-36, -31, t)
        const lookout = smooth(59.9, 64.6, t) - smooth(70, 75.9, t)
        // When following across the pass, keep the city and the ridge in sight.
        // Manual orbit and pan always take priority over this reference heading.
        god.yaw = 0.48 + 0.23 * sea + 2.17 * lookout
        god.pitch = -0.46 - 0.27 * sea + 0.247 * lookout
      }
      focus.set(0, max(-3, lift + 43), z)
      const v = camera.aspect < 0.84 ? 1.33 : 1
      flying.copy(focus).addScaledVector(forward(god.yaw, god.pitch), -god.distance * v)
      flying.y = max(flying.y, map.ground(flying.x, flying.z) + 8)
      // Stay over roofs while the user moves across a densely built block.
      for (const b of map.blocks)
        if (b.active && Math.abs(flying.x - b.x) < b.w / 2 + 6 && Math.abs(flying.z - b.z) < b.d / 2 + 6)
          flying.y = max(flying.y, b.h + 14)
      camera.position.copy(flying)
      camera.up.copy(UP)
      camera.lookAt(focus)
      camera.fov = 52
      speed = 0
    } else {
      const beforeX = foot.x,
        beforeZ = foot.z
      const velocity = sprint ? 10.6 : 5.25
      if (f || r) {
        map.move(foot, dx * dt * velocity, dz * dt * velocity, jump)
        observer.look = false
      }
      const distance = Math.hypot(foot.x - beforeX, foot.z - beforeZ)
      walking += distance
      speed = dt ? distance / dt : 0
      pace = mix(pace, grounded ? min(speed / 4, 1) : 0, 1 - Math.exp(-dt * 17))
      jumpV -= dt * 13.9
      jump += jumpV * dt
      if (jump <= 0) {
        if (!grounded && map.blocked(foot.x, foot.z)) {
          const [x, z] = map.nearest(foot.x, foot.z)
          foot.set(x, map.ground(x, z), z)
        }
        grounded = true
        jump = jumpV = 0
      }
      if (grounded && map.blocked(foot.x, foot.z)) {
        const [x, z] = map.nearest(foot.x, foot.z)
        foot.set(x, map.ground(x, z), z)
      }
      const diff = foot.z - z,
        horizontal = Math.hypot(diff, foot.x)
      if (observer.look) {
        const y = max(-3, lift + 48 + 8 * (1 - smooth(68, 141, horizontal)))
        const heading = Math.atan2(-foot.x, diff)
        const slope = clamp(Math.atan2(y - foot.y - 2, horizontal), -0.5, 1.455)
        const w = 1 - Math.exp(-dt * 6.3)
        observer.yaw = wrap(observer.yaw + wrap(heading - observer.yaw) * w)
        observer.pitch = mix(observer.pitch, slope, w)
      }
      const bob = walking * 2.29
      const shakeScale = shake * clamp(1.32 - horizontal / 292, 0.05, 1)
      const swing = sin(bob) * 0.047 * pace
      camera.position.set(
        foot.x + cos(a) * swing,
        foot.y +
          1.635 +
          cos(bob * 2) * 0.038 * pace +
          jump +
          0.009 * sin(elapsed * 2.55) +
          0.067 * shakeScale * sin(t * 92),
        foot.z + sin(a) * swing,
      )
      camera.rotation.order = 'YXZ'
      camera.rotation.set(
        observer.pitch + shakeScale * 0.007 * cos(t * 65),
        -observer.yaw,
        shakeScale * 0.012 * sin(t * 56) - 0.004 * sin(bob) * pace,
        'YXZ',
      )
      camera.fov = (camera.aspect < 0.78 ? 66 : 59) - aim * 27 + (sprint ? 2.8 * pace : 0)
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    return { speed, walking, grounded }
  }
  function centerView(t) {
    if (active === free) {
      clear()
      active = god
    }
    active.look = true
    if (active === god) {
      const { z, lift } = motion(t)
      focus.set(0, max(-3, lift + 43), z)
      god.guide = true
      god.pitch = -0.53
      god.distance = 214
    }
    aim = 0
  }
  function pan(x, y) {
    enterRoam()
    const { pos, yaw, pitch } = free
    const k = clamp((pos.y - map.ground(pos.x, pos.z)) * 0.0021, 0.036, 0.87)
    const right = vec(cos(yaw), 0, sin(yaw))
    const up = right.clone().cross(forward(yaw, pitch))
    pos.addScaledVector(right, -x * k).addScaledVector(up, y * k)
    limitFlight()
  }
  setPlace(places[0][1], places[0][2], FIRST)
  select('god', FIRST)
  return {
    setPlace,
    select,
    flyTo,
    free,
    get mode() {
      return active.mode
    },
    get roaming() {
      return active === free
    },
    update,
    centerView,
    turn,
    pan,
    zoom,
    clear,
    leap,
    stick,
    keys,
    foot,
    god,
    observer,
    get eye() {
      return camera.position
    },
    get active() {
      return active
    },
    get overhead() {
      return active !== observer
    },
  }
}
