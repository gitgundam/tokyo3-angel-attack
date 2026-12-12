import { launch } from './launch.js'
import * as T from 'three'
import { vec, group, smooth, clamp, max, PI, tau, rng, sin, cos } from './shape.js'

const sky = 0x37edff,
  hot = 0xff6533,
  rose = 0xfe3284
const Z = vec(0, 0, 1),
  Y = vec(0, 1, 0)
const base = (color, opacity = 1, add = true) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: T.DoubleSide,
    depthWrite: false,
    blending: add ? T.AdditiveBlending : T.NormalBlending,
    forceSinglePass: true,
  })
function ring(root, color, inner = 0.961, n = 76) {
  const o = new T.Mesh(new T.RingGeometry(inner, 1, n, 1, PI / 8), base(color))
  root.add(o)
  o.rotation.x = -PI / 2
  return o
}
function plane(root, color) {
  const o = new T.Mesh(new T.PlaneGeometry(1, 1), base(color))
  root.add(o)
  o.rotation.x = -PI / 2
  return o
}
function haloMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [u, a] of [
    [0, 1],
    [0.13, 0.82],
    [0.26, 0.49],
    [0.48, 0.18],
    [0.81, 0.048],
    [1, 0],
  ])
    g.addColorStop(u, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(c)
}
function beam(root, color) {
  const o = group(root)
  for (const [r, c, a] of [
    [0.55, 0xffffff, 1],
    [1.05, color, 0.94],
    [2.34, color, 0.28],
    [4.5, color, 0.085],
  ]) {
    const column = new T.Mesh(new T.CylinderGeometry(r, r, 1, 12), base(c, a))
    o.add(column)
  }
  return function draw(from, to, width) {
    o.visible = width > 0.001
    if (!o.visible) return
    const ray = to.clone().sub(from)
    o.position.copy(from).lerp(to, 0.5)
    o.scale.set(width, max(ray.length(), 0.01), width)
    o.quaternion.setFromUnitVectors(Y, ray.normalize())
  }
}
function barrier(root, c) {
  const data = { strength: { value: 0 }, hit: { value: 0 }, clock: { value: 0 }, tone: { value: new T.Color(c) } }
  const mat = new T.ShaderMaterial({
    uniforms: data,
    vertexShader: `varying vec2 p;void main(){
      p=position.xy;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy,position.z-.22*dot(p,p),1.);
    }`,
    fragmentShader: `varying vec2 p;
      uniform vec3 tone;
      uniform float strength,hit,clock;
      void main(){
        float sector=.785398163;
        float a=mod(atan(p.y,p.x)+sector*.5,sector)-sector*.5;
        float r=length(p)*cos(a)*1.08239;
        if(r>1.)discard;
        float rings=abs(fract(7.*r-.27*clock)-.5);
        float line=1.-smoothstep(.024,.053,rings);
        float outer=smoothstep(.961,.979,r);
        float wave=pow(.5+.5*cos(31.*r-7.*clock),4.);
        float fade=.4+.6*r;
        float alpha=(line*.61+outer*.55+.066+.12*wave)*strength*fade+hit*(line+.33+wave*.39);
        gl_FragColor=vec4(mix(tone,vec3(1.,.92,.58),hit*.57),alpha);
      }`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    forceSinglePass: true,
  })
  const m = new T.Mesh(new T.PlaneGeometry(2, 2, 24, 24), mat)
  root.add(m)
  return (from, dir, radius, height, offset, strength, hit, clock) => {
    m.visible = strength > 0.005 || hit > 0.005
    m.position.copy(from).addScaledVector(dir, offset)
    m.position.y = height
    m.quaternion.setFromUnitVectors(Z, dir)
    m.scale.setScalar(radius)
    data.strength.value = strength
    data.hit.value = hit
    data.clock.value = clock
  }
}

