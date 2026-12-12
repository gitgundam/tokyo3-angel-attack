import { bindSkins } from './rig-import.js'
import { inspection } from './inspection.js'
import { combatController } from './combat.js'
import { FIRST, duration, eventTime } from './chronology.js'
import { eventStrip } from './timeline.js'
import * as T from 'three'
import { icon } from './icons.js'
import { radar } from './radar.js'
import { soundtrack } from './sound.js'
import { places } from './camera.js'
import { motion } from './angel.js'
import { vec, clamp, min, max } from './shape.js'

const id = (name) => document.getElementById(name)
const keyHelp = {
  street:
    '<span><b><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></b>移动</span><span><kbd>Shift</kbd>奔跑</span><span><i>' +
    icon('mouse') +
    '</i>拖动环顾</span><span><kbd>V</kbd>切换视角</span>',
  god:
    '<span><kbd>WASD</kbd>自由漫游</span><span><i>' +
    icon('mouse') +
    '</i>拖动环绕</span><span>滚轮缩放</span><span><kbd>V</kbd>切换视角</span>',
  roam: '<span><kbd>WASD</kbd>飞行</span><span><kbd>Q</kbd><kbd>E</kbd>升降</span><span><kbd>Shift</kbd>加速</span><span><kbd>R</kbd>恢复跟随</span>',
}
const viewModes = ['god', 'roam', 'street']
function status(t) {
  if (t < -34) return '水下发现巨影'
  if (t < -21) return '正在靠岸'
  if (t < -10) return '进入山谷'
  if (t < 11.65) return '突破外围防线'
  if (t < 25.9) return '空中迎击'
  if (t < 29.4) return '使徒抬起手臂'
  if (t < 35.03) return '战机坠落'
  if (t < 39) return '跃向街口'
  if (t < 47) return '正在推进'
  if (t < 51) return '机群撤离'
  if (t < 55.5) return '目标停止移动'
  if (t < 59) return '核心重新活跃'
  if (t < 65) return '向山顶推进'
  if (t < 67) return '山脊上出现强光'
  if (t < 75) return '接近第三新东京市'
  if (t < 120) return '市区遭袭'
  return '使徒滞留市区'
}

