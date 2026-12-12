import assert from 'node:assert/strict'
import { battlePointer } from '../src/pointer.js'

// 纯输入数据，不启动浏览器，也不连接系统指针。
const actions = []
const controller = battlePointer({
  turn: (x, y) => actions.push([x, y]),
  attack: (type) => actions.push(type),
  toggleLock: () => actions.push('target'),
})
const point = (x, button = 0) => ({ pointerId: 1, clientX: x, clientY: 40, button, preventDefault() {} })
controller.move(point(90), 90, 0)
controller.up(point(90))
assert.deepEqual(actions, [])
controller.down(point(10))
controller.move(point(20), 10, 0)
controller.up(point(20))
controller.move(point(100), 80, 0)
assert.deepEqual(actions, [[10, 0]])
controller.down(point(15))
controller.cancel()
controller.up(point(15))
assert.equal(actions.length, 1)
controller.down(point(15))
controller.up(point(15))
controller.down(point(15, 2))
controller.down(point(15, 1))
assert.deepEqual(actions, [[10, 0], 'light', 'heavy', 'target'])
console.log('Only explicit gestures change the camera or attack')
