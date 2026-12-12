import * as T from 'three'
import { Ink, group, rng, sin, cos, tau, PI, mix, min, max, smooth, clamp, abs } from './shape.js'
import { shop } from './streets.js'
import { motion, footfalls as landings } from './angel.js'

const plans = []
const push = (x, z, w, d, h, at, style = 1, theme = 4) => plans.push({ x, z, w, d, h, at, style, theme })
// At the approach, the long forearms pass along the shop roofs.
push(-29, -32, 18, 20, 31, -6, 6, 2)
push(29, -29, 16, 23, 28, Infinity, 4, 4)
push(30, 6, 20, 25, 36, 1.78, 1, 0)
push(-30, 12, 19, 21, 29, 3.5, 7, 6)
push(27.6, 35, 16, 21, 27, 7.7, 4, 7)
push(-30, 36, 21, 18, 34, Infinity, 2, 0)
push(-29, 66, 19, 23, 36, 12.2, 2, 5)
push(29, 65, 20, 21, 18, 17.43, 7, 1)
push(28.5, 88, 19, 16, 32, 19.88, 6, 6)
push(-27.5, 87, 17, 14, 26, 27.1, 4, 3)
push(-29, 118, 19, 22, 23, 33.7, 5, 4)
push(30, 119, 21, 23, 23, 39.6, 2, 2)
push(-31, 141, 22, 18, 22, 43.8, 3, 0)
push(30, 141, 20, 18, 16, Infinity, 7, 1)
push(-31, 179, 22, 29, 20, Infinity, 4, 4)
push(31, 179, 22, 30, 28, Infinity, 6, 6)
push(-29, 208, 19, 22, 26, Infinity, 0, 0)
push(29, 209, 18, 22, 19, Infinity, 3, 5)
push(-30, 238, 21, 21, 18, Infinity, 7, 4)
push(30, 238, 22, 20, 21, Infinity, 5, 7)
for (let j = 0; j < 13; j++)
  for (const s of [-1, 1]) {
    const z = 1053 + j * 27
    if (abs(z - 1170) < 10 || abs(z - 1290) < 13) continue
    const when = [
      s < 0 ? 65.73 : Infinity,
      Infinity,
      Infinity,
      75.8,
      74.98,
      82.71,
      89.12,
      94.9,
      100.25,
      105.6,
      112.32,
      118.05,
      123.12,
    ][j]
    const h = 20 + ((j * 7 + 4 * s + 12) % 6) * 5.3
    push(
      s * 23.75,
      z,
      10.6,
      17.5,
      h,
      when < 80 ? when + (s > 0 ? 1.2 : 0) : when + (s > 0 ? 0.12 : 2.25),
      j % 3 === 0 ? 8 : j % 7,
      (j + 2) % 8,
    )
  }

const crossings = [
  { z: 1170, at: 81.79 },
  { z: 1290, at: 107.52 },
]
const damagePoints = plans.filter((p) => Number.isFinite(p.at)).map((p) => ({ ...p, kind: 'building' }))
damagePoints.push({ x: -6.8, z: 138, h: 4, at: 35.0, kind: 'wreck' })
for (const b of crossings) damagePoints.push({ ...b, x: 8, h: 14, kind: 'bridge' })
export const impacts = damagePoints.sort((a, b) => a.at - b.at)

function fractureGeometry(seed, w, d, h) {
  const rnd = rng(seed),
    g = new Ink(),
    iron = 0x4d3f3c
  const deck = 1.9 + rnd() * 1.38
  const broken = [0x777574, 0x646367, 0x4f515a, 0x777168, 0x928d84]
  g.box(0, deck / 2, 0, w, deck, d, broken[1], broken[2])
  for (let j = 0; j < 78; j++) {
    const x = (rnd() - 0.5) * w,
      z = (rnd() - 0.5) * d
    const r = 0.66 + rnd() * 2.42
    const y = deck + rnd() ** 2 * 3.82
    g.loft(
      [
        [0.15, r, r * 0.79, x, z],
        [y * 0.73, r * 0.93, r, x + 1, z + 0.6],
        [y, 0.32, 0.42, x - 0.4, z + 0.83],
      ],
      broken[j % 5],
      5,
      'y',
      true,
    )
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const x = (i / 5 - 0.5) * (w - 1),
        z = s * d * 0.46
      const H = deck + 2.3 + rnd() * 4
      g.box(x, H / 2, z, 0.84, H, 0.74, 0x85817b)
      for (let k = 0; k < 3; k++) {
        let a = x + (k - 1) * 0.19
        g.pipe([a, H, z], [a + 0.81 * rnd(), H + 0.6 + rnd() * 1.75, z + rnd() * 0.68], 0.064, 0.039, iron)
      }
      if (i < 5) {
        g.pipe([x, H - 0.6, z], [x + w / 5, H - 2.2, z - 0.47], 0.37, 0.36, 0x565860, 4)
      }
    }
  return g
}

