import { cos, sin, PI, tau, min, max, clamp, abs } from './shape.js'
import { motion } from './angel.js'
import { places } from './camera.js'

const el = (name) => document.getElementById(name)
const red = '#ff523d',
  gold = '#ffb158',
  blue = '#8ae9ff'
function context(canvas) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    d = Math.min(window.devicePixelRatio || 1, 2)
  if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
  }
  const c = canvas.getContext('2d')
  c.setTransform(d, 0, 0, d, 0, 0)
  c.clearRect(0, 0, w, h)
  return { w, h, c }
}
function dot(ctx, x, y, r, fill) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
  ctx.fillStyle = fill
  ctx.fill()
}
function diamond(c, x, y, r, angle, color) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.fillStyle = color
  c.beginPath()
  c.moveTo(0, -r)
  c.lineTo(r * 0.84, 0)
  c.lineTo(0, r)
  c.lineTo(-r * 0.84, 0)
  c.closePath()
  c.fill()
  c.restore()
}
function arrow(c, x, y, rot, r, color) {
  c.save()
  c.translate(x, y)
  c.rotate(rot)
  c.fillStyle = color
  c.beginPath()
  c.moveTo(0, -r)
  c.lineTo(r * 0.79, r * 0.86)
  c.lineTo(0, r * 0.52)
  c.lineTo(-r * 0.79, r * 0.86)
  c.closePath()
  c.fill()
  c.restore()
}
function trace(c, map, cx, cz, w, h, scale) {
  const x = w / 2 - cx * scale,
    y = h / 2 - cz * scale
  c.save()
  c.translate(x, y)
  c.fillStyle = '#1574a89c'
  c.fillRect(-560 * scale, -690 * scale, 1120 * scale, 481 * scale)
  c.fillStyle = '#a2ccda8a'
  c.fillRect(100 * scale, -293 * scale, 26 * scale, 90 * scale)
  c.fillStyle = '#34706e77'
  c.fillRect(-540 * scale, 255 * scale, 1080 * scale, 597 * scale)
  c.fillStyle = '#d9efff33'
  c.fillRect(-12 * scale, -185 * scale, 24 * scale, 454 * scale)
  c.fillRect(-12 * scale, 856 * scale, 24 * scale, 819 * scale)
  for (const b of map.blocks) {
    if (
      !b.active ||
      b.type !== 'building' ||
      abs(b.x - cx) > w / (2 * scale) + 30 ||
      abs(b.z - cz) > h / (2 * scale) + 30
    )
      continue
    c.fillStyle = b.broken ? '#ee814bba' : b.h > 27 ? '#abc9d391' : '#afc8d05e'
    c.fillRect((b.x - b.w * 0.5) * scale, (b.z - b.d * 0.5) * scale, b.w * scale, b.d * scale)
  }
  c.restore()
}
export function radar(map, cameras, fleet) {
  const mini = el('mini'),
    head = el('headings'),
    overview = el('overview')
  function atlas(t) {
    const { w, h, c } = context(overview)
    const s = h / 2240
    const z = motion(t).z
    c.fillStyle = '#142733'
    c.fillRect(0, 0, w, h)
    trace(c, map, 0, 555, w, h, s)
    for (const [label, x, Z] of places) {
      const v = (Z - 555) * s + h / 2
      dot(c, x * s + w / 2, v, 3.1, '#f1eee3')
    }
    const f = cameras.roaming ? cameras.free.pos : cameras.foot
    dot(c, w * 0.5 + f.x * s, h * 0.5 + (f.z - 555) * s, 7, '#182630')
    arrow(
      c,
      w * 0.5 + f.x * s,
      h * 0.5 + (f.z - 555) * s,
      cameras.roaming ? cameras.free.yaw : cameras.observer.yaw,
      6,
      blue,
    )
    const y = h * 0.5 + (z - 555) * s
    dot(c, w * 0.5, y, 11, red + '50')
    diamond(c, w * 0.5, y, 6, 0, red)
    c.font = '700 12px Barlow'
    c.textAlign = 'center'
    c.fillStyle = '#dce5e6'
    c.fillText('N', w / 2, 15)
    c.font = '500 11px sans-serif'
    c.fillText('箱根山脊', w / 2, h * 0.5 - 22)
    c.fillText('水没旧城', w * 0.26, h * 0.082)
  }
  function compass(heading, target) {
    const { w, h, c } = context(head)
    if (!w) return
    c.strokeStyle = '#fff'
    c.lineWidth = 1
    c.font = '700 15px Barlow'
    c.textAlign = 'center'
    c.fillStyle = '#fff'
    c.shadowColor = '#092338'
    c.shadowBlur = 4
    for (let k = -72; k < 144; k++) {
      const x = w / 2 + ((k * PI) / 36 - heading) * w * 0.59
      if (x < 0 || x > w) continue
      if (k % 9 === 0) c.fillText(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(((k / 9) % 8) + 8) % 8], x, 15)
      c.globalAlpha = k % 9 === 0 ? 0.94 : 0.68
      c.beginPath()
      c.moveTo(x, 22)
      c.lineTo(x, k % 9 === 0 ? 33 : 26)
      c.stroke()
    }
    c.globalAlpha = 1
    const dx = Math.atan2(sin(target - heading), cos(target - heading))
    const pos = w / 2 + clamp(dx * w * 0.59, -w * 0.41, w * 0.41)
    diamond(c, pos, 28, 6.4, 0, '#270f10')
    diamond(c, pos, 28, 5.4, 0, red)
  }
  function draw(t) {
    const { w, h, c } = context(mini)
    if (w < 2) return
    const f = cameras.foot,
      { z, lift } = motion(t),
      yaw = cameras.active.yaw
    const ox = cameras.active.pos.x,
      oz = cameras.active.pos.z
    const r = w * 0.5,
      scale =
        w /
        (cameras.roaming
          ? clamp(cameras.eye.y * 3.4, 275, 1350)
          : cameras.overhead
            ? max(495, cameras.god.distance * 2.43)
            : 375)
    c.save()
    c.beginPath()
    c.arc(r, r, r, 0, tau)
    c.clip()
    c.fillStyle = '#091c29c7'
    c.fillRect(0, 0, w, h)
    trace(c, map, ox, oz, w, h, scale)
    c.lineWidth = 1
    c.strokeStyle = '#87c2e323'
    for (let i = 1; i <= 3; i++) {
      c.beginPath()
      c.arc(r, r, (r * i) / 3, 0, tau)
      c.stroke()
    }
    c.save()
    c.translate(r, r)
    for (let i = 0; i < 36; i++) {
      c.rotate(tau / 36)
      c.fillStyle = i % 9 ? '#ffffff64' : '#fff'
      c.fillRect(-0.56, -r + 1, 1.13, i % 9 ? 2.68 : 5.3)
    }
    c.restore()
    c.save()
    c.translate(r, r)
    c.rotate(yaw)
    const light = c.createLinearGradient(0, 0, 0, -r * 0.89)
    light.addColorStop(0, '#a3e7ffaf')
    light.addColorStop(1, '#a3e7ff03')
    c.fillStyle = light
    c.beginPath()
    c.moveTo(0, 0)
    c.arc(0, 0, r * 0.9, -PI * 0.7, -PI * 0.3)
    c.closePath()
    c.fill()
    c.restore()
    for (const { obj } of fleet.craft) {
      if (!obj.visible) continue
      const x = r + (obj.position.x - ox) * scale,
        y = r + (obj.position.z - oz) * scale
      arrow(c, x, y, PI - obj.rotation.y, 2.75, '#ccedffdd')
    }
    if (cameras.overhead) {
      const px = (f.x - ox) * scale,
        pz = (f.z - oz) * scale
      const scaleToEdge = min(1, (r - 8) / max(1, Math.hypot(px, pz)))
      arrow(
        c,
        r + px * scaleToEdge,
        r + pz * scaleToEdge,
        cameras.roaming ? cameras.free.yaw : cameras.observer.yaw,
        6,
        blue,
      )
    }
    const angle = Math.atan2(-ox, oz - z)
    const rad = min(r - 14, Math.hypot(ox, z - oz) * scale)
    const x = r + sin(angle) * rad,
      y = r - cos(angle) * rad
    const wave = (((t * 0.58) % 1) + 1) % 1
    dot(c, x, y, 8 + wave * 11, 'rgba(255,68,34,' + 0.52 * (1 - wave) + ')')
    dot(c, x, y, 6.8, '#63271c')
    diamond(c, x, y, 5.81, 0, red)
    dot(c, x, y, 1.6, '#ffede4')
    if (cameras.roaming || !cameras.overhead || rad > 12) {
      arrow(c, r, r, yaw, 9, '#0a1623')
      arrow(c, r, r, yaw, 7.2, '#fff')
    }
    c.restore()
    compass(yaw, angle)
    const point = cameras.active.pos
    const range = cameras.overhead
      ? Math.hypot(cameras.eye.x, cameras.eye.y - lift - 54, cameras.eye.z - z)
      : Math.hypot(ox, z - oz, lift - f.y)
    el('distance').textContent = Math.round(range)
    if (cameras.roaming) el('altitude').lastElementChild.textContent = '高度 ' + Math.round(cameras.eye.y) + ' m'
    el('place-name').textContent =
      point.z < -306
        ? '水没旧城'
        : point.z < -185
          ? '海岸观测台'
          : point.z < -35
            ? '沿岸山谷'
            : point.z > 1365
              ? '北区大街'
              : point.z > 845
                ? '第三新东京市'
                : point.z > 251
                  ? '箱根山脊'
                  : point.z < 112
                    ? '南区商业街'
                    : '南区十字路口'
    if (el('atlas').open) atlas(t)
  }
  return { draw, atlas }
}
