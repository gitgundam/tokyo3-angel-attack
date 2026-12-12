import CameraControls from 'camera-controls'
import {
  Vector2,
  Vector3,
  Vector4,
  Quaternion,
  Matrix4,
  Spherical,
  Box3,
  Sphere,
  Raycaster,
  MathUtils,
  PerspectiveCamera,
  OrthographicCamera,
} from 'three'
import { clamp, vec, smooth, sin, cos, mix, PI } from './shape.js'
import { launch, launchCamera } from './launch.js'

CameraControls.install({
  THREE: {
    Vector2,
    Vector3,
    Vector4,
    Quaternion,
    Matrix4,
    Spherical,
    Box3,
    Sphere,
    Raycaster,
    MathUtils,
    PerspectiveCamera,
    OrthographicCamera,
  },
})

const wrap = (a) => Math.atan2(sin(a), cos(a))
const damp = MathUtils.damp

export function createDuelCamera(camera) {
  // 只使用轨道控制器，不在画布上重复绑定鼠标和双指事件。
  const orbit = new CameraControls(camera)
  orbit.smoothTime = 0.095
  orbit.minPolarAngle = 0.2
  orbit.maxPolarAngle = 1.65
  const pivot = vec()
  const forward = vec()
  let tracking, high, active, shoulder, pitch, lookTime, zoom, radius, elevation, follow

  function reset() {
    orbit.stop()
    tracking = true
    high = active = false
    lookTime = shoulder = pitch = 0
    zoom = 1
    follow = 1
    radius = elevation = 0
  }
  reset()
  function lock(on) {
    tracking = on
    shoulder = pitch = lookTime = 0
    orbit.stop()
  }
  function overhead() {
    high = !high
    lookTime = shoulder = pitch = 0
    orbit.stop()
  }
  function recenter() {
    lock(true)
    high = false
    zoom = 1
  }
  function turn(dx, dy) {
    if (!active) return
    if (tracking && !high) {
      shoulder = clamp(shoulder - dx * 0.0038, -0.46, 0.46)
      pitch = clamp(pitch + dy * 0.0031, -0.33, 0.42)
      lookTime = 0.84
    } else {
      // 自由视角不被敌人的移动牵引，俯视角也保持用户选的方位。
      orbit.rotateAzimuthTo(orbit.getSpherical(undefined, true).theta - dx * 0.0045, true)
      pitch = clamp(pitch + dy * 0.0033, -0.44, 0.7)
    }
  }
  function dolly(delta) {
    if (active) zoom = clamp(zoom * Math.exp(delta * 0.00095), 0.78, 1.66)
  }
  function bearing(game) {
    const target = game.boss.pos.clone().sub(game.hero.pos)
    const yaw = orbit.azimuthAngle
    return Math.atan2(-target.x * sin(yaw) - target.z * cos(yaw), target.x * cos(yaw) - target.z * sin(yaw)) * -1
  }
  function input(state) {
    state.locked = tracking
    state.forward = tracking && !high ? null : forward.set(-sin(orbit.azimuthAngle), 0, -cos(orbit.azimuthAngle))
  }

  function update(game, dt, calm) {
    const h = game.hero.pos,
      b = game.boss.pos
    const t = game.age,
      d = game.range
    const portrait = 1 - smooth(0.52, 1.27, camera.aspect)
    if (t < launch.release) {
      active = false
      launchCamera(camera, game.hero, t, portrait, calm)
      return
    }
    const opening = 1 - smooth(launch.release, launch.ready, t)
    const snap = !active || opening > 0
    active = true
    const close = 1 - smooth(50, 149, d)
    const air = game.leap * 75
    // 用短弧跨过 ±π，避免使徒跃过头顶时整圈旋转。
    const targetYaw = Math.atan2(h.x - b.x, h.z - b.z)
    lookTime = Math.max(0, lookTime - dt)
    if (tracking && !high && !lookTime) {
      shoulder = damp(shoulder, 0, 4.7, dt)
      pitch = damp(pitch, 0, 4.7, dt)
    }
    if ((tracking && !high) || snap) {
      const offset = clamp(0.43 + 0.39 * close - 0.08 * portrait + shoulder, 0.24 + 0.21 * close, 1.08)
      const wanted = targetYaw + offset
      const side = Math.atan2(120, -52)
      const delta = wrap(wanted - orbit.azimuthAngle)
      orbit.azimuthAngle = snap
        ? wanted + opening * wrap(side - wanted)
        : orbit.azimuthAngle + clamp(damp(0, delta, 12, dt), -dt * 4.8, dt * 4.8)
    }
    const yaw = orbit.azimuthAngle
    const right = vec(cos(yaw), 0, -sin(yaw))
    const focus = high ? 0.5 : tracking ? mix(0.39, 0.47, close) : 0
    follow = snap ? focus : damp(follow, focus, 12, dt)
    const aim = h.clone().lerp(b, follow)
    aim.y = high ? 27 + air * 0.28 : 47 + close * 3 + (tracking ? air * 0.48 : 0)
    if (!high) aim.addScaledVector(right, tracking ? 5 - 3 * portrait : 12 - 5 * portrait)
    aim.lerp(vec(h.x, 50, h.z), opening)
    if (snap) pivot.copy(aim)
    else pivot.lerp(aim, 1 - Math.exp(-23 * dt))

    // 镜头靠近时略抬高，让出拳、核心和脚下的攻击预警同时留在画面里。
    const above = high ? 1.05 : tracking ? 0.28 + close * 0.22 : 0.24
    const tilt = clamp(above + pitch, high ? 0.6 : -0.075, high ? 1.39 : 0.98)
    const angle = mix(tilt, Math.atan2(-13, Math.hypot(120, 52)), opening)
    elevation = snap ? angle : damp(elevation, angle, 12, dt)
    orbit.polarAngle = PI * 0.5 - elevation

    const fov = mix((high ? 48 : 53) + 10 * portrait, 60 + portrait * 14, opening)
    // 把两台机体的头、脚和横向半径投影到镜头坐标系，求能同时容纳它们的最近距离。
    // 俯仰时高度也会改变透视深度，只按地面距离缩放会裁掉跃起的头部。
    const tangent = Math.tan((fov * PI) / 360)
    const width = tangent * camera.aspect
    const ct = cos(elevation),
      st = sin(elevation)
    function fit(pos, bottom, top, halfWidth) {
      const dx = pos.x - pivot.x,
        dz = pos.z - pivot.z
      const across = Math.abs(dx * right.x + dz * right.z) + halfWidth
      const along = dx * sin(yaw) + dz * cos(yaw)
      const required = (height) => {
        const dy = height - pivot.y
        const vertical = Math.abs(dy * ct - along * st)
        return along * ct + dy * st + Math.max(across / (width * 0.9), vertical / (tangent * 0.8))
      }
      return Math.max(required(bottom), required(top))
    }
    const base = high ? 362 + d * 0.47 : tracking ? 179 + 0.31 * d : 157
    const minFit = Math.max(fit(h, 0, 105, 21), tracking || high ? fit(b, air, air + 95, 25) : 0)
    const desired = Math.max(base * zoom * (1 + 0.12 * portrait), minFit)
    radius = snap
      ? mix(desired, Math.hypot(120, 52, 13), opening)
      : damp(radius, desired, desired > radius ? 16 : 8, dt)
    orbit.distance = radius
    orbit.moveTo(pivot.x, pivot.y, pivot.z)
    orbit.update(dt)
    const shock = calm ? 0 : game.shock
    const action = game.hero.action
    const boost = !calm && action?.kind === 'dodge' ? sin(PI * clamp(action.age / action.spec.duration)) : 0
    camera.fov = fov + shock * 1.65 + boost * 3
    if (shock)
      camera.position.add(vec(0.76 * shock * sin(t * 87), 0.83 * shock * sin(t * 65), 0.45 * shock * cos(t * 54)))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  return {
    reset,
    input,
    update,
    turn,
    zoom: dolly,
    recenter,
    overhead,
    bearing,
    toggleLock() {
      lock(!tracking)
    },
    get locked() {
      return tracking
    },
    get high() {
      return high
    },
  }
}