function scars(scene, points) {
  const base = new Ink(),
    rnd = rng(88)
  function mark(x, z, w, l) {
    const n = 17
    const coords = []
    for (let k = 0; k < n; k++) {
      const a = (k * tau) / n,
        r = 0.79 + rnd() * 0.35
      coords.push([x + cos(a) * w * r, 0.218, z + sin(a) * l * r])
    }
    for (let i = 0; i < n; i++) {
      const [X, Y, Z] = coords[i]
      base.quad([x, Y, z], coords[(i + 1) % n], coords[i], [x, Y, z], 0x36363c)
      if (i % 2 === 1) {
        const a = (i * tau) / n
        const path = [[X, Y, Z]]
        for (let j = 1; j < 6; j++)
          path.push([X + cos(a) * j * 0.9 + (rnd() - 0.5) * 1.4, Y, Z + sin(a) * j * 0.84 + (rnd() - 0.5) * 1.44])
        base.path(path, 0.086, 0x242631, 4)
      }
    }
  }
  const marks = []
  for (const [at, x, z] of points) {
    const start = base.idx.length
    mark(x, z, 4.44, 7.65)
    marks.push({ at, end: base.idx.length, start })
  }
  return { base, marks }
}

function debris(stage, sites) {
  const geom = new T.DodecahedronGeometry(1, 0)
  geom.deleteAttribute('uv')
  const count = sites.length * 42
  const colors = new Uint8Array(geom.attributes.position.count * 3).fill(168)
  geom.setAttribute('color', new T.Uint8BufferAttribute(colors, 3, true))
  const mat = new T.ShaderMaterial({
    defines: { TOWN: 1 },
    vertexShader: stage.mats.town.vertexShader,
    fragmentShader: stage.mats.town.fragmentShader,
    uniforms: stage.uni,
  })
  const obj = new T.InstancedMesh(geom, mat, count)
  obj.frustumCulled = false
  obj.layers.enable(1)
  const dummy = new T.Object3D(),
    random = rng(31)
  const parts = []
  for (const b of sites) {
    for (let i = 0; i < 42; i++) {
      const a = random() * tau,
        s = 0.15 + random() ** 2 * 1.22,
        d = 9 + random() * 14
      const h = b.h * (0.52 + random() * 0.48)
      parts.push({
        b,
        s,
        a,
        d,
        h,
        dx: cos(a) * d,
        dz: sin(a) * d,
        delay: random() * 0.76,
        fall: sqrtTime(h) + random() * 0.38,
      })
    }
  }
  function sqrtTime(h) {
    return Math.sqrt(h / 10) + 0.44
  }
  stage.scene.add(obj)
  const oldVertex = mat.vertexShader
  mat.vertexShader = oldVertex
    .replace('modelMatrix*vec4(position,1.)', 'modelMatrix*instanceMatrix*vec4(position,1.)')
    .replace('normalMatrix*normal', 'normalMatrix*mat3(instanceMatrix)*normal')
  return (t) => {
    let j = 0
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i],
        u = (t - p.b.at - p.delay) / p.fall
      if (u < 0) continue
      const f = min(1, u)
      const height =
        (p.h + f * 13) * (1 - f * f) +
        p.s * 0.32 +
        max(0, sin((u - 1) * PI * 3)) * (u > 1 ? max(0, 1.4 - (u - 1) * 2.4) : 0)
      dummy.position.set(p.b.x + p.dx * f, height, p.b.z + p.dz * f)
      dummy.rotation.set(p.a + f * 5, 3 * f + p.d, 4 * f + p.a)
      dummy.scale.set(1.21 * p.s, p.s * 0.65, p.s * 0.83)
      dummy.updateMatrix()
      obj.setMatrixAt(j++, dummy.matrix)
    }
    obj.count = j
    obj.instanceMatrix.needsUpdate = true
  }
}

