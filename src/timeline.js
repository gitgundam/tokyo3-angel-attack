import { clamp } from './shape.js'
import { duration, beats, landmarks, chapterAt } from './chronology.js'
import { icon } from './icons.js'

const id = (name) => document.getElementById(name)
const number = (i) => String(i + 1).padStart(2, '0')
const percent = (value) => (100 * value) / duration + '%'

export function eventStrip({ begin, seek, end, freeze }) {
  const panel = id('timeline')
  const track = id('event-axis')
  const handle = id('clock')
  const current = id('epoch')
  const info = id('epoch-tip')
  const chapters = id('chapters')
  const list = id('chapter-list')
  const previous = id('previous-event')
  const next = id('next-event')
  const toggle = id('time-toggle')
  const pace = id('pace')
  const speeds = [1, 2, 4, 8]
  let rate = 0,
    sec = 0,
    chapter = -1,
    drag = null,
    wheel = 0
  handle.max = duration
  function speed(i) {
    rate = i % speeds.length
    pace.textContent = speeds[rate] + '×'
    pace.setAttribute('aria-label', '时间流速 ' + pace.textContent + '，点击切换')
  }
  pace.onclick = () => speed(rate + 1)
  toggle.onclick = freeze

  function openList(open) {
    list.hidden = !open
    chapters.setAttribute('aria-expanded', String(open))
    info.hidden = true
  }
  function jump(value) {
    if (drag) return
    openList(false)
    begin()
    seek(clamp(value, 0, duration))
    end()
  }
  const buttons = beats.map(([at, , label], i) => {
    const item = document.createElement('button')
    const num = document.createElement('b')
    num.textContent = number(i)
    item.append(num, label)
    item.onclick = () => {
      jump(at)
      chapters.focus({ preventScroll: true })
    }
    list.append(item)
    return item
  })
  const stations = landmarks.map(([at, text]) => {
    const node = document.createElement('span')
    node.textContent = text
    node.style.left = percent(at)
    id('landmarks').append(node)
    return node
  })
  chapters.onclick = () => {
    if (drag) return
    openList(list.hidden)
    if (!list.hidden) buttons[chapter].focus({ preventScroll: true })
  }
  previous.onclick = () => jump(beats[Math.max(0, chapter - 1)][0])
  next.onclick = () => jump(beats[Math.min(chapter + 1, beats.length - 1)][0])
  addEventListener(
    'pointerdown',
    (e) => {
      if (!list.hidden && !list.contains(e.target) && !chapters.contains(e.target)) openList(false)
    },
    true,
  )
  panel.addEventListener('focusout', (e) => {
    if (!panel.contains(e.relatedTarget)) openList(false)
  })
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || list.hidden) return
    e.stopPropagation()
    openList(false)
    chapters.focus({ preventScroll: true })
  })
  function caption(value) {
    info.hidden = false
    info.firstElementChild.textContent = beats[chapterAt(value)][2]
    info.children[1].textContent = ((value * 100) / duration).toFixed(drag?.fine ? 1 : 0) + '%'
    info.lastElementChild.textContent = !drag
      ? ''
      : drag.fine
        ? '微调 · 1/6'
        : drag.touch
          ? '上滑微调'
          : 'Shift 微调'
    track.style.setProperty('--preview', percent(value))
  }
  function station(raw, width, y, touch) {
    const closest = landmarks.reduce((a, b) => (Math.abs(b[0] - raw) < Math.abs(a[0] - raw) ? b : a))
    const radius = y > 23 ? 19 : touch ? 13 : 9
    return (Math.abs(closest[0] - raw) * width) / duration <= radius ? closest[0] : raw
  }
  function valueAt(e) {
    const rect = track.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const raw = clamp(x / rect.width) * duration
    if (!drag) return station(raw, rect.width, y, false)
    const delta = e.clientX - drag.x
    // 松开前一直保持微调，避免抬手时手指回到轨道上导致时间跳走。
    if (!drag.fine && (e.shiftKey || drag.y - e.clientY > 47)) {
      drag.fine = { x: drag.lastX, value: drag.lastValue }
      track.classList.add('fine')
    }
    if (drag.fine)
      return clamp(drag.fine.value + ((e.clientX - drag.fine.x) * duration) / (6 * rect.width), 0, duration)
    if (Math.abs(delta) > 3) drag.moved = true
    if (!drag.moved) return drag.start
    if (!drag.held || raw === 0 || raw === duration) return raw
    const relative = drag.start + (delta * duration) / rect.width
    return clamp(raw + (relative - raw) * clamp(1 - Math.abs(delta) / 20), 0, duration)
  }
  function preview(e) {
    const value = valueAt(e)
    if (drag) {
      drag.lastX = e.clientX
      drag.lastValue = value
      seek(value)
    }
    caption(value)
  }
  handle.onpointerdown = (e) => {
    if (drag || e.button !== 0) return
    e.preventDefault()
    const rect = track.getBoundingClientRect()
    const held = e.clientY < rect.top + 24 && Math.abs(e.clientX - rect.left - (sec * rect.width) / duration) < 9
    const touch = e.pointerType === 'touch'
    const raw = clamp((e.clientX - rect.left) / rect.width) * duration
    const start = held ? sec : station(raw, rect.width, e.clientY - rect.top, touch)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start, held, touch, lastX: e.clientX, lastValue: start }
    handle.setPointerCapture(e.pointerId)
    track.classList.add('changing')
    begin()
    preview(e)
  }
  handle.onpointermove = (e) => {
    if (drag ? e.pointerId === drag.id : e.pointerType !== 'touch' && list.hidden) preview(e)
  }
  handle.onpointerleave = () => {
    if (!drag) info.hidden = true
  }
  function finish(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return
    if (e?.type === 'pointerup') seek(valueAt(e))
    drag = null
    track.classList.remove('changing', 'fine')
    info.hidden = true
    end()
  }
  handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = finish
  function dismiss() {
    finish()
    openList(false)
  }
  addEventListener('blur', dismiss)
  handle.oninput = () => {
    if (!drag) jump(+handle.value)
  }
  handle.onwheel = (e) => {
    e.preventDefault()
    if (drag) return
    wheel += (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 24 : 1)
    if (Math.abs(wheel) >= 30) {
      jump(sec + Math.sign(wheel) * (e.shiftKey ? 0.5 : 3))
      caption(sec)
      wheel = 0
    }
  }
  handle.onkeydown = (e) => {
    const delta = e.shiftKey ? 0.5 : 4
    const keys = {
      Home: 0,
      End: duration,
      ArrowLeft: sec - delta,
      ArrowRight: sec + delta,
      ArrowUp: sec + delta,
      ArrowDown: sec - delta,
      PageDown: sec - 20,
      PageUp: sec + 20,
    }
    if (keys[e.key] === undefined) return
    e.preventDefault()
    e.stopPropagation()
    jump(keys[e.key])
  }
  toggle.dataset.tip = '暂停时间 T'
  return {
    dismiss,
    resetSpeed() {
      speed(0)
    },
    get speed() {
      return speeds[rate]
    },
    setPaused(paused) {
      toggle.firstElementChild.innerHTML = icon(paused ? 'play' : 'pause')
      toggle.setAttribute('aria-label', paused ? '继续播放' : '暂停时间')
      toggle.dataset.tip = (paused ? '继续播放' : '暂停时间') + ' T'
      toggle.classList.toggle('paused', paused)
    },
    update(value) {
      sec = clamp(value, 0, duration)
      const idx = chapterAt(sec)
      if (chapter !== idx) {
        if (chapter >= 0) buttons[chapter].removeAttribute('aria-current')
        chapter = idx
        buttons[chapter].setAttribute('aria-current', 'step')
        current.textContent = beats[idx][2]
        id('chapter-no').textContent = number(idx)
        chapters.setAttribute('aria-label', current.textContent + '，选择事件')
        id('next-label').textContent = beats[idx + 1] ? '下一段　' + beats[idx + 1][2] : ''
        previous.disabled = idx === 0
        next.disabled = idx === beats.length - 1
        previous.dataset.tip = previous.disabled ? '已在起点' : '上一事件 · ' + beats[idx - 1][2]
        next.dataset.tip = next.disabled ? '已在终点' : '下一事件 · ' + beats[idx + 1][2]
      }
      for (let i = 0; i < stations.length; i++) {
        const past = sec >= landmarks[i][0]
        stations[i].classList.toggle('past', past)
        stations[i].classList.toggle('here', past && (!landmarks[i + 1] || sec < landmarks[i + 1][0]))
      }
      track.style.setProperty('--now', percent(sec))
      handle.value = sec
      handle.setAttribute('aria-valuetext', current.textContent + ' ' + Math.round((sec / duration) * 100) + '%')
    },
  }
}
