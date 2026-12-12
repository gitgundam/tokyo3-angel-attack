import * as T from 'three'
import { Ink, group, rng, sin, cos, PI, tau, smooth } from './shape.js'
import { blastZ, passHeight } from './chronology.js'

// Reconstruct every billow from its age, also when moving the field clock backwards.
export function createValley(stage) {
  const rnd = rng(518)
  const { scene, uni, mats } = stage
  const y = passHeight(blastZ)
  const core = group(scene, 0, y, blastZ)
  const count = 124
  const particles = Array.from({ length: count }, (_, i) => ({
    theta: tau * i * 0.618033,
    radius: 8 + rnd() * 12,
    radial: rnd(),
    h: rnd(),
    rise: rnd(),
    angle: rnd() * 7,
    lag: rnd() * 0.39,
    kind: i < 48 ? 0 : i < 87 ? 1 : 2,
  }))
  const goo = new T.IcosahedronGeometry(1, 1)
  const attr = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  goo.setAttribute('cloud', attr)
  const col = new T.ShaderMaterial({
    uniforms: uni,
    vertexShader: `
    attribute vec3 cloud;
    varying vec3 data,normalW,pos;
    void main(){
      data=cloud;
      pos=position*(1.+.17*sin(position.x*8.+cloud.y*5.)*cos(position.y*8.+cloud.y));
      normalW=normalize(mat3(instanceMatrix)*normal);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(pos,1.);
    }`,
    fragmentShader: `
    uniform sampler2D noiseTex;
    varying vec3 data,normalW,pos;
    void main(){
      float a=data.x;
      vec2 uv=(pos.xy+pos.z*.3+data.y)*.018;
      float n=texture2D(noiseTex,uv).g*.3+texture2D(noiseTex,uv*4.).r*.15;
      float light=dot(normalize(normalW),normalize(vec3(-.48,.68,.37)))+n;
      vec3 ash=mix(vec3(.145,.108,.159),vec3(.399,.311,.333),smoothstep(.06,.14,light));
      ash=mix(ash,vec3(.655,.583,.50),smoothstep(.76,.95,light));
      vec3 fire=mix(vec3(1.,.994,.784),vec3(1.,.651,.087),smoothstep(.3,.51,a+n*.64));
      fire=mix(fire,vec3(.917,.20,.04),smoothstep(.5,.8,a+n));
      float weight=smoothstep(.59,.91,a+n*.85-light*.15);
      vec3 color=mix(fire,ash,weight);
      if(data.z>1.5)color=mix(color,vec3(.78,.689,.578),.45);
      gl_FragColor=vec4(color,1.);
    }`,
  })
  const plume = new T.InstancedMesh(goo, col, count)
  core.add(plume)
  plume.frustumCulled = false
  const dummy = new T.Object3D()
  const pulse = new T.Mesh(
    new T.SphereGeometry(1, 32, 20),
    new T.MeshBasicMaterial({
      color: 0xffefae,
      blending: T.AdditiveBlending,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    }),
  )
  core.add(pulse)
  pulse.position.y = 33
  const ridgeWave = new T.Mesh(
    new T.RingGeometry(0.942, 1, 90),
    new T.MeshBasicMaterial({
      color: 0xfff1c8,
      blending: T.AdditiveBlending,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  )
  core.add(ridgeWave)
  ridgeWave.rotation.x = -PI * 0.5
  const pillar = group(scene, -23, 0, 1053)
  const pink = 0xff2b76,
    hot = 0xffe4cc
  for (let i = 0; i < 3; i++) {
    const mat = new T.MeshBasicMaterial({
      color: i === 0 ? hot : pink,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: [1, 0.61, 0.16][i],
    })
    const shaft = new T.Mesh(new T.CylinderGeometry([2.1, 4.6, 10][i], [3.6, 8.3, 15][i], 321, 12), mat)
    shaft.position.y = 160
    const bar = new T.Mesh(new T.CylinderGeometry(1.75 + i * 2.31, 1.75 + i * 2.31, 163, 10), mat)
    bar.rotation.z = PI * 0.5
    bar.position.y = 223
    pillar.add(shaft, bar)
  }
  const crater = new Ink()
  for (let i = 0; i < 42; i++) {
    const a = (i * tau) / 42,
      x = cos(a) * 46,
      z = blastZ + sin(a) * 41
    const h = passHeight(z)
    crater.loft(
      [
        [h - 6, 8.8, 6, x, z],
        [h + 1 + rnd() * 5, 4 + rnd() * 3, 4, x, z],
        [h + 2 + rnd() * 5, 2, 1.8, x + 1, z],
      ],
      0x504748,
      5,
      'y',
      true,
    )
  }
  const rocks = crater.mount(scene, mats.town)
  return (t) => {
    const a = t - 51
    const flash = smooth(50.97, 51.15, t) - smooth(51.15, 52.24, t)
    rocks.visible = a > 0.55
    core.visible = a > 0 && a < 7.1
    if (core.visible) {
      pulse.scale.setScalar(1 + 79 * smooth(0, 0.79, a))
      pulse.material.opacity = flash
      ridgeWave.scale.setScalar(25 + 145 * a)
      ridgeWave.position.y = 5 + a * 33
      ridgeWave.material.opacity = 0.78 * (1 - smooth(0, 1.68, a))
      let k = 0
      for (const p of particles) {
        const age = a - p.lag
        if (age < 0) continue
        const expansion = 1 - Math.exp(-3.62 * age)
        const size = p.radius * expansion * (1 - smooth(3.16, 5.78, age))
        let radius = 0,
          height = 0
        if (p.kind === 0) {
          radius = (0.62 + p.radial * 0.5) * 62 * expansion
          height = 27 + sin(p.theta * 8) * 12 + 24 * p.h + 98 * smooth(0.15, 2.85, age) + age * 4.7
        } else if (p.kind === 1) {
          radius = expansion * p.radial * 31
          height = 12 + p.h * (56 + 98 * smooth(0.06, 3, age))
        } else {
          radius = expansion * (0.73 + p.radial * 0.42) * 84
          height = 8 + p.h * 22 + age * 0.92
        }
        dummy.position.set(radius * cos(p.theta) + age * age * 0.73, height * expansion, radius * sin(p.theta))
        dummy.rotation.set(p.angle + age * 0.58, p.theta, age * 0.27)
        dummy.scale.set(1.46 * size, p.kind === 1 ? 1.9 * size : size, 1.32 * size)
        dummy.updateMatrix()
        plume.setMatrixAt(k, dummy.matrix)
        attr.setXYZ(k++, age * 0.245 + p.rise * 0.21, p.angle, p.kind)
      }
      plume.count = k
      plume.instanceMatrix.needsUpdate = attr.needsUpdate = true
    }
    const beams = smooth(65.54, 65.78, t) - smooth(66.34, 66.94, t)
    pillar.visible = beams > 0
    pillar.scale.set(beams, Math.sqrt(beams), beams)
    uni.flash.value += flash * 0.29 + beams * 0.062
    if (flash > 0.03) {
      uni.explosion.value.copy(core.position)
      uni.energy.value = flash * 3
    }
    return flash * 1.61 + beams * 0.25
  }
}