// Billowing smoke, drifting dust and fire are mesh instances. They remain in the
// same place when the observer changes height or walks around a building.
function smoke(stage, sites) {
  const geo = new T.IcosahedronGeometry(1, 1),
    count = sites.length * 33
  const attribute = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  geo.setAttribute('attr', attribute)
  const mat = new T.ShaderMaterial({
    uniforms: stage.uni,
    vertexShader: `
    attribute vec4 attr;
    varying vec4 data;
    varying vec3 vNormal,local;
    varying float dist;
    void main(){
      local=position;
      data=attr;
      vNormal=normalize(mat3(instanceMatrix)*normal);
      float twist=sin(position.z*6.+data.z*7.)*sin(position.x*8.+position.y*3.+data.z);
      vec3 pos=position*(1.+twist*.188);
      if(attr.y>.5&&attr.y<1.5){pos.xz*=max(.063,.91-pos.y*.68);pos.x+=pos.y*pos.y*.395;}
      vec4 p=instanceMatrix*vec4(pos,1.);
      dist=distance(p.xyz,cameraPosition);
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader: `
    uniform sampler2D noiseTex;
    varying vec4 data;
    varying vec3 vNormal,local;
    varying float dist;
    void main(){
      vec2 uv=(local.xy+local.z*.5+data.z)*.014;
      float f=texture2D(noiseTex,uv).r*.36+texture2D(noiseTex,uv*4.39).g*.18;
      float l=dot(normalize(vNormal),normalize(vec3(-.63,.85,.44)))+.88*f;
      vec3 col=mix(vec3(.101,.111,.146),vec3(.295,.277,.304),smoothstep(.19,.26,l));
      col+=vec3(.18,.187,.20)*smoothstep(.71,.79,l);
      col+=vec3(.29,.292,.32)*data.x;
      if(data.y>1.5)col=mix(vec3(.45,.38,.325),vec3(.918,.838,.71),smoothstep(-.88,1.15,l));
      else if(data.y>.5)col=mix(vec3(.93,.145,.022),vec3(1.,.915,.284),smoothstep(.31,.42,1.-data.x-f*.89));
      else col+=vec3(.566,.107,.007)*pow(1.-data.x,6.);
      float alpha=1.;
      if(data.y>1.5){
        float edge=pow(max(0.,1.-length(local.xy)*.79),.47);
        alpha=(.21+f*.78)*edge*(1.-smoothstep(.29,1.,data.x))*smoothstep(0.,6.,dist);
        col=mix(col,vec3(.77,.693,.612),.25);
      }
      gl_FragColor=vec4(mix(col,vec3(.58,.76,.84),1.-exp(-.00155*max(0.,dist-90.))),alpha);
    }`,
  })
  const obj = new T.InstancedMesh(geo, mat, count)
  obj.frustumCulled = false
  stage.scene.add(obj)
  const dustAttr = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const dustGeo = geo.clone()
  dustGeo.setAttribute('attr', dustAttr)
  const dustMat = new T.ShaderMaterial({
    vertexShader: mat.vertexShader,
    fragmentShader: mat.fragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms: stage.uni,
  })
  const dust = new T.InstancedMesh(dustGeo, dustMat, count)
  dust.frustumCulled = false
  stage.scene.add(dust)
  const d = new T.Object3D()
  return (t) => {
    let k = 0,
      jd = 0
    function set(x, y, z, r, h, u, kind, seed) {
      d.position.set(x, y, z)
      d.scale.set(r, h, r)
      d.rotation.set(u + seed, u * 3 + seed * 5, kind === 1 ? sin(t * 4 + seed) * 0.2 : u)
      d.updateMatrix()
      if (kind === 2) {
        dust.setMatrixAt(jd, d.matrix)
        dustAttr.setXYZW(jd++, u, kind, seed, 1)
      } else {
        obj.setMatrixAt(k, d.matrix)
        attribute.setXYZW(k++, u, kind, seed, 1)
      }
    }
    for (let i = 0; i < sites.length; i++) {
      let { x, z, at, h, kind } = sites[i]
      const elapsed = t - at
      if (stage.uni.combat.value && z > 1260) continue
      if (elapsed < 0 || Math.hypot(x - stage.camera.position.x, z - stage.camera.position.z) > 870) continue
      const crash = kind === 'wreck' || kind === 'bridge'
      if (elapsed < 6.5) {
        const u = clamp(elapsed / 6.5)
        for (let j = 0; j < 14; j++) {
          let a = j * 2.4
          let r = (1 - (1 - u) ** 4) * (1 - smooth(0.43, 1, u)) * (6.8 + sin(a) * 2.81)
          let off = (1 - (1 - u) ** 3) * (18 + 6.43 * sin(i * a))
          set(x + cos(a) * off, r * 0.57 + u * 5.35, z + sin(a) * off, r * 1.2, r, u, 2, i + j * 0.163)
        }
      }
      const size = crash ? 0.71 : 1
      let baseH = crash ? 2.7 : 5.64 + (1 - smooth(0.2, 2.54, elapsed)) * (h - 7)
      const fade = smooth(0, 1.2, elapsed) * (1 - 0.36 * smooth(12, 42, elapsed))
      for (let j = 0; j < 12; j++) {
        const u = (elapsed * 0.082 + j / 12) % 1
        if (u > elapsed * 0.1) continue
        const r = (3.7 + u * 8.2) * fade * size * (1 - smooth(0.63, 1, u)) * (0.95 + 0.23 * sin(26 * u + i))
        const px = x + u * u * (13.2 + sin(i) * 7.11) + sin(15 * u + 2 * i) * 2.82
        set(px, baseH + u * 41 * size, z + cos(u * 11 + i) * 2.18, r, r * 1.12, u, 0, i + 2 * j)
      }
      for (let j = 0; j < 7; j++) {
        const u = (elapsed * 0.84 + j / 7) % 1
        const r = 3.17 * (1 - u) * fade * size
        set(x + sin(j * 3.7) * 4, baseH + u * 7.7 * fade, z + cos(j * 2.8) * 3.66, r, r * 2.34, u, 1, i * j)
      }
    }
    obj.count = k
    attribute.needsUpdate = obj.instanceMatrix.needsUpdate = true
    dust.count = jd
    dustAttr.needsUpdate = dust.instanceMatrix.needsUpdate = true
  }
}

export function createDamage(stage, map, sign, fleet) {
  const { scene, mats } = stage
  const dropBridges = bridges(stage, map)
  const buildings = plans
    .map((b, i) => {
      const { root, collision } = shop(scene, mats, map, sign, b, i)
      if (!Number.isFinite(b.at)) return null
      const ruin = fractureGeometry(79 + i, b.w, b.d, b.h).mount(scene, mats.town)
      ruin.position.set(b.x, 0, b.z)
      return { b, root, ruin, collision }
    })
    .filter(Boolean)
  const footfalls = []
  for (let at of landings) {
    const { phase, z } = motion(at)
    footfalls.push([at, cos(phase) > 0 ? -16.65 : 16.65, z + 6])
  }
  const { base, marks } = scars(scene, footfalls)
  const cracks = base.mount(scene, mats.town)
  const smokeUpdate = smoke(stage, impacts),
    debrisUpdate = debris(stage, impacts)
  const wreck = fleet.craft[1].obj.clone()
  scene.add(wreck)
  const wreckBox = map.add(-6.8, 138, 10.3, 12, 6, 'wreck')
  function update(t) {
    let magnitude = 0
    for (const { b, root, ruin, collision } of buildings) {
      const elapsed = t - b.at
      const u = smooth(0.12, 2.96, elapsed)
      const sign = Math.sign(b.x)
      root.visible = elapsed < 2.96
      root.position.set(b.x + sign * 2.7 * u, -u * u * (b.h + 22), b.z + u * 3.54)
      root.rotation.z = -sign * u * 0.57
      root.rotation.x = 0.114 * u
      ruin.visible = elapsed > 0.22
      ruin.scale.y = 0.16 + 0.84 * smooth(0.24, 2.25, elapsed)
      collision.h = mix(b.h, 5.7, u)
      collision.broken = u > 0.23
      const delta = stage.camera.position.distanceTo(root.position)
      if (elapsed > 0 && elapsed < 3)
        magnitude = max(magnitude, (1 - smooth(0, 3, elapsed)) * (1 - smooth(28, 207, delta)))
    }
    wreck.visible = t >= 35.03
    wreckBox.active = wreck.visible
    const crushed = smooth(38.84, 39.19, t)
    wreck.position.set(-6.8, 3.69 - 2.31 * crushed, 138)
    wreck.scale.set(0.89, 0.89 - 0.61 * crushed, 0.89)
    wreck.rotation.set(-0.28 + 0.21 * crushed, 0.45, -0.83 + 0.76 * crushed)
    let end = 0
    for (const mark of marks) if (mark.at <= t) end = mark.end
    cracks.geometry.setDrawRange(0, end)
    dropBridges(t)
    smokeUpdate(t)
    debrisUpdate(t)
    for (const at of landings) {
      let u = t - at
      if (u >= 0 && u < 0.74) magnitude = max(magnitude, (1 - smooth(0.01, 0.74, u)) * 0.53)
    }
    return magnitude
  }
  return { update, buildings }
}

// When the foot reaches a viaduct, the two pinned spans fall toward the median.
// The dropped central pieces leave an opening wide enough to cross on foot.
function bridges({ scene, mats }, map) {
  const pieces = []
  for (const { z, at } of crossings)
    for (const side of [-1, 1]) {
      const root = group(scene, 36 * side, 15, z)
      const frame = new Ink()
      const x = -side * 15
      frame.box(x, 0, 0, 30, 2.5, 9, 0xb3b8b8, 0x838997)
      frame.box(x, -1.42, 0, 30, 1.46, 6, 0x65768a)
      for (const s of [-1, 1]) {
        frame.box(x, 1.76, s * 4.47, 30, 1.21, 0.34, 0xd0dbdc)
        frame.box(x, 1.32, s * 2.88, 30, 0.16, 0.19, 0x35465b)
        for (let i = 1; i < 9; i++) frame.box(-side * i * 3.34, -0.46, s * 4.54, 0.17, 1.02, 0.19, 0x838993)
        frame.pipe([-side * 30, 0.44, s * 3.26], [-side * 32.72, -0.09, s * 3.45], 0.1, 0.084, 0x564640)
      }
      frame.box(-side * 7, 3.1, -3.77, 0.38, 4.1, 0.38, 0x44525d)
      frame.box(-side * 7, 4.51, 0, 0.24, 0.25, 8, 0x455769)
      frame.mount(root, mats.town)
      const slab = new Ink()
      slab.box(0, 0, 0, 6, 2.5, 9, 0x9a9f9f, 0x838997)
      slab.box(0, -1.43, 0, 6, 1.34, 6.12, 0x647284)
      slab.box(0, 1.72, 4.47, 6, 1.14, 0.36, 0xc8cfd2)
      const chunk = slab.mount(scene, mats.town)
      const end = map.add(side * 9.62, z, 8.3, 9.2, 4.6, 'ruin')
      const fragment = map.add(side * 7.8, z + side * 6.9, 6, 9.58, 4.2, 'ruin')
      pieces.push({ at: at + (side > 0 ? 0.18 : 0), side, root, chunk, end, fragment, z })
    }
  return (t) => {
    for (const { root, chunk, at, side, z, end, fragment } of pieces) {
      const u = clamp((t - at) / 1.54)
      const s = clamp((t - at) / 1.16)
      const wobble = sin((t - at - 1.54) * 20) * (1 - smooth(1.54, 2.61, t - at))
      root.rotation.z = side * (0.444 * u * u - (u >= 1 ? 0.046 * abs(wobble) : 0))
      root.rotation.y = side * u * 0.026
      chunk.position.set(
        side * (3 + s * 4.81),
        15 - 12.91 * s * s + (u >= 1 ? 0.24 * abs(wobble) : 0),
        z + side * 6.9 * s,
      )
      chunk.rotation.z = side * s * 0.13
      chunk.rotation.y = -s * 0.15
      end.active = u > 0.92
      fragment.active = s > 0.93
    }
  }
}
