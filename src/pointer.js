// 只响应画布内开始的手势。悬停、移出、切换窗口都不产生攻击或转向。
export function battlePointer({ turn, attack, toggleLock }) {
  let gesture = null
  function cancel() {
    gesture = null
  }
  function down(e) {
    if (e.button === 1) {
      e.preventDefault()
      toggleLock()
    } else if (e.button === 2) {
      attack('heavy')
    } else if (e.button === 0) {
      gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false }
    }
  }
  function move(e, dx, dy) {
    if (!gesture || gesture.id !== e.pointerId) return
    if (Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) > 4) gesture.dragging = true
    if (gesture.dragging) turn(dx, dy)
  }
  function up(e) {
    if (!gesture || gesture.id !== e.pointerId) return
    const tap =
      !gesture.dragging && e.button === 0 && Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y) <= 4
    cancel()
    if (tap) attack('light')
  }
  return { down, move, up, cancel }
}