function hazard(root) {
  const circle = group(root)
  const outer = ring(circle, hot, 0.969),
    inner = ring(circle, 0xffde8d, 0.975)
  const fill = ring(circle, 0xff3c20, 0)
  const line = group(root)
  const strip = plane(line, 0xff5447)
  const edgeA = plane(line, 0xff4b2c),
    edgeB = plane(line, 0xff4b2c),
    center = plane(line, 0xffada6)
  const marks = []
  for (let i = 0; i < 14; i++) marks.push(plane(circle, 0xff8648))
  return (a, b, t) => {
    const active = !!a && !a.spent && a.spec.damage > 0
    circle.visible = active && a.kind !== 'lance'
    line.visible = active && a.kind === 'lance'
    if (!active) return
    const f = a.progress,
      s = 1 + 0.23 * sin(t * 19) + 0.15 * f
    const r = a.spec.radius
    if (line.visible) {
      line.position.copy(a.origin).addScaledVector(a.dir, 103)
      line.position.y = 0.61
      line.rotation.y = Math.atan2(a.dir.x, a.dir.z)
      strip.scale.set(2 * r, 205, 1)
      strip.material.opacity = 0.127 + f * 0.093
      center.scale.set(1.6, 205 * f, 1)
      center.material.opacity = 0.83
      center.position.z = -(1 - f) * 102.5
      for (const [j, edge] of [edgeA, edgeB].entries()) {
        edge.position.x = (j ? 1 : -1) * r
        edge.scale.set(0.94, 205, 1)
        edge.material.opacity = s
      }
    } else {
      circle.position.copy(a.kind === 'grab' ? b.pos : a.target)
      circle.position.y = 0.62
      outer.scale.setScalar(r)
      outer.material.opacity = s
      inner.scale.setScalar(max(0.13, f * r))
      inner.material.opacity = 0.8
      fill.scale.setScalar(r)
      fill.material.opacity = 0.105 + f * 0.11
      for (let i = 0; i < marks.length; i++) {
        const v = (i * tau) / marks.length + 0.24 * t,
          m = marks[i]
        m.position.set(sin(v) * (r + 1.3), 0.03, cos(v) * (r + 1.3))
        m.rotation.order = 'YXZ'
        m.rotation.y = v
        m.scale.set(0.88, 3.52, 1)
        m.material.opacity = 0.7
      }
    }
  }
}
function particles(root) {
  const rnd = rng(1176),
    dummy = new T.Object3D()
  function pool(geo, material, size) {
    const obj = new T.InstancedMesh(geo, material, size)
    obj.frustumCulled = false
    root.add(obj)
    let k = 0
    return {
      add(p, q, a, b, c, color) {
        if (k >= size) return
        dummy.position.copy(p)
        dummy.quaternion.copy(q)
        dummy.scale.set(a, b, c)
        dummy.updateMatrix()
        obj.setMatrixAt(k, dummy.matrix)
        obj.setColorAt(k, new T.Color(color))
        k++
      },
      flush() {
        obj.count = k
        obj.visible = k > 0
        obj.instanceMatrix.needsUpdate = true
        if (obj.instanceColor) obj.instanceColor.needsUpdate = true
        k = 0
      },
    }
  }
  const sparks = pool(new T.OctahedronGeometry(1), base(0xffffff, 0.98), 340)
  const dust = pool(new T.DodecahedronGeometry(1, 0), base(0xffffff, 0.58, false), 220)
  const smoke = pool(new T.IcosahedronGeometry(1, 1), base(0xffffff, 0.9, false), 126)
  const fire = pool(new T.IcosahedronGeometry(1, 1), base(0xffffff, 0.91), 120)
  const pts = Array.from({ length: 70 }, () => ({
    dir: vec(rnd() - 0.5, rnd() - 0.34, rnd() - 0.5).normalize(),
    t: rnd() * 0.48 + 0.46,
    k: rnd(),
    a: tau * rnd(),
  }))
  const q = new T.Quaternion(),
    o = vec()
  return (game) => {
    const { action, pos } = game.hero
    if (action?.kind === 'dodge') {
      const k = sin(PI * clamp(action.age / action.spec.duration))
      const dir = action.dir
      q.setFromUnitVectors(Y, dir)
      for (const p of pts.slice(0, 16)) {
        const lateral = 12 * cos(p.a)
        o.copy(pos).addScaledVector(dir, -(9 + 25 * p.k) * k)
        o.x -= dir.z * lateral
        o.z += dir.x * lateral
        o.y = 4 + 37 * p.t
        const size = k * (0.12 + 0.16 * p.k)
        sparks.add(o, q, size, k * (4 + 13 * p.t), size, p.k > 0.45 ? 0xcaff81 : 0x99f6ff)
      }
    }
    for (const e of game.events) {
      const a = e.age,
        f = e.scale
      if (['strike', 'shield', 'shatter', 'hurt', 'parry', 'launch', 'pulse'].includes(e.type) && a < 0.92) {
        const pale = ['shield', 'shatter', 'hurt'].includes(e.type)
        for (const p of pts) {
          const u = a / (p.t * (e.type === 'shatter' ? 1 : 0.61))
          if (u >= 1) continue
          o.copy(e.pos).addScaledVector(p.dir, (e.type === 'pulse' ? 61 : 26) * f * p.t * (1 - (1 - u) ** 3))
          o.y += e.type === 'pulse' ? 32 : 0
          o.y -= u * u * 11
          const w = (1 - u) * f * qFactor(p.k)
          sparks.add(
            o,
            q.setFromUnitVectors(Y, p.dir),
            w,
            w * 5.6,
            w,
            p.k > 0.72 ? 0xffefc1 : pale ? 0xff7938 : 0x7dfcff,
          )
        }
      }
      if (['dash', 'dust', 'heel', 'blast'].includes(e.type) && a < 1.88) {
        for (let j = 0; j < 26; j++) {
          const p = pts[j],
            u = a / (p.t * 1.69)
          if (u > 1) continue
          const r = f * (6 + 22 * p.k * (1 - (1 - u) ** 3)),
            sz = (1 - u) * f * (1.2 + 4 * p.k)
          o.copy(e.pos).add(vec(sin(p.a) * r, u * 6 + p.t, cos(p.a) * r))
          dust.add(o, q.setFromAxisAngle(Y, p.a + u * 2), sz, sz * 0.63, sz, p.k > 0.45 ? 0x8899ad : 0xc3bdab)
        }
      }
      if (e.type === 'blast' && a < 2.56) {
        for (const p of pts) {
          const u = a / (1.74 + p.t)
          if (u >= 1) continue
          const r = (1 - Math.exp(-7 * u)) * f * (3 + 18 * p.k)
          o.copy(e.pos).add(vec(r * cos(p.a), 8 + u * 59 * p.t * f, r * sin(p.a)))
          const size = (0.34 + p.k) * f * 9 * (1 - smooth(0.46, 1, u))
          smoke.add(
            o,
            q.setFromAxisAngle(Y, p.a + u * 2.51),
            size,
            size * 1.28,
            size,
            p.k > 0.54 ? 0x514551 : 0x333348,
          )
          if (u < 0.64)
            fire.add(
              o,
              q.setFromAxisAngle(Y, p.a),
              size * 1.08,
              size * 1.65,
              size * 1.13,
              p.k > 0.54 ? 0xfe762a : 0xffcb6c,
            )
        }
      }
    }
    for (const pool of [sparks, dust, smoke, fire]) pool.flush()
  }
}
function qFactor(v) {
  return 0.41 + v * 0.34
}

