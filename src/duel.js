// The duel runs on its own clock. Hits resolve against the current positions,
// not the positions at the beginning of a wind-up.
import { vec, clamp, smooth, min, max, PI } from './shape.js'

import { movement, moving, turnPilot, advance, stepPose } from './pilot.js'
import { launch, carriageHeight } from './launch.js'
export const arenaZ = 1430
export const launchOrigin = vec(-8, 0, arenaZ + 69)
export const duelMoves = {
  jab: { duration: 0.43, hit: 0.19, reach: 55, damage: 14, break: 10, step: 11 },
  hook: { duration: 0.46, hit: 0.2, reach: 57, damage: 19, break: 11, step: 11 },
  kick: { duration: 0.64, hit: 0.32, reach: 63, damage: 31, break: 18, step: 16 },
  heavy: { duration: 0.87, hit: 0.48, reach: 68, damage: 42, break: 58, step: 23 },
  pulse: { duration: 0.85, hit: 0.32, reach: 158, damage: 63, break: 108, step: 0 },
  dodge: { duration: 0.39, hit: 9, step: 51 },
}
export const skills = {
  lance: { label: '光枪突刺', warn: '侧向闪避', wind: 1.19, hold: 0.31, recover: 1.07, damage: 22, radius: 21 },
  cross: { label: '十字光爆', warn: '离开光圈', wind: 1.78, hold: 0.47, recover: 1.35, damage: 31, radius: 38 },
  grab: { label: '抓取压制', warn: '后撤或闪避', wind: 1.07, hold: 0.84, recover: 1.28, damage: 23, radius: 59 },
  leap: { label: '跃起重击', warn: '避开落点', wind: 1.58, hold: 0.42, recover: 1.27, damage: 26, radius: 46 },
  shield: { label: 'A.T. 力场', warn: '重击破防', wind: 0.51, hold: 1.87, recover: 0.37, damage: 0, radius: 41 },
  heal: { label: '再生', warn: '重击可打断', wind: 2.56, hold: 0.37, recover: 0.48, damage: 0, radius: 47 },
  final: {
    label: '缠抱自爆',
    warn: '撤出红圈 或 格挡',
    wind: 3.68,
    hold: 0.85,
    recover: 1.24,
    damage: 200,
    radius: 87,
  },
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const toward = (a, b) => vec(b.x - a.x, 0, b.z - a.z).normalize()
const angle = (p) => Math.atan2(p.x, p.z)
const between = (v, a, b) => v >= a && v <= b
export const arenaLimit = (p) => {
  p.x = clamp(p.x, -104, 104)
  p.z = clamp(p.z, arenaZ - 101, arenaZ + 107)
  return p
}
export const guardCost = 10
export const heroVitals = { hp: 150, energy: 100, charge: 100 }
export const bossVitals = { hp: 638, field: 84 }
export class Encounter {
  constructor() {
    this.reset()
  }
  reset() {
    this.age = 0
    this.time = 0
    this.round = 'launch'
    this.active = true
    this.hero = {
      pos: launchOrigin.clone(),
      yaw: PI,
      velocity: vec(),
      walkFront: 1,
      walkSide: 0,
      pace: 0,
      stride: 0,
      hp: heroVitals.hp,
      energy: 100,
      charge: 15,
      action: null,
      stun: 0,
      guard: false,
      guardAge: 0,
      chain: 0,
      chainTime: 0,
      dodge: 0,
      blink: 0,
      shieldFlash: 0,
      grabbed: 0,
    }
    this.boss = {
      pos: vec(0, 0, 1338.2),
      yaw: 0,
      pace: 0,
      stride: 0,
      hp: bossVitals.hp,
      field: bossVitals.field,
      wait: 1.05,
      action: null,
      phase: 1,
      regen: false,
      stun: 0,
      blink: 0,
      guardFlash: 0,
      sequence: 0,
      last: '',
      raiseField: 0,
    }
    this.debris = []
    this.events = []
    this.hitStop = 0
    this.shock = 0
    this.star = 0
    this.red = 0
    this.feedback = ''
    this.feedbackTime = 0
    this.streak = 0
    this.best = 0
    this.comboLife = 0
    this.hits = 0
    this.perfect = 0
    this.input = { x: 0, y: 0, light: false, guard: false }
    this.queue = null
    this.startRequested = false
    this.guardTap = 0
    this.resultAge = 0
  }
  get range() {
    return distance(this.hero.pos, this.boss.pos)
  }
  get live() {
    return this.round === 'fight' || this.round === 'last'
  }
  get ended() {
    return this.round === 'won' || this.round === 'lost'
  }
  get height() {
    return this.round === 'launch' ? carriageHeight(this.age) : 0
  }
  get lift() {
    return smooth(-10, 0, this.height)
  }
  skipLaunch() {
    if (this.round !== 'launch') return
    this.age = launch.ready
    this.round = 'ready'
    this.queue = null
    this.startRequested = false
    this.shock = 0
    this.events = []
  }
  command(name) {
    if (this.ended || this.round === 'launch') return
    this.startRequested = true
    if (name === 'guard') {
      this.queue = null
      this.guardTap = 0.14
      return
    }
    this.guardTap = 0
    // 方向和闪避可能在渲染下一帧前就松开，必须当场取样。
    let dash
    if (name === 'dodge') {
      const target = toward(this.hero.pos, this.boss.pos)
      const stick = movement(this.input, target)
      dash = stick.lengthSq() > 0.01 ? stick.normalize() : (this.input.forward ?? target).clone().negate()
    }
    this.queue = { name, life: name === 'dodge' ? 0.16 : 0.32, dash }
  }
  tell(text, life = 1.05) {
    this.feedback = text
    this.feedbackTime = life
  }
  emit(type, point, scale = 1, side = 0) {
    this.events.push({ type, pos: point.clone(), scale, side, age: 0 })
  }
  hitGround(p, strength = 1) {
    this.emit('dust', p, strength)
    this.shock = max(this.shock, 0.43 * strength)
    this.debris.push({ pos: p.clone(), scale: strength, id: this.debris.length })
    if (this.debris.length > 18) this.debris.shift()
  }
  face() {
    const dir = toward(this.hero.pos, this.boss.pos)
    if (dir.lengthSq() < 0.9) dir.set(0, 0, -1)
    if (!this.live && this.input.locked !== false) this.hero.yaw = angle(dir)
    if (!this.boss.action || this.boss.action.tracking) this.boss.yaw = angle(dir) + PI
    return dir
  }
  get leap() {
    const a = this.boss.action
    return a?.kind === 'leap' ? Math.sin(PI * clamp((a.progress - 0.16) / 0.84)) : 0
  }
  get airborne() {
    const a = this.boss.action
    return a?.kind === 'leap' && a.progress > 0.16 && !a.spent
  }
  get contactRange() {
    return this.boss.action?.kind === 'final' ? 29 : 50
  }
  separate() {
    const p = this.hero,
      b = this.boss
    const gap = this.range,
      limit = this.contactRange
    if (gap < limit) {
      const v = gap > 0.01 ? toward(p.pos, b.pos) : vec(0, 0, -1)
      const push = limit - gap
      p.pos.addScaledVector(v, -push * 0.65)
      b.pos.addScaledVector(v, push * 0.35)
      arenaLimit(p.pos)
      arenaLimit(b.pos)
      if (this.range < limit - 0.25) {
        const towardCenter = Math.abs(p.pos.x) > 101 || p.pos.z < 1331 || p.pos.z > 1535
        if (towardCenter) b.pos.addScaledVector(v, limit - this.range)
        else p.pos.addScaledVector(v, this.range - limit)
      }
    }
    arenaLimit(p.pos)
    arenaLimit(b.pos)
  }
  startHero(name, dir, dash) {
    const p = this.hero
    if (name === 'light') name = ['jab', 'hook', 'kick'][p.chainTime > 0 ? p.chain : 0]
    const spec = duelMoves[name]
    if (!spec || p.grabbed > 0 || p.stun > 0) return false
    if (name === 'dodge') {
      if (p.dodge > 0) return false
      if (p.energy < 21) {
        this.tell('体力不足', 0.48)
        return true
      }
      p.energy -= 21
      p.dodge = 0.53
      p.action = { kind: name, age: 0, dir: dash, spec, spent: false }
      this.emit('dash', p.pos, 1)
    } else {
      if (p.action) return false
      if (name === 'pulse') {
        if (p.charge < 100) {
          this.tell('蓄能未满', 0.52)
          return true
        }
        p.charge = 0
      }
      if (name === 'heavy') {
        if (p.energy < 17) {
          this.tell('体力不足', 0.48)
          return true
        }
        p.energy -= 17
      }
      const aim = this.input.locked === false && this.input.forward?.dot(dir) < 0.2 ? this.input.forward : dir
      const extra = name === 'heavy' ? 12 : name === 'pulse' ? 0 : 8
      const travel = spec.step + clamp(this.range - spec.reach - spec.step + 5, 0, extra)
      p.action = { kind: name, age: 0, dir: aim.clone(), spec, travel, spent: false }
      p.chain = name === 'jab' ? 1 : name === 'hook' ? 2 : 0
      p.chainTime = 1.03
      this.emit(name === 'pulse' ? 'charge' : 'swing', p.pos, 1)
    }
    p.guard = false
    return true
  }
  deal(a) {
    const p = this.hero,
      b = this.boss,
      dir = toward(p.pos, b.pos)
    const point = b.pos.clone().addScaledVector(dir, -23)
    point.y = 68
    if (a.kind === 'pulse') this.emit('pulse', p.pos, 1)
    if (b.hp <= 0) return
    if (a.kind !== 'pulse' && a.dir.dot(dir) < 0.2) {
      this.tell('目标在侧后方 · 重新锁定', 0.65)
      return
    }
    const leap = b.action?.kind === 'leap' && between(b.action.progress, 0.28, 0.88)
    if (this.range > a.spec.reach || (leap && a.kind !== 'pulse')) {
      this.tell(leap ? '使徒腾空' : '距离过远 · 向前接近', 0.52)
      return
    }
    if (b.field > 0) {
      b.field = max(0, b.field - a.spec.break)
      p.charge = min(100, p.charge + (a.kind === 'pulse' ? 0 : 13))
      b.guardFlash = 1
      this.shock = 0.44
      this.emit('shield', point, 1)
      if (b.field > 0) {
        this.tell('力场抵消 · 重击破防', 0.57)
        this.hitStop = 0.036
        return
      }
      this.emit('shatter', point, 1)
      this.hitStop = 0.119
      this.shock = 0.83
      b.stun = 1.75
      b.action = null
      b.wait = 0.31
      this.tell('力场破碎 · 核心暴露', 1.24)
      if (a.kind !== 'pulse') return
    }
    const hurt = a.spec.damage
    b.hp = max(0, b.hp - hurt)
    b.blink = 1
    this.streak++
    this.best = max(this.best, this.streak)
    this.comboLife = 1.4
    this.hits++
    p.charge = min(100, p.charge + (a.kind === 'pulse' ? 0 : a.kind === 'heavy' ? 19 : 10))
    const power = a.kind === 'heavy' || a.kind === 'pulse' || a.kind === 'kick'
    this.emit('strike', point, power ? 1.35 : 0.76)
    this.hitStop = power ? 0.095 : 0.052
    this.shock = power ? 0.78 : 0.34
    b.pos.addScaledVector(dir, power ? 7.2 : 1.92)
    if (b.action?.kind === 'heal' && power) {
      b.stun = 1.41
      b.action = null
      b.wait = 0.36
      this.tell('再生中断')
    }
    if (!b.hp) {
      b.field = 0
      b.stun = 0
      this.round = 'last'
      this.attack('final')
      this.tell('核心崩溃 · 立即拉开距离', 1.55)
      return
    }
    if (b.hp <= bossVitals.hp * 0.53 && !b.regen) {
      b.phase = 2
      b.regen = true
      b.stun = 0
      this.attack('heal')
    }
  }
  receive(a) {
    const p = this.hero,
      b = this.boss
    const { kind, spec, target, origin, dir } = a
    const relative = p.pos.clone().sub(origin)
    const valid =
      kind === 'lance'
        ? relative.dot(dir) > 0 &&
          relative.dot(dir) < 206 &&
          Math.abs(relative.x * dir.z - relative.z * dir.x) < spec.radius
        : kind === 'grab'
          ? this.range < spec.radius && relative.dot(dir) > 0
          : distance(p.pos, target) < spec.radius
    if (!valid) return
    if (p.action?.kind === 'dodge' && p.action.age < 0.32 && kind !== 'final') {
      this.tell('闪避成功', 0.79)
      p.charge = min(100, p.charge + 12)
      return
    }
    const perfect = p.guard && p.guardAge < 0.29
    const block = p.guard
    if (block) {
      p.shieldFlash = 1
      p.energy = max(0, p.energy - (perfect ? 4 : 22))
      if (p.energy < guardCost) p.guard = false
      this.emit('parry', p.pos.clone().add(vec(0, 55, 0)), 1)
      p.charge = min(100, p.charge + (perfect ? 24 : 10))
      if (perfect && kind !== 'final') {
        this.perfect++
        this.tell('精准格挡 · 反击', 0.96)
        b.action = null
        b.stun = 1.38
        b.wait = 0.31
        b.field = max(0, b.field - 32)
        this.shock = 0.53
        return
      }
    }
    const dmg = block
      ? kind === 'final'
        ? min(18, max(0, p.hp - 1))
        : Math.ceil(spec.damage * 0.19)
      : spec.damage
    p.hp = max(0, p.hp - dmg)
    if (!block) {
      this.streak = 0
      p.stun = kind === 'grab' ? 0.91 : 0.33
      p.grabbed = kind === 'grab' ? 0.8 : 0
      p.blink = 1
      p.action = null
      p.charge = min(100, p.charge + 14)
      this.red = 1
      this.shock = 1
      this.hitStop = 0.06
      this.emit('hurt', p.pos.clone().add(vec(0, 50, 0)), 1)
      p.pos.addScaledVector(toward(b.pos, p.pos), kind === 'grab' ? 2.4 : 10.8)
    } else {
      this.shock = 0.35
      this.tell('格挡', 0.5)
    }
    if (p.hp <= 0) {
      p.guard = false
      p.action = null
      p.pace = 0
      if (kind !== 'final') this.finish(false)
    }
  }
  finish(win) {
    this.round = win ? 'won' : 'lost'
    this.resultAge = 0
    this.hero.action = null
    this.hero.guard = false
    this.boss.action = null
    this.queue = null
    this.emit(win ? 'win' : 'lose', this.hero.pos)
  }
  attack(kind) {
    const p = this.hero,
      b = this.boss
    const spec = skills[kind]
    const wind = spec.wind * (b.phase === 2 && !['final', 'heal'].includes(kind) ? 0.87 : 1)
    const dir = toward(b.pos, p.pos)
    b.action = {
      kind,
      spec,
      age: 0,
      wind,
      progress: 0,
      tracking: true,
      spent: false,
      origin: b.pos.clone(),
      dir,
      target: p.pos.clone(),
      side: b.sequence % 2 ? 1 : -1,
    }
    b.last = kind
    if (kind === 'shield') b.field = bossVitals.field
    this.emit('warn', b.pos, 1)
  }
  decide() {
    const b = this.boss
    const d = this.range
    let skill
    if (b.raiseField <= 0 && !b.field && b.sequence >= 2) {
      skill = 'shield'
      b.raiseField = 9.25
    } else if (d > 101) skill = b.last === 'lance' ? 'leap' : b.last === 'leap' ? 'cross' : 'lance'
    else if (d > 64) skill = b.last === 'cross' ? 'leap' : 'cross'
    else if (b.last === 'grab') skill = 'leap'
    else
      skill =
        b.sequence % 3 === 2 ? 'lance' : b.last === 'cross' ? 'grab' : b.sequence % 3 === 1 ? 'cross' : 'grab'
    b.sequence++
    this.attack(skill)
  }
  stepBoss(dt) {
    const b = this.boss,
      p = this.hero
    b.pace = 0
    if (b.stun > 0) return
    if (!b.action) {
      b.wait -= dt
      if (this.range > 58) {
        const d = min(dt * (b.phase === 2 ? 24 : 16), this.range - 58)
        b.pos.addScaledVector(toward(b.pos, p.pos), d)
        b.pace = 1
        b.stride += d * 0.16
      }
      if (b.wait <= 0) this.decide()
      return
    }
    const a = b.action,
      { kind, spec } = a
    a.age += dt
    const u = (a.progress = clamp(a.age / a.wind))
    a.tracking = u < ({ cross: 0.42, lance: 0.51, leap: 0.29, grab: 0.58, final: 0.31 }[kind] ?? 1)
    if (a.tracking) {
      a.dir = toward(b.pos, p.pos)
      a.target.copy(p.pos)
      if (kind === 'leap') {
        const back = a.dir.clone().multiplyScalar(-19)
        a.target.add(back)
      }
    }
    if (kind === 'final') {
      // 首次贴身就固定自爆圆心，玩家及时后撤时不再二次追踪。
      if (a.tracking && !a.caught) {
        const remaining = max(0, this.range - 31)
        b.pos.addScaledVector(toward(b.pos, p.pos), min(dt * 74, remaining))
        a.caught = remaining <= dt * 74
      }
      a.target.copy(b.pos)
    }
    // 先按落点结算伤害，再分开机体。落地后不能把已被击退的使徒拉回圆心。
    if (kind === 'leap' && !a.spent) b.pos.copy(a.origin).lerp(a.target, smooth(0.21, 0.99, u))
    if (!a.spent && u >= 1) {
      a.spent = true
      if (kind === 'heal') {
        b.hp = min(bossVitals.hp, b.hp + 69)
        b.field = bossVitals.field
        this.tell('使徒再生 · 力场恢复')
        this.emit('heal', b.pos)
      } else if (kind !== 'shield') {
        if (kind === 'lance') this.emit('laser', b.pos)
        if (kind === 'cross' || kind === 'leap' || kind === 'final') {
          this.hitGround(a.target, kind === 'final' ? 2.8 : 1.2)
          this.emit('blast', a.target, kind === 'final' ? 2 : 1)
          this.star = kind === 'final' ? 1 : 0.38
        }
        this.receive(a)
      }
    }
    if (a.age > a.wind + spec.hold + spec.recover) {
      if (kind === 'final') {
        this.finish(p.hp > 0)
        return
      }
      if (b.action === a) b.action = null
      b.wait = b.phase === 2 ? 0.36 : 0.64
    }
  }
  stepHero(dt) {
    const p = this.hero,
      dir = this.face()
    const move = movement(this.input, dir)
    const guard = this.input.guard || this.guardTap > 0
    this.guardTap = max(0, this.guardTap - dt)
    const action = p.action
    // 攻击命中后可提前收招格挡，连击只截掉后摇末尾。
    if (action?.spent) {
      const recovery = action.age - action.spec.hit
      const chained = this.queue || (this.input.light && action.kind === 'jab')
      if ((guard && recovery >= 0.055) || (chained && action.age >= action.spec.duration - 0.115)) p.action = null
    }
    if (this.queue) {
      const ok = this.startHero(this.queue.name, dir, this.queue.dash)
      this.queue.life -= dt
      if (ok || this.queue.life <= 0) this.queue = null
    }
    if (!p.action && this.input.light && !guard) this.startHero('light', dir)
    // 保留一次格挡所需的体力。耗尽时先恢复再展开，持续按住不会反复触发精准格挡。
    p.guard = guard && p.energy >= guardCost && p.stun <= 0 && !p.action
    p.guardAge = guard ? p.guardAge + dt : 0
    if (!p.action && !p.guard) p.energy = min(100, p.energy + dt * 23)
    if (p.guard) p.energy = max(guardCost, p.energy - dt * 3)
    const old = p.pos.clone()
    const faceTarget = this.input.locked !== false || p.guard
    const aim = p.action && p.action.kind !== 'dodge' ? p.action.dir : move
    if (!p.stun) turnPilot(p, faceTarget ? dir : aim, dt)
    advance(p, move, dt)
    if (p.action) {
      const a = p.action,
        s = a.spec
      const u = a.age
      a.age += dt
      const duration = a.kind === 'dodge' ? 0.34 : s.hit
      const travel = smooth(0, duration, a.age) - smooth(0, duration, u)
      p.pos.addScaledVector(a.dir, (a.travel ?? s.step) * travel)
    }
    // 过滤向内的分量，贴身按前进不会推着敌人滑行，斜向仍能沿切线绕行。
    if (!this.airborne) {
      const overlap = this.contactRange - this.range
      if (overlap > 0) {
        p.pos.addScaledVector(dir, -overlap)
        p.velocity.addScaledVector(dir, -max(0, p.velocity.dot(dir)))
      }
    }
    arenaLimit(p.pos)
    if (p.action) {
      const a = p.action
      if (a.age >= a.spec.hit && !a.spent) {
        a.spent = true
        this.deal(a)
      }
      if (a.age >= a.spec.duration) p.action = null
    }
    const lastPhase = Math.cos(p.stride)
    stepPose(p, old, dt)
    if (!p.action && p.pace > 0.4 && Math.cos(p.stride) * lastPhase < 0) {
      const foot = lastPhase > 0 ? 1 : -1
      this.emit('heel', p.pos.clone().add(vec(Math.cos(p.yaw) * foot * 7, 0, -Math.sin(p.yaw) * foot * 7)), 0.46)
    }
  }
  update(dt) {
    if (dt === 0) return
    const p = this.hero,
      b = this.boss
    for (const e of this.events) e.age += dt
    this.events = this.events.filter((e) => e.age < 2.65)
    for (const k of ['shock', 'red', 'star']) this[k] = max(0, this[k] - dt * 3.2)
    if (this.ended) {
      this.resultAge += dt
      return
    }
    if (this.hitStop > 0) {
      const pause = min(this.hitStop, dt)
      this.hitStop -= pause
      dt -= pause
      if (dt <= 0) return
    }
    this.age += dt
    if (this.round === 'launch') {
      const crossed = (t) => this.age >= t && this.age - dt < t
      if (crossed(0.12) || crossed(1.45) || crossed(4.62) || crossed(launch.release)) this.emit('rail', p.pos)
      if (crossed(launch.stop)) this.hitGround(p.pos, 1.05)
      if (this.age >= launch.ready) this.round = 'ready'
    }
    if (
      this.round === 'ready' &&
      (this.startRequested || moving(this.input) || this.input.guard || this.input.light)
    ) {
      this.round = 'fight'
      this.time = 0
    }
    if (!this.live) {
      this.face()
      return
    }
    const n = Math.ceil(dt * 90),
      h = dt / n
    for (let i = 0; i < n && this.live; i++) {
      this.time += h
      for (const key of ['stun', 'chainTime', 'dodge', 'grabbed']) p[key] = max(0, p[key] - h)
      b.stun = max(0, b.stun - h)
      b.raiseField = max(0, b.raiseField - h)
      for (const key of ['blink', 'shieldFlash']) p[key] = max(0, p[key] - h * 4.7)
      for (const key of ['blink', 'guardFlash']) b[key] = max(0, b[key] - h * 5.6)
      this.feedbackTime = max(0, this.feedbackTime - h)
      this.comboLife = max(0, this.comboLife - h)
      if (this.comboLife === 0) this.streak = 0
      if (p.hp > 0) this.stepHero(h)
      this.stepBoss(h)
      if (!this.airborne) this.separate()
      this.face()
    }
  }
}