export function enter({ stage, map, cameras, fleet, draw, arena }) {
  const body = document.body,
    canvas = id('scene'),
    manual = id('manual'),
    atlas = id('atlas')
  const nav = radar(map, cameras, fleet),
    audio = soundtrack(map)
  let time = FIRST,
    seconds = 0,
    draggingTime = false,
    life = 0,
    prev = 0,
    frozen = false,
    muted = true,
    initialized = false,
    visible = true,
    quality = 1
  let restoreTimer,
    noticeTimer,
    tipTimer,
    lastHUD = -1

  const dialog = () => manual.open || atlas.open
  const pointers = new Map()
  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon)
  function notice(message) {
    clearTimeout(noticeTimer)
    id('toast').textContent = message
    id('toast').classList.add('show')
    noticeTimer = setTimeout(() => id('toast').classList.remove('show'), 2350)
  }
  function tips(delay = 11000) {
    const help = id('tips')
    help.innerHTML = keyHelp[cameras.mode]
    help.classList.remove('fade')
    clearTimeout(tipTimer)
    tipTimer = setTimeout(() => help.classList.add('fade'), delay)
  }
  function syncMode() {
    const mode = cameras.mode
    body.dataset.mode = mode
    body.classList.toggle('god', mode === 'god')
    body.classList.toggle('roaming', mode === 'roam')
    for (const name of viewModes) id(name).setAttribute('aria-pressed', String(mode === name))
    const label = cameras.overhead ? '跟随使徒' : '看向使徒'
    id('focus').querySelector('span').textContent = label
    id('focus').setAttribute('aria-label', label)
    id('focus').dataset.tip = label + ' R'
    id('altitude').hidden = !cameras.roaming
    id('atlas-tip').textContent = cameras.roaming
      ? '选择地点飞到上空，保留漫游视角。'
      : '点击地图或选择街区，落到附近的空地。'
    nav.draw(time)
    tips(7500)
    lastHUD = -1
  }
  function select(mode) {
    clear()
    cameras.select(mode, time)
    syncMode()
  }
  function goto(x, z, message, openView = false, landHere = false) {
    if (atlas.open) atlas.close()
    if (cameras.roaming && !landHere) cameras.flyTo(x, z)
    else cameras.setPlace(x, z, time, openView)
    syncMode()
    if (message) notice(message)
  }
  const strip = eventStrip({
    freeze,
    begin() {
      draggingTime = true
      if (!muted) audio.stop()
      id('toast').classList.remove('show')
    },
    seek(value) {
      seconds = value
      time = eventTime(seconds)
      strip.update(seconds)
      lastHUD = -1
    },
    end() {
      draggingTime = false
      prev = 0
      if (!frozen && !muted && !document.hidden) audio.start(time)
    },
  })
  const viewer = inspection(stage, arena)
  bindSkins(arena)
  const battle = combatController({
    arena,
    cameras,
    stage,
    enableSound,
    muted: () => muted,
    sound: audio,
    draw,
    leave() {
      // 战斗使用独立计时。只在已到终点或马上又会触发出击时重播。
      const replay = duration - seconds <= 2 * strip.speed
      if (replay) {
        seconds = life = 0
        strip.resetSpeed()
      }
      time = eventTime(seconds)
      setFrozen(false)
      strip.update(seconds)
      if (replay) {
        select('god')
        notice('已回到海岸 · 事件重新开始')
      }
      if (!muted) {
        audio.stop()
        audio.start(time)
      }
      prev = 0
      lastHUD = -1
      clear()
      tips(6000)
    },
  })
  function inspect() {
    if (viewer.active) return
    strip.dismiss()
    if (manual.open) manual.close()
    clear()
    if (battle.active) battle.inspection(true)
    id('toast').classList.remove('show')
    audio.stop()
    viewer.enter()
    id('hangar-play').lastElementChild.textContent = battle.active
      ? '回到对战'
      : id('deploy').getAttribute('aria-label')
  }
  function closeInspection() {
    if (!viewer.active) return
    viewer.exit(battle.active)
    if (battle.active) battle.inspection(false)
    clear()
    prev = 0
    if (!muted && !frozen && !battle.paused) audio.start(time)
  }
  function drive() {
    closeInspection()
    if (!battle.active) {
      enableSound()
      deploy()
    }
  }
  id('inspect').onclick = id('suit-view').onclick = inspect
  id('hangar-close').onclick = closeInspection
  id('hangar-play').onclick = drive
  function deploy() {
    if (battle.active) return
    strip.dismiss()
    if (!visible) clean()
    if (dialog()) {
      manual.close()
      atlas.close()
    }
    id('toast').classList.remove('show')
    clear()
    battle.start()
    prev = 0
  }
  id('deploy').onclick = () => {
    enableSound()
    deploy()
  }
  function nearby() {
    const { z } = motion(time)
    if (timelineRegion() === 'coast') goto(places[0][1], places[0][2], '已抵达海岸观测台')
    else if (time < -5) goto(-1.9, z + 119, '已抵达山谷入口', true)
    else if (time < 46) goto(-1.9, z + 109, '已到达使徒附近', true)
    else if (time < 64.8) goto(-11, z + 120, '已抵达箱根山路', true)
    else if (time < 67.55) goto(-62, 476, '已抵达山脊西侧', true)
    else if (time < 70) goto(1, z + 144, '已抵达山路南口', true)
    else goto(-1.9, z + 111, '已到达使徒附近', true)
  }
  function timelineRegion() {
    return time < -21 ? 'coast' : time < -5 ? 'valley' : time < 46 ? 'street' : time < 70 ? 'ridge' : 'city'
  }
  function restart() {
    time = FIRST
    life = seconds = prev = 0
    strip.update(0)
    setFrozen(false)
    if (initialized) {
      audio.stop()
      if (!muted) audio.start(FIRST)
    }
    if (manual.open) manual.close()
    cameras.setPlace(places[0][1], places[0][2], FIRST)
    strip.resetSpeed()
    select('god')
    notice('已回到海岸上空')
  }
  function setFrozen(value) {
    frozen = value
    strip.setPaused(frozen)
    id('pause-badge').hidden = !frozen
    id('freeze').querySelector('span').textContent = frozen ? '恢复时间' : '冻结时间'
  }
  function freeze() {
    setFrozen(!frozen)
    if (manual.open) manual.close()
    if (frozen) audio.stop()
    else if (!muted) audio.start(time)
    prev = 0
  }
  function toggleSound(force) {
    muted = force === true ? false : !muted
    initialized = true
    if (muted) audio.stop()
    else if (!frozen) audio.start(time)
    let label = muted ? '开启声音' : '静音'
    id('sound').title = ''
    id('sound').setAttribute('aria-label', label)
    id('sound').dataset.tip = label + ' M'
    id('sound').firstElementChild.innerHTML = icon(muted ? 'muted' : 'sound')
  }
  function enableSound() {
    if (!initialized && !frozen) toggleSound(true)
  }
  function updateFull() {
    const full = !!(document.fullscreenElement || document.webkitFullscreenElement)
    id('fullscreen').setAttribute('aria-label', full ? '退出全屏' : '全屏')
    id('fullscreen').dataset.tip = full ? '退出全屏 F' : '全屏 F'
    id('fullscreen').firstElementChild.innerHTML = icon(full ? 'contract' : 'expand')
  }
  // Outside combat the canvas goes quiet when the user stops moving the
  // mouse. Controls stay discoverable as soon as it moves again.
  let quietTimer
  function wakeCursor() {
    clearTimeout(quietTimer)
    body.classList.remove('quiet-pointer')
    quietTimer = setTimeout(() => body.classList.add('quiet-pointer'), 1400)
  }
  addEventListener('pointermove', wakeCursor)
  addEventListener('pointerdown', wakeCursor)
  wakeCursor()
  function reveal() {
    if (visible) return
    clearTimeout(restoreTimer)
    id('restore').style.opacity = ''
    restoreTimer = setTimeout(() => {
      if (!visible) id('restore').style.opacity = '0'
    }, 1750)
  }
  addEventListener('pointermove', reveal)
  addEventListener('pointerdown', reveal)
  function clean() {
    strip.dismiss()
    visible = !visible
    id('hud').hidden = !visible
    id('restore').hidden = visible
    if (manual.open) manual.close()
    if (visible) tips(4000)
    else reveal()
  }
  async function full() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.webkitFullscreenElement) document.webkitExitFullscreen()
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
      else if (document.documentElement.webkitRequestFullscreen) document.documentElement.webkitRequestFullscreen()
      else clean()
    } catch {
      clean()
    }
    updateFull()
  }
  function center() {
    cameras.centerView(time)
    syncMode()
    notice(cameras.overhead ? '正在跟随使徒' : '已面向使徒 · 拖动可自由环顾')
  }
  function clear() {
    cameras.clear()
    pointers.clear()
    id('stick').firstElementChild.style.transform = ''
  }
  function showDialog(el) {
    strip.dismiss()
    if (el.open) {
      el.close()
      return
    }
    clear()
    el.showModal()
    if (el === atlas) nav.atlas(time)
  }
  for (const el of [atlas, manual]) {
    el.querySelector('.close').onclick = () => el.close()
    el.onclick = (e) => {
      const r = el.getBoundingClientRect()
      if (
        e.target === el &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      )
        el.close()
    }
    el.onclose = () => {
      document.activeElement?.blur()
      clear()
    }
  }
  for (const mode of viewModes)
    id(mode).onclick = () => {
      select(mode)
      enableSound()
    }
  id('guide').onclick = () => showDialog(manual)
  id('fullscreen').onclick = full
  id('sound').onclick = () => toggleSound()
  id('focus').onclick = center
  id('follow').onclick = id('nearby').onclick = nearby
  id('clean').onclick = id('restore').onclick = clean
  id('restart').onclick = restart
  id('freeze').onclick = freeze
  id('map').onclick = id('hop').onclick = () => showDialog(atlas)
  id('jump').onpointerdown = (e) => {
    e.preventDefault()
    cameras.leap()
  }
  places.forEach(([label, x, z], i) => {
    const el = document.createElement('button')
    el.innerHTML = '<b>0' + (i + 1) + '</b> ' + label
    el.onclick = () => goto(x, z, '已抵达' + label)
    id('places').append(el)
  })
  id('overview').onclick = (e) => {
    const b = id('overview').getBoundingClientRect(),
      s = 2240 / b.height
    goto(
      (e.clientX - b.left - b.width / 2) * s,
      555 + (e.clientY - b.top - b.height * 0.5) * s,
      cameras.roaming ? '已飞到指定区域' : '已移到附近空地',
      true,
    )
  }
  function land(e) {
    if (!cameras.overhead) return
    const n = new T.Vector2((e.clientX / canvas.clientWidth) * 2 - 1, 1 - (e.clientY / canvas.clientHeight) * 2)
    const ray = new T.Raycaster()
    ray.setFromCamera(n, stage.camera)
    if (ray.ray.direction.y >= 0) {
      notice('请双击街面或山坡')
      return
    }
    const point = vec()
    let d = 0
    for (let i = 0; i < 840; i++) {
      ray.ray.at(d, point)
      const diff = point.y - map.ground(point.x, point.z)
      if (diff <= 0.2) break
      d += clamp(diff * 0.41, 0.25, 6.5)
    }
    if (point.z < -324 || point.z > 1640 || Math.abs(point.x) > 389) {
      notice('请选择城内或山脊上的位置')
      return
    }
    goto(point.x, point.z, '已到达街面', true, true)
  }
  let oldDistance = 0,
    mx = 0,
    my = 0
  const mid = () => {
    const [a, b] = pointers.values()
    return [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y)]
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (e.button === 0 || !battle.active) canvas.setPointerCapture(e.pointerId)
    if (viewer.active) {
      viewer.start(e)
      return
    }
    enableSound()
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (battle.active) {
      battle.pointerDown(e)
      if (e.button !== 0) pointers.delete(e.pointerId)
    }
    if (pointers.size === 2) {
      ;[mx, my, oldDistance] = mid()
      if (battle.active) battle.cancelPointer(e)
    }
  }
  canvas.onpointermove = (e) => {
    if (viewer.active) {
      viewer.move(e)
      return
    }
    const p = pointers.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    p.x = e.clientX
    p.y = e.clientY
    if (battle.active) {
      if (pointers.size === 2) {
        const [, , d] = mid()
        if (oldDistance > 3 && d > 3) arena.vp.zoom(Math.log(oldDistance / d) * 1000)
        oldDistance = d
      } else battle.pointerMove(e, dx, dy)
      return
    }
    if (pointers.size >= 2) {
      const [x, y, d] = mid()
      if (d > 3 && oldDistance > 3) cameras.zoom(Math.log(oldDistance / d) * 870)
      if (cameras.overhead) cameras.pan(x - mx, y - my)
      mx = x
      my = y
      oldDistance = d
    } else if (cameras.overhead && e.buttons === 2) cameras.pan(dx, dy)
    else cameras.turn(dx, dy)
  }
  canvas.onlostpointercapture = (e) => {
    viewer.end(e)
    if (battle.active && pointers.has(e.pointerId)) battle.cancelPointer()
    pointers.delete(e.pointerId)
  }
  canvas.onpointercancel = (e) => {
    if (battle.active) battle.cancelPointer(e)
    pointers.delete(e.pointerId)
  }
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (battle.active) battle.pointerUp(e)
  }
  canvas.ondblclick = (e) => {
    if (!battle.active && !viewer.active) land(e)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    if (viewer.active) {
      viewer.wheel(e.deltaY)
      return
    }
    if (battle.active) {
      arena.vp.zoom(e.deltaY)
      return
    }
    cameras.zoom(clamp(e.deltaY * (e.deltaMode === 1 ? 24 : 1), -345, 345))
  }
  for (const [name, code] of [
    ['ascend', 'Ascend'],
    ['descend', 'Descend'],
  ]) {
    const button = id(name)
    button.onpointerdown = (e) => {
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      cameras.keys.add(code)
      button.classList.add('pressed')
    }
    button.onlostpointercapture = () => {
      cameras.keys.delete(code)
      button.classList.remove('pressed')
    }
    button.oncontextmenu = (e) => e.preventDefault()
  }
  const stick = id('stick')
  function onStick(e) {
    if (!stick.hasPointerCapture(e.pointerId)) return
    const b = stick.getBoundingClientRect(),
      radius = b.width * 0.36
    const x = e.clientX - b.x - b.width * 0.5,
      y = e.clientY - b.y - b.height * 0.5,
      d = Math.hypot(x, y) / radius
    const ratio = max(1, d)
    cameras.stick.x = x / radius / ratio
    cameras.stick.y = -y / radius / ratio
    if (d > 1.07) cameras.keys.add('run')
    else cameras.keys.delete('run')
    stick.firstElementChild.style.transform = 'translate(' + x / ratio + 'px,' + y / ratio + 'px)'
  }
  stick.onpointerdown = (e) => {
    enableSound()
    stick.setPointerCapture(e.pointerId)
    onStick(e)
  }
  stick.onpointermove = onStick
  stick.onlostpointercapture = () => {
    cameras.stick.x = cameras.stick.y = 0
    cameras.keys.delete('run')
    stick.firstElementChild.style.transform = ''
  }
  const held = [
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
    'KeyQ',
    'KeyE',
    'ShiftLeft',
    'ShiftRight',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Space' && e.target.closest?.('#timeline button')) return
    if (dialog()) {
      if (e.code === 'KeyG' && atlas.open) atlas.close()
      if (e.key === '?' && manual.open) manual.close()
      return
    }
    if (viewer.active) {
      if (e.code === 'KeyC' && e.repeat) return
      if (e.code === 'KeyC' || e.code === 'Escape') closeInspection()
      else if (e.code === 'KeyB') drive()
      else if (e.code === 'KeyF') full()
      else viewer.key(e)
      if (e.code !== 'Tab') e.preventDefault()
      return
    }
    if (e.code === 'KeyC' && !e.repeat) {
      e.preventDefault()
      inspect()
      return
    }
    if (battle.keyDown(e)) return
    if (e.code === 'KeyB' && !e.repeat) {
      e.preventDefault()
      enableSound()
      deploy()
      return
    }
    if (e.key === 'Escape' && !visible) clean()
    if (cameras.overhead && e.code === 'Space') {
      e.preventDefault()
      cameras.keys.add('Space')
      return
    }
    if (held.includes(e.code)) {
      body.classList.add('quiet-pointer')
      e.preventDefault()
      enableSound()
      cameras.keys.add(e.code)
      return
    }
    if (e.repeat) return
    const actions = {
      KeyV: () => select(viewModes[(viewModes.indexOf(cameras.mode) + 1) % viewModes.length]),
      Digit1: () => select('god'),
      Digit2: () => select('roam'),
      Digit3: () => select('street'),
      KeyT: freeze,
      KeyJ: nearby,
      KeyG: () => showDialog(atlas),
      KeyM: toggleSound,
      KeyH: clean,
      KeyR: center,
      KeyF: full,
      Space: cameras.leap,
      Slash: () => showDialog(manual),
    }
    const action = actions[e.code]
    if (action) {
      if (
        e.code === 'Space' &&
        document.activeElement?.tagName === 'BUTTON' &&
        document.activeElement.matches(':focus-visible')
      )
        return
      e.preventDefault()
      if (e.code !== 'KeyM') enableSound()
      action()
    }
  })
  addEventListener('keyup', (e) => {
    cameras.keys.delete(e.code)
    battle.keyUp(e)
  })
  addEventListener('blur', () => {
    clear()
    if (battle.active) battle.pause(true)
  })
  addEventListener('resize', () => {
    stage.resize(quality)
    lastHUD = -1
  })
  document.addEventListener('fullscreenchange', updateFull)
  document.addEventListener('webkitfullscreenchange', updateFull)
  document.addEventListener('visibilitychange', () => {
    clear()
    prev = 0
    if (document.hidden) {
      audio.stop()
      if (battle.active) battle.pause(true)
    } else if (!muted && !frozen && !battle.paused && !viewer.active) audio.start(time)
  })
  function hud() {
    if (body.dataset.mode !== cameras.mode) syncMode()
    else nav.draw(time)
    const d = Math.abs(cameras.foot.z - motion(time).z)
    id('phase').textContent = status(time)
    const n = id('journey')
    const zone = timelineRegion()
    n.hidden =
      cameras.overhead ||
      !(d > 264 || (cameras.foot.z < -178 && time > -16) || (cameras.foot.z < 820 && time > 70.5))
    if (!n.hidden)
      id('nearby').querySelector('span').textContent = {
        coast: '回到海岸',
        valley: '前往山谷',
        street: '前往交战街区',
        ridge: '前往箱根山路',
        city: '前往第三新东京市',
      }[zone]
    strip.update(seconds)
  }
  let sum = 0,
    frames = 0
  function frame(now) {
    const dt = prev ? min(0.09, (now - prev) * 0.001) : 0
    prev = now
    if (dt > 0) {
      sum += dt
      if (++frames === 72) {
        let q = sum > 2.32 ? max(0.55, quality - 0.13) : sum < 1.42 ? min(1, quality + 0.05) : quality
        if (q !== quality) {
          quality = q
          stage.resize(quality)
        }
        frames = sum = 0
      }
    }
    if (viewer.active) {
      viewer.frame(dt)
      requestAnimationFrame(frame)
      return
    }
    life += dt
    if (battle.active) {
      battle.tick(dt)
      requestAnimationFrame(frame)
      return
    }
    if (!frozen && !draggingTime) {
      seconds += dt * strip.speed
      time = eventTime(seconds)
    }
    if (!draggingTime && !frozen && seconds >= duration && !dialog()) {
      deploy()
      battle.tick(0)
      requestAnimationFrame(frame)
      return
    }
    const actor = draw(time, dt, frozen ? time : life)
    if (!muted && !frozen && !draggingTime) audio.frame(time, stage.camera, actor)
    if (visible && (lastHUD < 0 || life - lastHUD > 0.05)) {
      lastHUD = life
      hud()
    }
    requestAnimationFrame(frame)
  }
  syncMode()
  tips(17000)
  draw(FIRST, 0, 0)
  hud()
  const host = location.href === 'about:srcdoc' ? window.parent : window
  function chooseView() {
    const hash = host.location.hash
    if (['#roam', '#street', '#god'].includes(hash)) {
      if (viewer.active) closeInspection()
      if (battle.active) battle.exit()
    }
    if (hash === '#roam') select('roam')
    if (hash === '#street') select('street')
    if (hash === '#god') select('god')
    if (hash === '#unit') inspect()
    if (hash === '#battle') drive()
  }
  host.addEventListener('hashchange', chooseView)
  chooseView()
  body.classList.add('ready')
  setTimeout(() => id('loading')?.remove(), 440)
  requestAnimationFrame(frame)
}