export function duelFX(stage, root, mech, angel) {
  const { uni } = stage,
    glow = haloMap()
  function sprite(color) {
    const spr = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        color,
      }),
    )
    root.add(spr)
    return (p, sz, alpha = 1) => {
      spr.visible = alpha > 0.01
      spr.position.copy(p)
      spr.scale.setScalar(sz)
      spr.material.opacity = alpha
    }
  }
  const glowFist = sprite(sky),
    shine = sprite(0xff3311),
    mask = sprite(rose),
    beamFlare = sprite(0xff52b8)
  const jets = [sprite(0xbdff1d), sprite(0xbdff1d)]
  const light = beam(root, rose),
    column = beam(root, rose),
    cross = beam(root, rose)
  const shield = barrier(root, 0xff8424),
    block = barrier(root, 0x39ddff)
  const reticle = hazard(root),
    sparks = particles(root)
  const ringWave = ring(root, sky, 0.954),
    lift = ring(root, 0xff7d39, 0.964)
  const crash = ring(root, 0xffab37, 0.955, 88),
    regen = ring(root, 0xffa135, 0.98, 8)
  const punch = sprite(0xffffbc),
    guardGlow = sprite(0xff7226)
  const plates = Array.from({ length: 18 }, () => {
    const zone = ring(root, 0x10182b, 0.04, 13)
    zone.material.blending = T.NormalBlending
    zone.material.opacity = 0.68
    return zone
  })
  const shadow = [mech.root, angel.root].map(() => {
    const disc = ring(root, 0x080e23, 0)
    disc.material.blending = T.NormalBlending
    return disc
  })
  return (game) => {
    const p = game.hero,
      b = game.boss,
      a = b.action,
      f = p.action,
      t = game.age
    const dir = p.pos.clone().sub(b.pos).normalize()
    const c = angel.core.getWorldPosition(vec())
    const h = angel.newFace.getWorldPosition(vec())
    const arm = angel.limbs[a?.side === -1 ? 0 : 1].palm.localToWorld(vec(0, -6, 0))
    const strength = a && !a.spent ? a.progress : 0
    const isFinal = a?.kind === 'final'
    const detonating = isFinal && a.spent
    const crossFire = a?.kind === 'cross'
    const lance = a?.kind === 'lance'
    const pulse = f?.kind === 'pulse'
    const blast = game.events.findLast((e) => e.type === 'blast')
    const blow = game.events.findLast((e) => ['shatter', 'strike', 'hurt', 'parry', 'shield'].includes(e.type))
    const core = angel.root.visible ? 1 : 0
    shadow.forEach((m, i) => {
      m.position.copy(i ? b.pos : p.pos)
      m.position.y = 0.503
      m.scale.set(i ? 29 : 25, i ? 18 : 14, 1)
      m.material.opacity = i ? 0.73 * (1 - smooth(48, 121, angel.root.position.y)) * core : 0.79 * game.lift
    })
    lift.visible = t >= launch.stop && t < launch.stop + 0.66
    lift.position.set(-8, 0.62, 1499)
    lift.scale.setScalar(29 + (t - launch.stop) * 53)
    lift.material.opacity = 1 - smooth(launch.stop, launch.stop + 0.66, t)
    shine(c, 45 + 33 * strength, core * (0.27 + (isFinal ? 1 : 0) + b.blink))
    mask(h, 23 + 33 * strength, crossFire || isFinal ? 0.56 + strength : 0.01)
    const guard = p.guard ? 1 : 0
    reticle(a, b, t)
    shield(
      b.pos,
      dir,
      40,
      64,
      23,
      (b.field ? 0.27 + (0.22 * b.field) / 84 : 0) * core * smooth(2.82, 3.7, t),
      b.guardFlash,
      t,
    )
    block(p.pos, dir.clone().negate(), 34, 53, 21, guard * 0.75, p.shieldFlash, t)
    const travel = a ? a.age - a.wind : 0
    const w = smooth(-0.05, 0.064, travel) - smooth(0.21, 0.49, travel)
    const end = arm.clone().addScaledVector(a?.dir || dir, 184 * smooth(-0.05, 0.085, travel))
    end.y = 52
    light(arm, end, lance ? w : 0)
    beamFlare(arm, 48, lance ? strength * 0.73 + w : 0)
    guardGlow(c, 74, detonating ? 0 : b.guardFlash * 0.65)
    if (a && crossFire) {
      const d = a.target.clone()
      d.y = 0.75
      column(d, d.clone().add(vec(0, 152, 0)), w * 4.1)
      const x = d.clone().add(vec(0, 106, 0)),
        side = vec(-dir.z, 0, dir.x).multiplyScalar(59)
      cross(x.clone().sub(side), x.clone().add(side), w * 2.38)
    } else {
      column(c, c, 0)
      cross(c, c, 0)
    }
    const s = f?.kind === 'heavy' || f?.kind === 'hook' ? 1 : 0
    const hand = mech.arms[s].palm.localToWorld(vec(0, -3, 0))
    glowFist(hand, 26, f?.kind === 'heavy' ? sin((PI * f.age) / f.spec.duration) : 0.0)
    const thrust = f?.kind === 'dodge' ? sin(PI * clamp(f.age / f.spec.duration)) : 0
    const charge = max(thrust, p.pace * 0.5)
    jets.forEach((jet, j) =>
      jet(
        mech.torso.localToWorld(vec(j ? 6 : -6, 23.5, -7)),
        8 + charge * 14 + thrust * 12,
        charge * 0.54 + thrust * 0.19,
      ),
    )
    if (blow) {
      punch(blow.pos, 57, 1 - smooth(0.0, 0.32, blow.age))
      if (blow.age < 0.27) {
        uni.explosion.value.copy(blow.pos)
        uni.energy.value = (1 - blow.age / 0.27) * 0.95
      }
    } else punch(c, 0, 0)
    const shock = game.events.findLast((e) => e.type === 'pulse')
    ringWave.visible = !!shock && shock.age < 0.81
    if (shock) {
      ringWave.position.copy(shock.pos)
      ringWave.position.y = 38
      ringWave.scale.setScalar(10 + shock.age * 233)
      ringWave.material.opacity = 1 - smooth(0.24, 0.79, shock.age)
    }
    regen.visible = a?.kind === 'heal'
    if (regen.visible) {
      regen.position.copy(b.pos)
      regen.position.y = 105 * ((t * 1.7) % 1)
      regen.scale.setScalar(31)
    }
    crash.visible = !!blast && blast.age < 0.96
    if (blast) {
      crash.scale.setScalar(13 + blast.age * 102 * blast.scale)
      crash.position.copy(blast.pos)
      crash.position.y = 4 + blast.age * 7
      crash.material.opacity = 1 - blast.age
      if (blast.age < 0.59) {
        uni.energy.value = (1 - blast.age / 0.59) * 1.39
        uni.explosion.value.copy(blast.pos)
      }
    }
    plates.forEach((m, i) => {
      const q = game.debris[i]
      m.visible = !!q
      if (q) {
        m.position.copy(q.pos)
        m.position.y = 0.523 + 0.002 * i
        m.scale.set(16.5 * q.scale, 14.2 * q.scale, 1)
      }
    })
    sparks(game)
  }
}
