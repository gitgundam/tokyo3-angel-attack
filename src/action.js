import * as T from 'three'
import { Ink, vec, rng, PI, tau, sin, cos, smooth, mix, max, min, clamp } from './shape.js'
import { aircraftPosition, Wake } from './fleet.js'
import { motion, footfalls } from './angel.js'

const next = rng(92),
  up = vec(0, 1, 0)
export const salvos = []
for (const [start, count, gap] of [
  [11.68, 15, 0.43],
  [35.64, 18, 0.254],
  [-8.3, 9, 0.53],
]) {
  for (let i = 0; i < count; i++) {
    const index = [0, 0, 2, 4, 3, 5, 6, 2][i % 8]
    const t = start + i * gap,
      dt = 1.64 + next() * 0.34
    const from = aircraftPosition(index, t)
    const target = vec(
      (next() - 0.5) * 33,
      53 + next() * 36 + motion(t + dt).lift,
      motion(t + dt).z + 16 + next() * 8,
    )
    const arc = vec((next() - 0.5) * 50, 15 + next() * 28, (next() - 0.5) * 32)
    salvos.push({ from, target, arc, t, dt, index })
  }
}
const blastEvents = [
  ...salvos.map(({ t, dt, target }, i) => ({
    at: t + dt,
    p: target,
    radius: 6 + next() * 6,
    kind: 0,
    life: 2.15 + next() * 0.47,
  })),
  { at: 39.03, p: vec(-7, 5, 138), radius: 13, kind: 0, life: 2.13 },
  { at: 65.75, p: vec(-24, 29, 1053), radius: 26, kind: 0, life: 3.54 },
  { at: 29.89, p: aircraftPosition(1, 29.89), radius: 13, kind: 0, life: 2.9 },
  { at: 35.02, p: aircraftPosition(1, 35.02), radius: 11, kind: 0, life: 4.5 },
]
for (let k = 0; k < 13; k++)
  blastEvents.push({
    at: 30.17 + k * 0.36,
    p: aircraftPosition(1, 30.17 + k * 0.36),
    radius: 4 + next() * 4,
    kind: 1,
    life: 4.2,
  })
