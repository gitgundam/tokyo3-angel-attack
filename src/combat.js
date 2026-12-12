import { icon } from './icons.js'
import { battlePointer } from './pointer.js'
import { Encounter, heroVitals, bossVitals, guardCost } from './duel.js'
import { clamp } from './shape.js'

const id = (name) => document.getElementById(name)
function label(el, value) {
  const text = String(value)
  if (el.textContent !== text) el.textContent = text
}
function hide(el, hidden) {
  if (el.hidden !== hidden) el.hidden = hidden
}
const bindings = {
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyE: 'pulse',
  Space: 'dodge',
  ShiftLeft: 'guard',
  ShiftRight: 'guard',
}
const motionKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
const sounds = {
  strike: 'burst',
  swing: 'pass',
  dash: 'boost',
  heel: 'servo',
  warn: 'charge',
  laser: 'laser',
  blast: 'crash',
  hurt: 'step',
  rail: 'lift',
  dust: 'step',
  pulse: 'lift',
  lose: 'collapse',
  parry: 'parry',
  shatter: 'shatter',
  shield: 'shield',
  heal: 'charge',
  win: 'clear',
}

export function combatController({ arena, cameras, stage, enableSound, muted, sound, leave, draw }) {
  const keys = cameras.keys,
    stick = cameras.stick
  const bar = (name, n) => {
    id(name).style.transform = 'scaleX(' + clamp(n) + ')'
  }
  let game = null,
    paused = false,
    sourceKeys = new Set(),
    inputMap = new Map()
  const card = id('round-card'),
    area = id('fight'),
    buttons = Array.from(document.querySelectorAll('[data-act]'))
  const hint = id('battle-notice')
  let inspecting = false
  const view = arena.vp
  const lockButton = id('target-lock')
  const touch = matchMedia('(pointer:coarse)').matches
  const gesture = battlePointer({ turn: view.turn, attack: press, toggleLock })
  const syncPlaying = () => {
    document.body.classList.toggle('playing', !!game && !game.ended && !paused && !inspecting && !document.hidden)
  }
  function inspection(active) {
    inspecting = active
    clean()
    syncPlaying()
  }
  const clean = () => {
    keys.clear()
    stick.x = stick.y = 0
    gesture.cancel()
    sourceKeys.clear()
    inputMap.clear()
    id('stick').firstElementChild.style.transform = ''
    if (game) {
      game.input = { x: 0, y: 0, guard: false, light: false }
      game.queue = null
      game.startRequested = false
      game.guardTap = 0
    }
  }
  function start() {
    id('view-toggle').classList.remove('active')
    game = new Encounter()
    paused = false
    clean()
    view.reset()
    arena.setVisible(true)
    if (!muted()) {
      sound.stop()
      sound.start(138)
    }
    area.hidden = false
    card.hidden = true
    document.body.classList.add('in-battle')
    document.activeElement?.blur()
    hint.hidden = true
    show()
  }
  function exit() {
    if (!game) return
    clean()
    game = null
    paused = false
    syncPlaying()
    document.body.classList.remove('in-battle', 'launching')
    area.hidden = true
    card.hidden = true
    arena.setVisible(false)
    leave()
  }
  function pause(value = !paused) {
    if (!game || game.ended) return
    paused = value
    clean()
    show()
    if (paused) sound.stop()
    else if (!muted()) sound.start(138 + game.age)
  }
  function camera() {
    if (!game || paused) return
    view.overhead()
    id('view-toggle').classList.toggle('active', view.high)
  }
  function toggleLock() {
    if (!game || paused || game.ended || game.round === 'launch') return
    if (view.high) view.recenter()
    else view.toggleLock()
    id('view-toggle').classList.toggle('active', view.high)
  }
  lockButton.onclick = toggleLock
  id('retire').onclick = id('exit-duel').onclick = exit
  id('view-toggle').onclick = camera
  id('pause-fight').onclick = () => pause()
  id('again').onclick = () => {
    if (paused) pause(false)
    else {
      start()
      game.skipLaunch()
      show()
    }
  }
  const pressed = (name) =>
    Array.from(inputMap.values()).includes(name) || Array.from(sourceKeys).some((code) => bindings[code] === name)
  function press(action) {
    if (!game || paused || game.ended || game.round === 'launch') return
    enableSound()
    sampleInput()
    game.command(action)
  }
  for (const btn of buttons) {
    const name = btn.dataset.act
    btn.oncontextmenu = (e) => e.preventDefault()
    btn.onpointerdown = (e) => {
      e.preventDefault()
      btn.setPointerCapture(e.pointerId)
      inputMap.set(e.pointerId, name)
      press(name)
    }
    btn.onlostpointercapture = (e) => inputMap.delete(e.pointerId)
    btn.onclick = (e) => {
      if (!e.detail) press(name)
    }
  }
  id('skip-launch').onclick = () => {
    if (game?.round !== 'launch' || paused) return
    game.skipLaunch()
    clean()
    show()
  }
  function keyDown(e) {
    if (!game) return false
    const code = e.code
    if (code === 'KeyM' || code === 'KeyF') return false
    if (!e.repeat) {
      if (code === 'Escape') {
        if (game.ended) exit()
        else pause()
      } else if (code === 'KeyP' || code === 'KeyT') pause()
      else if (code === 'Enter' && (game.ended || paused)) id('again').click()
      else if (!game.ended && !paused) {
        if (code === 'Enter') id('skip-launch').click()
        if (code === 'KeyV') camera()
        if (code === 'KeyQ') toggleLock()
        if (code === 'KeyR') {
          view.recenter()
          id('view-toggle').classList.remove('active')
        }
        if (motionKeys.includes(code)) {
          enableSound()
          keys.add(code)
        }
        if (bindings[code] && game.round !== 'launch') {
          sourceKeys.add(code)
          press(bindings[code])
        }
      }
    }
    e.preventDefault()
    return true
  }
  function keyUp(e) {
    sourceKeys.delete(e.code)
  }
  function pointerDown(e) {
    if (!paused && !game.ended && game.round !== 'launch') gesture.down(e)
  }
  function advice(h, b) {
    if (game.round === 'last') {
      const a = b.action
      if (a.spent) return ''
      if (game.range >= a.spec.radius) return '保持距离'
      if (h.guard) return '力场已展开'
      if (game.input.guard && h.energy < guardCost && a.wind - a.age > (guardCost - h.energy) / 23 + 0.12)
        return '体力恢复中 · 继续按住格挡'
      return '撤出红圈还需 ' + Math.ceil(a.spec.radius - game.range) + ' 米'
    }
    if (game.ended || game.round === 'launch') return ''
    if (game.input.guard && h.energy < guardCost) return '体力恢复中 · 继续按住格挡'
    if (game.feedbackTime > 0) return game.feedback
    if (!view.locked || view.high) {
      if (game.round === 'ready') return touch ? '按镜头方向移动 · 点距离重新锁定' : '按镜头方向移动 · R 重新锁定'
      if (game.input.forward?.dot(b.pos.clone().sub(h.pos)) < 0)
        return touch ? '点上方距离锁定使徒' : '按 R 锁定使徒'
    } else {
      if (game.round === 'ready') return touch ? '上推摇杆接近 · 配合闪避突进' : 'W 接近 · 方向键 + 空格突进'
      if (game.range > 102) return touch ? '向前闪避可快速接近' : 'W + 空格 · 快速接近'
    }
    if (b.field) return touch ? '重击破开 A.T. 力场' : 'K 重击破开 A.T. 力场'
    return h.charge >= 100 ? '共振已就绪' : ''
  }
  function updateLock() {
    const mode = view.high ? '俯视' : view.locked ? '锁定' : '自由'
    const glyph = lockButton.firstElementChild
    if (lockButton.dataset.mode !== mode) {
      lockButton.dataset.mode = mode
      lockButton.setAttribute('aria-pressed', String(mode === '锁定'))
      lockButton.setAttribute('aria-label', mode === '锁定' ? '解除锁定' : '锁定使徒')
      glyph.innerHTML = icon(mode === '锁定' ? 'focus' : 'arrow')
      glyph.style.transform = ''
      label(lockButton.querySelector('span'), mode)
    }
    if (mode !== '锁定') glyph.style.transform = 'rotate(' + view.bearing(game) + 'rad)'
  }
  function show() {
    const opening = game.round === 'launch'
    document.body.classList.toggle('launching', opening)
    hide(id('skip-launch'), !opening || paused)
    syncPlaying()
    const h = game.hero,
      b = game.boss
    label(id('health'), Math.round(h.hp) + ' / ' + heroVitals.hp)
    label(id('boss-health'), Math.round(b.hp) + ' / ' + bossVitals.hp)
    bar('health-bar', h.hp / heroVitals.hp)
    bar('boss-bar', b.hp / bossVitals.hp)
    bar('barrier', b.field / bossVitals.field)
    bar('stamina', h.energy / 100)
    label(id('energy'), Math.floor(h.energy))
    label(
      id('barrier-desc'),
      b.field > 0
        ? 'A.T. 力场 ' + Math.ceil((b.field / bossVitals.field) * 100) + '%'
        : b.hp === 0
          ? '核心崩溃'
          : '核心暴露',
    )
    label(id('separation'), Math.round(game.range))
    updateLock()
    label(id('charge'), Math.floor(h.charge) + '%')
    for (const btn of buttons) {
      const key = btn.dataset.act
      const attacking = key === 'light' && ['jab', 'kick', 'hook'].includes(h.action?.kind)
      btn.classList.toggle(
        'active',
        key === 'guard' ? h.guard : pressed(key) || key === h.action?.kind || attacking,
      )
      btn.classList.toggle('full', key === 'pulse' && h.charge >= 100)
      const part =
        key === 'pulse'
          ? h.charge / 100
          : key === 'guard'
            ? h.energy / guardCost
            : key === 'dodge'
              ? Math.min(1 - h.dodge / 0.53, h.energy / 21)
              : key === 'heavy'
                ? h.energy / 17
                : 1
      btn.style.setProperty('--cd', clamp(part))
    }
    const a = b.action
    hide(hint, !a || game.ended)
    if (!hint.hidden) {
      const final = a.kind === 'final'
      const safe = game.range >= a.spec.radius || h.guard
      label(
        hint.firstElementChild,
        final && !a.spent ? '自爆 ' + (a.wind - a.age).toFixed(1) + ' s' : a.spec.label,
      )
      label(
        hint.children[1],
        final
          ? a.spent
            ? h.hp > 0
              ? '防御成功'
              : '受到直击'
            : game.range >= a.spec.radius
              ? '已脱离范围'
              : safe
                ? '保持格挡'
                : h.energy < guardCost
                  ? '体力不足 · 后撤'
                  : '后撤或按住格挡'
          : a.spent && a.kind !== 'shield'
            ? '反击窗口'
            : a.spec.warn,
      )
      const level = (final ? safe : a.spent || a.kind === 'shield') ? 'guard' : 'warn'
      if (hint.dataset.level !== level) hint.dataset.level = level
      hint.style.setProperty('--warn', a.progress)
    }
    hide(id('hits'), game.streak < 2 || game.ended)
    label(id('hits').firstElementChild, game.streak)
    label(id('callout'), advice(h, b))
    area.style.setProperty('--hit', game.red)
    hide(card, !paused && !game.ended)
    if (!card.hidden) {
      label(id('result-code'), paused ? 'PAUSED' : game.round === 'won' ? 'MISSION COMPLETE' : 'SIGNAL LOST')
      label(id('result-title'), paused ? '战斗暂停' : game.round === 'won' ? '使徒已击退' : '机体失去响应')
      label(
        id('result-text'),
        paused
          ? touch
            ? '点距离切换锁定 · 摇杆加闪避突进 · 松开摇杆闪避后撤'
            : 'Q 切换锁定 · R 回正 · 方向加空格突进 · Shift 格挡'
          : '命中 ' + game.hits + ' 次　最高 ' + game.best + ' 连击　精准格挡 ' + game.perfect + ' 次',
      )
      label(id('again'), paused ? '继续战斗' : '再战一次')
    }
  }
  function sampleInput() {
    const axis = (a, b) => Number(keys.has(a) || keys.has(b))
    game.input.x = stick.x + axis('KeyD', 'ArrowRight') - axis('KeyA', 'ArrowLeft')
    game.input.y = stick.y + axis('KeyW', 'ArrowUp') - axis('KeyS', 'ArrowDown')
    game.input.guard = pressed('guard')
    game.input.light = pressed('light')
    view.input(game.input)
  }
  function tick(dt) {
    if (!game) return
    dt = paused ? 0 : dt
    sampleInput()
    game.update(dt)
    draw(138 + game.age, dt, game.age, game)
    if (!paused) {
      for (const event of game.events) {
        if (!event.played && !muted() && sounds[event.type])
          sound.effect(sounds[event.type], stage.camera, event.pos)
        event.played = true
      }
    }
    show()
  }
  return {
    start,
    exit,
    pause,
    keyDown,
    keyUp,
    pointerDown,
    pointerMove: gesture.move,
    pointerUp: gesture.up,
    inspection,
    cancelPointer: gesture.cancel,
    tick,
    clean,
    get active() {
      return !!game
    },
    get paused() {
      return paused
    },
  }
}
