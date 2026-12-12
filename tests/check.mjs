import './cameras.mjs'
import './duel.mjs'
import './pilot.mjs'
import './duel-view.mjs'
import './pointer.mjs'
import { example } from './rig-example.mjs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { FIRST, LAST, eventTime, elapsed, duration, passHeight } from '../src/chronology.js'
import { motion } from '../src/angel.js'
import { aircraftPosition } from '../src/fleet.js'
import { impacts } from '../src/damage.js'
import { cityMap } from '../src/terrain.js'
import { vec } from '../src/shape.js'
import { salvos } from '../src/action.js'
import '../build.mjs'

const html = readFileSync('dist/index.html', 'utf8')
assert(!/<video|<iframe|src=["']https?:/i.test(html))
assert(html.includes('id="clock"'))
assert(motion(FIRST).lift < -65 && motion(FIRST).z < -400)
assert(motion(-24).lift < 0 && motion(-20).lift === 0)
assert(motion(0).z === 0)
assert(motion(37).leap > 0.8 && motion(39).z === 138)
assert.equal(motion(52).z, motion(58).z)
assert(motion(65).lift > 75 && motion(65).lift === passHeight(motion(65).z))
for (let s = 0, z = -1e5; s <= duration; s += 0.1) {
  const t = eventTime(s)
  const now = motion(t)
  assert(now.z >= z - 1e-5)
  assert(Math.abs(elapsed(t) - s) < 0.00001)
  if (t >= 46) assert.equal(now.lift, passHeight(now.z))
  z = now.z
}
assert.equal(eventTime(0), FIRST)
assert.equal(eventTime(duration), LAST)
assert(motion(75).lift < 0.0001)
assert(motion(120).z > motion(80).z)
assert(motion(200).lift < 0.0001)
assert(salvos.every((e) => e.from.distanceTo(aircraftPosition(e.index, e.t)) < 0.001))
assert(impacts.some((p) => p.z > 1000 && Number.isFinite(p.at)))
const map = cityMap()
map.add(0, 0, 12, 12, 30)
assert(map.screened(vec(0, 2, 20), vec(0, 5, -20)))
assert(!map.screened(vec(0, 42, 20), vec(0, 45, -20)))
let spot = map.nearest(0, 0, vec(0, 14, -47))
assert(!map.blocked(...spot))
const pos = vec(0, 1, 16)
map.move(pos, 0, -30)
assert(pos.z > 6 && pos.z < 7)
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})
const errors = []
async function exercise(viewport, phone = false) {
  const tab = await browser.newPage({ offline: true, viewport, isMobile: phone, hasTouch: phone })
  await tab.addInitScript(() => {
    const createSource = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (element) {
      window.testMusic = element
      return createSource.call(this, element)
    }
    // 回归测试也不允许网页申请鼠标锁。
    Element.prototype.requestPointerLock = () => {
      throw new Error('Unexpected pointer lock request')
    }
  })
  tab.on('pageerror', (e) => errors.push(e.stack))
  tab.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 300))
  })
  tab.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('unexpected network access')
  })
  tab.setDefaultTimeout(30000)
  await tab.goto(pathToFileURL('dist/index.html').href)
  const frame = phone ? await tab.waitForSelector('#landscape-game') : null
  const page = frame ? await frame.contentFrame() : tab
  const click = (s) => (phone ? page.tap(s) : page.click(s))
  const key = (k) => tab.keyboard.press(k)
  const range = async () => +(await page.innerText('#distance'))
  const mode = async () => page.getAttribute('[aria-pressed="true"]', 'id')
  const picture = async () => {
    await page.waitForTimeout(200)
    return tab.screenshot({ type: 'png' })
  }
  await page.waitForSelector('body.ready')
  await page.waitForFunction(() => !document.querySelector('#loading'))
  await page.evaluate(() => document.fonts.ready)
  if (phone) {
    const landscape = { width:viewport.height, height:viewport.width }
    assert.deepEqual(await page.evaluate(()=>({width:innerWidth,height:innerHeight})),landscape)
    const start = await page.evaluate(()=>performance.timeOrigin)
    await tab.setViewportSize(landscape)
    await page.waitForTimeout(100)
    assert.equal(await page.evaluate(()=>performance.timeOrigin),start)
    viewport=landscape
  }
  assert.equal(await mode(), 'god')
  assert((await picture()).length > 45000)
  assert((await range()) > 100)
  await click('#sound')
  assert.equal(await page.getAttribute('#sound', 'aria-label'), '静音')
  await page.waitForFunction(() => window.testMusic?.currentTime > 0.1)
  assert(await page.evaluate(() => testMusic.loop && !testMusic.paused))
  await click('#sound')
  assert(await page.evaluate(() => testMusic.paused))
  await click('#guide')
  await click('#freeze')
  await page.waitForSelector('#pause-badge')
  const strip = page.locator('#clock')
  const axis = await strip.boundingBox()
  assert(axis.width > 260 && axis.height >= 44)
  assert.equal(await strip.getAttribute('aria-orientation'), 'horizontal')
  assert((await page.locator('.event-line').boundingBox()).height >= 7)
  assert((await page.locator('.epoch-thumb').boundingBox()).width >= 18)
  const rail = await page.locator('#event-axis').boundingBox()
  const axisY = rail.y + 13
  const scrub = async (start, end) => {
    const point = (f) => ({ x: rail.x + rail.width * f, y: axisY })
    if (phone) {
      const session = await tab.context().newCDPSession(tab)
      const send = (type, touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
      await send('touchStart', [point(start)])
      await send('touchMove', [point((start + end) / 2)])
      await send('touchMove', [point(end)])
      await send('touchEnd', [])
      await session.detach()
    } else {
      await tab.mouse.move(point(start).x, axisY)
      await tab.mouse.down()
      await tab.mouse.move(point(end).x, axisY, { steps: 6 })
      await tab.mouse.up()
    }
    await page.waitForTimeout(230)
    const pos = Number(await strip.inputValue())
    assert(Math.abs(pos / duration - end) < 0.005, 'drag target ' + end + ' actual ' + pos)
    assert(await page.isVisible('#pause-badge'))
  }
  assert.equal(await page.innerText('#place-name'), '水没旧城')
  await click('#chapters')
  assert.equal(await page.locator('#chapter-list button').count(), 15)
  await click('#chapter-list button:nth-child(10)')
  assert.equal(await strip.inputValue(), '115')
  assert.equal(await page.innerText('#epoch'), '使徒再生')
  assert(!(await page.isVisible('#chapter-list')))
  await click('#previous-event')
  assert.equal(await page.innerText('#epoch'), '山谷爆炸')
  await click('#next-event')
  assert.equal(await page.innerText('#epoch'), '使徒再生')
  const landmark = await page.locator('#landmarks span').nth(2).boundingBox()
  const tapXY = (x, y) => (phone ? tab.touchscreen.tap(x, y) : tab.mouse.click(x, y))
  await tapXY(landmark.x + landmark.width / 2, landmark.y + landmark.height / 2)
  assert.equal(await strip.inputValue(), '79.65')
  assert.equal(await page.innerText('#epoch'), '使徒反击')
  // 从当前滑块上提再拖动。即使回到原来高度，松手时也要保留微调后的时间。
  const startX = rail.x + (rail.width * 79.65) / duration
  const endX = startX + rail.width * 0.24
  if (phone) {
    const session = await tab.context().newCDPSession(tab)
    const send = (type, x, y) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] })
    await send('touchStart', startX, axisY)
    await send('touchMove', startX, axisY - 68)
    await send('touchMove', endX, axisY - 68)
    assert(await page.isVisible('#event-axis.fine'))
    await send('touchMove', endX, axisY)
    await send('touchEnd')
    await session.detach()
  } else {
    await tab.mouse.move(startX, axisY)
    await tab.keyboard.down('Shift')
    await tab.mouse.down()
    await tab.mouse.move(endX, axisY)
    assert(await page.isVisible('#event-axis.fine'))
    await tab.keyboard.up('Shift')
    await tab.mouse.up()
  }
  assert(Math.abs(+(await strip.inputValue()) - 89.37) < 0.25)
  assert(await page.isVisible('#pause-badge'))
  assert(!(await page.isVisible('#epoch-tip')))
  await click('#time-toggle')
  await page.waitForFunction(() => +document.querySelector('#clock').value > 90)
  await click('#time-toggle')
  await scrub(0.33, 0)
  await click('#roam')
  await page.waitForSelector('body.roaming')
  const altitude = () =>
    page.locator('#altitude').evaluate((el) => parseInt(el.textContent.replace(/[^0-9]/g, ''), 10))
  const initialAltitude = await altitude()
  if (phone) {
    const session = await tab.context().newCDPSession(tab)
    const dispatch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const middle = async (id, n) => {
      const b = await page.locator(id).boundingBox()
      return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5, id: n }
    }
    const up = await middle('#ascend', 1),
      left = await middle('#stick', 2),
      look = { id: 3, x: 377, y: 209 }
    const move = { ...left, x: left.x + 24 }
    await dispatch('touchStart', left)
    await dispatch('touchMove', move)
    await dispatch('touchStart', move, up)
    await dispatch('touchStart', move, up, look)
    await dispatch('touchMove', move, up, { ...look, x: 418, y: 153 })
    await page.waitForTimeout(500)
    await dispatch('touchEnd')
    await page.waitForTimeout(170)
    const top = await altitude()
    assert(top > initialAltitude + 4, 'simultaneous joystick, tilt and climb')
    await dispatch('touchStart', await middle('#descend', 1))
    await page.waitForTimeout(560)
    await dispatch('touchEnd')
    await page.waitForTimeout(170)
    assert((await altitude()) < top - 4, 'descend')
    await session.detach()
  } else {
    await tab.keyboard.down('e')
    await page.waitForTimeout(550)
    await tab.keyboard.up('e')
    await page.waitForTimeout(170)
    assert((await altitude()) > initialAltitude + 4)
  }
  const stay = await altitude()
  await scrub(0.01, 0.77)
  assert.equal(await mode(), 'roam')
  assert.equal(await altitude(), stay)
  await click('#focus')
  await page.waitForTimeout(170)
  assert.equal(await mode(), 'god')
  assert.equal(await page.innerText('#place-name'), '第三新东京市')
  await click('#street')
  await page.waitForTimeout(140)
  assert.equal(await page.innerText('#place-name'), '海岸观测台')
  await scrub(0.04, 0.77)
  assert.equal(await page.innerText('#epoch'), '第三新东京市')
  assert.equal(await page.textContent('#place-name'), '海岸观测台')
  await click('#god')
  await scrub(0.76, 0.488)
  assert.equal(await page.innerText('#epoch'), '使徒再生')
  assert.equal(await mode(), 'god')
  await scrub(0.488, 0.17)
  await scrub(0.17, 0.012)
  await click('#street')
  assert.equal(await page.textContent('#place-name'), '海岸观测台')
  await click('#pace')
  assert.equal(await page.innerText('#pace'), '2×')
  await click('#pace')
  await click('#pace')
  assert.equal(await page.innerText('#pace'), '8×')
  await click('#pace')
  assert.equal(await page.innerText('#pace'), '1×')
  await scrub(0.04, 0.182)
  await click('#map')
  await click('#places button:nth-child(3)')
  await page.waitForTimeout(240)
  const before = await range()
  if (phone) {
    const stick = await page.locator('#stick').boundingBox()
    assert(stick.width > 60)
    const session = await tab.context().newCDPSession(tab)
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const c = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 }
    await touch('touchStart', c)
    await touch('touchMove', { x: c.x, y: c.y - 65 })
    await page.waitForTimeout(980)
    await touch('touchEnd')
    await page.waitForTimeout(180)
    assert((await range()) < before - 1, 'touch stick should move toward the Angel while frozen')
    await touch('touchStart', { x: 320, y: 185 })
    await touch('touchMove', { x: 481, y: 130 })
    await touch('touchEnd')
    await touch('touchStart', { x: 340, y: 191 }, { x: 421, y: 159 })
    await touch('touchMove', { x: 251, y: 215 }, { x: 497, y: 169 })
    await touch('touchEnd')
  } else {
    await tab.keyboard.down('Shift')
    await tab.keyboard.down('w')
    await page.waitForTimeout(830)
    await tab.keyboard.up('w')
    await tab.keyboard.up('Shift')
    await page.waitForTimeout(160)
    assert((await range()) < before - 1, 'the viewer can walk while the event is frozen')
    await tab.mouse.move(313, 390)
    await tab.mouse.down()
    await tab.mouse.move(720, 468, { steps: 6 })
    await tab.mouse.up()
    await key('Space')
  }
  const moved = await range()
  await click('#god')
  assert.equal(await mode(), 'god')
  await page.waitForSelector('#my-marker')
  assert((await picture()).length > 45000)
  await click('#street')
  await page.waitForTimeout(190)
  assert.equal(await range(), moved, 'return to the same point')
  await click('#map')
  await page.waitForSelector('#atlas[open]')
  await click('#places button:nth-child(6)')
  await page.waitForTimeout(180)
  assert.equal(await page.innerText('#place-name'), '第三新东京市')
  assert((await range()) > 1000, 'arrival point is in a different region')
  await click('#nearby')
  await page.waitForTimeout(200)
  assert((await range()) < 171)
  await click('#guide')
  await click('#freeze')
  await page.waitForSelector('#pause-badge', { state: 'hidden' })
  await click('#guide')
  await click('#restart')
  await page.waitForTimeout(220)
  assert((await range()) > 137)
  if (!phone) {
    assert.equal(await mode(), 'god')
    await key('v')
    assert.equal(await mode(), 'roam')
    await key('v')
    assert.equal(await mode(), 'street')
    await key('1')
    await page.waitForTimeout(180)
    assert.equal(await mode(), 'god')
    const dist = await range()
    await tab.mouse.move(600, 320)
    await tab.mouse.wheel(0, 289)
    await page.waitForTimeout(300)
    assert((await range()) > dist)
    await strip.evaluate((node) => {
      node.value = 68
      node.dispatchEvent(new Event('input'))
    })
    await page.waitForTimeout(380)
    await tab.mouse.dblclick(630, 516)
    await page.waitForTimeout(230)
    assert.equal(await mode(), 'street')
    await key('h')
    assert(await page.isVisible('#restore'))
    await click('#restore')
    await key('f')
    await page.waitForFunction(() => !!document.fullscreenElement)
    await key('f')
    await page.waitForFunction(() => !document.fullscreenElement)
    for (const [width, height] of [
      [1024, 768],
      [844, 390],
      [390, 844],
      [320, 566],
    ]) {
      await tab.setViewportSize({ width, height })
      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('#hud button')]
          .filter((e) => {
            const b = e.getBoundingClientRect()
            return b.width && (b.right > innerWidth + 1 || b.left < 0 || b.bottom > innerHeight || b.top < 0)
          })
          .map((e) => e.id),
      )
      assert.deepEqual(outside, [])
    }
  }
  await tab.setViewportSize(viewport)
  if (!phone) {
    await click('#guide')
    await page.setInputFiles('#model-file', {
      name: 'test-frame.glb',
      mimeType: 'model/gltf-binary',
      buffer: example(),
    })
    await page.waitForFunction(() => document.querySelector('#model-hint').innerText.includes('已载入'), null, {
      timeout: 6500,
    })
    assert.equal(await page.textContent('#suit-name'), 'test-frame')
    await click('#manual .close')
    await key('c')
    await page.waitForSelector('#hangar')
    await picture()
    await key('Escape')
    await click('#guide')
    await click('#reset-model')
    await click('#manual .close')
  }
  assert.equal(await page.textContent('#suit-name'), '初号机')
  await click('#inspect')
  await page.waitForSelector('#hangar')
  const front = await picture()
  await click('#back')
  const rear = await picture()
  assert.notDeepEqual(front, rear)
  await click('#detail')
  await picture()
  await click('#hangar-play')
  await page.waitForSelector('#fight')
  await page.waitForSelector('body.in-battle:not(.launching)')
  const locked = () => page.getAttribute('#target-lock', 'aria-pressed')
  assert.equal(await locked(), 'true')
  if (phone) await click('#target-lock')
  else await key('q')
  await page.waitForSelector('#target-lock[aria-pressed="false"]')
  if (phone) await click('#target-lock')
  else await key('r')
  await page.waitForSelector('#target-lock[aria-pressed="true"]')
  assert.equal(await page.innerText('#health'), '150 / 150')
  if (phone) {
    const stick = await page.locator('#stick').boundingBox()
    const session = await tab.context().newCDPSession(tab)
    const touch = (type, ...touchPoints) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
    const c = { x: stick.x + stick.width / 2, y: stick.y + stick.height / 2 }
    await touch('touchStart', c)
    await touch('touchMove', { x: c.x, y: c.y - 55 })
    await page.waitForFunction(() => Number(document.querySelector('#separation').textContent) < 60)
    await touch('touchEnd')
    await session.detach()
  } else {
    await tab.keyboard.down('w')
    await page.waitForFunction(() => Number(document.querySelector('#separation').textContent) < 60)
    await tab.keyboard.up('w')
  }
  const cursor = () => page.locator('#scene').evaluate((el) => getComputedStyle(el).cursor)
  assert(await page.evaluate(() => !document.pointerLockElement))
  if (phone) await click('button[data-act="heavy"]')
  else await tab.mouse.click(440, 346, { button: 'right' })
  await page.waitForFunction(() => document.getElementById('barrier-desc').textContent !== 'A.T. 力场 100%')
  if (phone) await click('#pause-fight')
  else await key('Escape')
  await page.waitForSelector('#round-card')
  assert.equal(await page.innerText('#result-title'), '战斗暂停')
  assert(await page.evaluate(() => !document.pointerLockElement))
  assert.notEqual(await cursor(), 'none')
  await click('#again')
  assert(await page.evaluate(() => !document.pointerLockElement))
  if (phone) await click('#view-toggle')
  else await key('v')
  await picture()
  if (phone) await click('#retire')
  else {
    await key('p')
    assert(await page.evaluate(() => !document.pointerLockElement))
    await click('#exit-duel')
  }
  await page.waitForSelector('#deploy')
  const back = Number(await strip.inputValue())
  await page.waitForFunction((t) => +document.getElementById('clock').value > t, back, { timeout: 3500 })
  assert(!(await page.isVisible('#pause-badge')))
  await strip.evaluate((el) => {
    el.value = 242.82
    el.dispatchEvent(new Event('input'))
  })
  await page.waitForSelector('#fight')
  if (phone) await click('#retire')
  else {
    await key('p')
    assert(await page.evaluate(() => !document.pointerLockElement))
    await click('#exit-duel')
  }
  await page.waitForSelector('#deploy')
  await page.waitForFunction(
    () => {
      const t = +document.querySelector('#clock').value
      return t > 0.25 && t < 10 && document.querySelector('#pause-badge').hidden
    },
    null,
    { timeout: 4000 },
  )
  assert.equal(await mode(), 'god')
  assert.equal(await page.innerText('#place-name'), '水没旧城')
  assert(!(await page.isVisible('#fight')))
  await tab.close()
  console.log('Offline city, movement, view, time and navigation OK', viewport)
}
try {
  await exercise({ width: 1280, height: 760 })
  await exercise({ width: 393, height: 852 }, true)
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
}