for (let t of [35.46, 39.02]) {
  for (let i = 0; i < 10; i++) {
    let a = (tau * i) / 10
    blastEvents.push({
      at: t + i * 0.03,
      p: vec(11 * cos(a), 3, motion(t).z + 11 * sin(a)),
      radius: 11 + next() * 6,
      drift: vec(cos(a) * 51, 6, sin(a) * 51),
      kind: 2,
      life: 4.4,
    })
  }
}
for (let t of footfalls) {
  if (t < -20) continue
  const { phase, z } = motion(t)
  blastEvents.push({ at: t, p: vec(cos(phase) > 0 ? -17 : 17, 1, z + 12), radius: 5.7, kind: 2, life: 1.95 })
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [u, v] of [
    [0, 1],
    [0.08, 0.94],
    [0.22, 0.58],
    [0.46, 0.24],
    [0.76, 0.056],
    [1, 0],
  ])
    g.addColorStop(u, 'rgba(255,255,255,' + v + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
function bloom(scene, map, color) {
  const m = new T.SpriteMaterial({
    map,
    color,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  const s = new T.Sprite(m)
  scene.add(s)
  return (p, sz, alpha) => {
    s.visible = alpha > 0.02
    if (s.visible) {
      s.position.copy(p)
      s.scale.setScalar(sz)
      m.opacity = alpha
    }
  }
}

function blastClouds({ scene, uni }) {
  const g = new T.IcosahedronGeometry(1, 1)
  const count = 560,
    attrs = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  g.setAttribute('plume', attrs)
  const mat = new T.ShaderMaterial({
    uniforms: { noiseTex: uni.noiseTex },
    vertexShader: `
      attribute vec4 plume;
      varying vec3 normalW;
      varying vec3 point;
      varying vec4 data;
      void main(){
        data=plume;
        mat3 m=mat3(instanceMatrix);
        normalW=normalize(m*normal);
        point=position;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 normalW;varying vec3 point;varying vec4 data;
      uniform sampler2D noiseTex;
      void main(){
        float u=data.x;
        vec3 n=normalize(normalW);
        vec2 q=(point.xy+point.z*.32+data.z)*.0195;
        float a=texture2D(noiseTex,q).r*.15+texture2D(noiseTex,q*3.8).g*.085;
        float l=dot(n,normalize(vec3(-.57,.81,.42)))+.48*a;
        float d=length(point.xy)*.14+(1.-l)*.084+a;
        vec3 smoke=mix(vec3(.115,.107,.142),vec3(.354,.308,.3),smoothstep(.08,.14,l));
        smoke=mix(smoke,vec3(.572,.526,.477),smoothstep(.63,.71,l));
        if(data.y>1.5)smoke=mix(smoke,vec3(.842,.807,.74),.63+.26*l);
        float fireAge=u*1.3+d+data.w;
        vec3 fire=mix(vec3(1.,.99,.777),vec3(1.,.727,.132),smoothstep(.36,.48,fireAge));
        fire=mix(fire,vec3(1.,.305,.043),smoothstep(.58,.615,fireAge));
        fire=mix(fire,vec3(.646,.109,.025),smoothstep(.78,.84,fireAge));
        vec3 color=mix(fire,smoke,smoothstep(.89,1.045,fireAge));
        if(data.y>.5)color=smoke;
        gl_FragColor=vec4(color,1.);
      }`,
  })
  const clouds = new T.InstancedMesh(g, mat, count)
  clouds.frustumCulled = false
  scene.add(clouds)
  const parts = Array.from({ length: 18 }, (_, i) => {
    const dir = vec(next() - 0.5, next() - 0.42, next() - 0.5).normalize()
    return { dir, rad: 0.29 + next() * 0.38, spread: i === 0 ? 0 : 0.31 + next() * 0.72, lag: next() * 0.11 }
  })
  const dummy = new T.Object3D()
  return (t) => {
    let j = 0
    for (const e of blastEvents) {
      const f = (t - e.at) / e.life
      if (f < 0 || f >= 1) continue
      for (const { dir, rad, spread, lag } of parts) {
        const u = (f - lag) / (1 - lag)
        if (u < 0 || j >= count) continue
        let expansion = 1 - (1 - u) ** 6
        const sz = e.radius * rad * (0.36 + 0.73 * expansion) * (1 - smooth(0.49 + lag, 1, u))
        dummy.position.copy(e.p).addScaledVector(dir, e.radius * spread * expansion)
        dummy.position.y += u * (e.kind === 2 ? 5 : 18)
        if (e.drift) dummy.position.addScaledVector(e.drift, 1 - (1 - u) ** 2)
        dummy.position.x += 5 * u
        dummy.rotation.set(3 * dir.x + u, 2 * dir.z - u, dir.y + u * 1.6)
        dummy.scale.set(sz, sz * (e.kind === 2 ? 0.63 : 1), sz)
        dummy.updateMatrix()
        clouds.setMatrixAt(j, dummy.matrix)
        attrs.setXYZW(j, u, e.kind, dir.x, 0.19 * spread)
        j++
      }
    }
    clouds.count = j
    clouds.visible = j > 0
    clouds.instanceMatrix.needsUpdate = attrs.needsUpdate = true
  }
}
function field(scene) {
  const geo = new T.RingGeometry(0.97, 1, 8, 1, PI / 8)
  const rings = Array.from({ length: 8 }, (_, i) => {
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        transparent: true,
        color: i % 2 === 0 ? 0xff8b20 : 0xffcc52,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(m)
    return m
  })
  return (t, z) => {
    const u = smooth(14, 14.53, t) - smooth(18.62, 20.6, t) + smooth(39.14, 39.87, t) - smooth(41.3, 42.92, t)
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i]
      r.visible = u > 0.01
      r.position.set(-2, 70 + motion(t).lift, z + 32 + i * 0.49)
      r.scale.setScalar((11 + i * 4.6 + sin(t * 7 + i)) * u)
      r.material.opacity = u * (0.5 + 0.32 * cos(t * 9 + i * 0.84))
    }
  }
}

export function createAction(stage, angel, fleet) {
  const { scene, uni, camera, mats } = stage
  const clouds = blastClouds(stage),
    shield = field(scene),
    light = glowTexture()
  const rockets = Array.from({ length: 12 }, () => {
    const tail = new Wake(scene, 0xfff5d4, 26, 0.94)
    const head = new Ink().ball(0, 0, 0, 0.56, 0.56, 1.47, 0xffec8d, 8).mount(scene, mats.lit)
    return { tail, head, lamp: bloom(scene, light, 0xffb526) }
  })
  const flashes = Array.from({ length: 12 }, () => bloom(scene, light, 0xff8122))
  const ray = new T.Group()
  scene.add(ray)
  for (let i = 0; i < 3; i++) {
    const m = new T.Mesh(
      new T.CylinderGeometry([0.53, 1.22, 3.37][i], [0.46, 1.17, 3.6][i], 1, 12),
      new T.MeshBasicMaterial({
        color: [0xfffafa, 0xff42ae, 0xea2294][i],
        depthWrite: false,
        blending: T.NormalBlending,
        transparent: true,
        opacity: [1, 0.89, 0.26][i],
      }),
    )
    m.renderOrder = 5 - i
    ray.add(m)
  }
  const charge = bloom(scene, light, 0xff379f),
    targetGlow = bloom(scene, light, 0xffcca7)
  const shards = new Ink()
    .loft(
      [
        [-0.74, 0.045, 0.069],
        [0.5, 0.22, 0.21],
        [1, 0.06, 0.07],
      ],
      0xffd15b,
      5,
    )
    .geometry()
  const sparks = new T.InstancedMesh(shards, mats.lit, 660)
  sparks.frustumCulled = false
  scene.add(sparks)
  const dummy = new T.Object3D()
  const particles = Array.from({ length: 45 }, () => ({
    dir: vec(next() - 0.5, next() - 0.45, next() - 0.5).normalize(),
    rate: 0.38 + next() * 0.76,
  }))
  const ripples = Array.from({ length: 4 }, (_, i) => {
    const geo = new T.RingGeometry(0.966, 1, 80)
    const mat = new T.MeshBasicMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      color: 0xf9fcff,
    })
    let m = new T.Mesh(geo, mat)
    scene.add(m)
    m.rotation.x = PI / 2
    return m
  })
  const exhaust = fleet.craft.map(() => [bloom(scene, light, 0xff9754), bloom(scene, light, 0xff9754)])
  let shake = 0
  function update(t) {
    clouds(t)
    const { z } = motion(t)
    shield(t, z)
    fleet.craft.forEach(({ obj }, i) => {
      for (let j = 0; j < 2; j++) {
        let p = vec(j ? 8 : -8, 0.21, -3.85)
          .multiplyScalar(obj.scale.x)
          .applyQuaternion(obj.quaternion)
          .add(obj.position)
        exhaust[i][j](p, 5.2 + 0.27 * sin(23 * t), obj.visible ? 0.63 : 0)
      }
    })
    let j = 0,
      flash = 0,
      energy = 0,
      h = 0,
      k = 0
    shake = 0
    for (const blast of blastEvents) {
      const u = t - blast.at
      if (u < 0 || u > 1.19 || blast.kind !== 0) continue
      const e = 1 - smooth(0.01, 0.63, u)
      if (energy < e) {
        energy = e
        uni.explosion.value.copy(blast.p)
      }
      if (h < flashes.length) flashes[h++](blast.p, blast.radius * 5.6, e)
      flash += 0.12 * (1 - smooth(0, 0.225, u))
      shake = max(shake, 0.36 * e)
      for (const { dir, rate } of particles) {
        if (u > rate || k >= 660) continue
        const w = u / rate
        dummy.position.copy(blast.p).addScaledVector(dir, blast.radius * (0.58 + 2.36 * rate * (1 - (1 - w) ** 2)))
        dummy.position.y -= w * w * 11
        dummy.scale.set(0.82 * (1 - w), 1.85 * (1 - w), 0.82 * (1 - w))
        dummy.quaternion.setFromUnitVectors(up, dir)
        dummy.updateMatrix()
        sparks.setMatrixAt(k++, dummy.matrix)
      }
    }
    while (h < flashes.length) flashes[h++](null, 0, 0)
    sparks.visible = k > 0
    sparks.count = k
    sparks.instanceMatrix.needsUpdate = true
    for (const event of salvos) {
      const u = (t - event.t) / event.dt
      if (u < 0 || u > 1.32 || j >= rockets.length) continue
      const { head, tail, lamp } = rockets[j++]
      const curve = (v) => {
        const f = clamp(u - 0.73 * v)
        return event.from
          .clone()
          .lerp(event.target, f)
          .addScaledVector(event.arc, f * (1 - f) * 2.5)
      }
      tail.update(camera, curve, 0.435, 1 - smooth(1, 1.32, u))
      head.position.copy(curve(0))
      head.lookAt(curve(-0.04))
      head.visible = u < 1
      lamp(head.position, 9, u < 1 ? 0.98 : 0)
    }
    while (j < rockets.length) {
      const { head, tail, lamp } = rockets[j++]
      head.visible = tail.obj.visible = false
      lamp(null, 0, 0)
    }
    const A = angel.hand.localToWorld(vec(0, -7, 0))
    const B = aircraftPosition(1, min(t, 29.89))
    const beamTime = t
    const dir = B.clone().sub(A),
      size = dir.length()
    const f = smooth(29.41, 29.89, beamTime),
      width = smooth(29.38, 29.53, beamTime) - smooth(30.45, 30.97, beamTime)
    ray.visible = width > 0.001
    ray.position.copy(A).lerp(B, f * 0.5)
    ray.quaternion.setFromUnitVectors(up, dir.normalize())
    ray.scale.set(width, size * f, width)
    charge(A, 19 + sin(34 * t) * 4, smooth(27.83, 29.47, beamTime) - smooth(30.49, 31.5, beamTime))
    targetGlow(B, 44, smooth(29.71, 29.91, beamTime) - smooth(30.04, 30.83, beamTime))
    const jump = smooth(35.18, 35.46, t) - smooth(35.46, 36.42, t)
    const land = smooth(38.84, 39.02, t) - smooth(39.02, 40.1, t)
    ripples.forEach((r, i) => {
      const u = (t - (t > 38 ? 39.02 : 35.46) - i * 0.175) * 0.66
      r.visible = u >= 0 && u < 1
      r.position.set(0, 2.3 + u * (t > 38 ? 9 : 26), motion(t > 38 ? 39.02 : 35.46).z)
      r.material.opacity = 0.53 * (1 - u)
      r.scale.setScalar(12 + u * 86)
    })
    uni.energy.value = energy
    uni.flash.value =
      (flash + 0.11 * (jump + land) + 0.14 * (smooth(29.31, 29.49, beamTime) - smooth(29.49, 29.88, beamTime))) *
      (1 - smooth(57, 380, camera.position.distanceTo(uni.anchor.value)))
    shake += 0.8 * (jump + land) + width * 0.47
    return shake
  }
  return { update }
}
