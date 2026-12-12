import musicBase64 from './bgm.mp3'
import { salvos } from './action.js'
import { rng, sin, smooth, clamp, vec } from './shape.js'
import { motion, footfalls } from './angel.js'
import { impacts } from './damage.js'

// Each source is attenuated and filtered from the listener's live position.
export function soundtrack(map) {
  let stepDistance = 0,
    world,
    worldTone,
    worldPan,
    siren,
    sirenLevel,
    lastCheck = -1,
    covered = false
  const spatial = (listener, origin, combat = false) => {
    const offset = origin.clone().sub(listener.position),
      range = offset.length()
    const right = vec(1).applyQuaternion(listener.quaternion)
    const pan = clamp(offset.normalize().dot(right) * 0.93, -0.95, 0.95)
    // 战斗的镜头与机体相距上百米。保留左右声像，打击反馈与命中同帧。
    if (combat) return {range:0, pan, hidden:false, volume:.54}
    const hidden = map.screened(listener.position, origin)
    return { range, pan, hidden, volume: (hidden ? 0.46 : 1) / (1 + (range / 131) ** 1.58) }
  }
  let ctx,
    master,
    music,
    bed,
    voices,
    noise,
    wind,
    rumble,
    whine,
    volume = 0.65,
    position = 0,
    on = false
  const notes = [
    ...salvos.flatMap((s) => [
      [s.t, 'pass', s.from],
      [s.t + s.dt, 'burst', s.target],
    ]),
    ...impacts
      .filter((b) => b.at > 0 && b.kind !== 'wreck')
      .map((b) => [b.at, 'collapse', vec(b.x, b.h * 0.67, b.z)]),
    ...footfalls.map((t) => [t, 'step', vec(0, 1, motion(t).z)]),
    [-34.35, 'lift', vec(0, 10, -354)],
    [-32, 'crash', vec(0, 4, -333)],
    [65.16, 'charge'],
    [65.74, 'crash', vec(-23, 24, 1053)],
    [27.91, 'charge'],
    [29.41, 'laser'],
    [29.92, 'crash'],
    [35.05, 'crash', vec(-6.8, 4, 138)],
    [35.48, 'lift'],
    [39.03, 'crash'],
    [51.12, 'crash', vec(0, 23, 317)],
    [51.2, 'collapse', vec(0, 17, 317)],
  ]
  function connect() {
    if (ctx) return
    ctx = new AudioContext()
    master = ctx.createGain()
    const comp = ctx.createDynamicsCompressor()
    master.connect(comp)
    comp.connect(ctx.destination)
    master.gain.value = volume * 0.66
    // Stream the embedded track separately from the positional effects.
    music = new Audio('data:audio/mpeg;base64,' + musicBase64)
    music.loop = true
    const musicLevel = ctx.createGain()
    musicLevel.gain.value = 0.55
    ctx.createMediaElementSource(music).connect(musicLevel).connect(master)
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const data = noise.getChannelData(0),
      rand = rng(281)
    for (let i = 0; i < data.length; i++) data[i] = rand() * 2 - 1
    bed = ctx.createGain()
    bed.gain.value = 0
    bed.connect(master)
    world = ctx.createGain()
    worldTone = ctx.createBiquadFilter()
    worldTone.type = 'lowpass'
    worldPan = ctx.createStereoPanner()
    world.connect(worldTone)
    worldTone.connect(worldPan)
    worldPan.connect(bed)
    siren = ctx.createOscillator()
    siren.type = 'triangle'
    sirenLevel = ctx.createGain()
    sirenLevel.gain.value = 0
    siren.connect(sirenLevel)
    sirenLevel.connect(bed)
    siren.start()
    const layer = (f, g, q, dest = world) => {
      const src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = f
      filter.Q.value = q
      const level = ctx.createGain()
      level.gain.value = g
      src.connect(filter)
      filter.connect(level)
      level.connect(dest)
      src.start(0, rand() * 2)
      return filter
    }
    wind = layer(930, 0.14, 0.5, bed)
    rumble = layer(133, 0.75, 2.5)
    whine = layer(690, 0.015, 11)
    for (const f of [41.2, 61.73, 82.2, 123.47]) {
      const osc = ctx.createOscillator(),
        g = ctx.createGain()
      osc.frequency.value = f
      g.gain.value = 0.022
      osc.connect(g)
      g.connect(world)
      osc.start()
    }
    reset()
  }
  function reset() {
    if (!ctx) return
    if (voices) {
      const old = voices
      old.gain.setTargetAtTime(0.00001, ctx.currentTime, 0.016)
      setTimeout(() => old.disconnect(), 140)
    }
    voices = ctx.createGain()
    voices.connect(master)
  }
  function event(kind, listener, where, combat = false) {
    const local = kind === 'walk'
    const state = local ? { range: 0, pan: 0, volume: 0.9 } : spatial(listener, where, combat)
    const amp = ctx.createGain()
    amp.gain.value = state.volume
    const coloration = ctx.createBiquadFilter()
    coloration.type = 'lowpass'
    coloration.frequency.value = state.hidden ? 410 : 11500 / (1 + state.range * 0.0038)
    const pan = ctx.createStereoPanner()
    pan.pan.value = state.pan
    amp.connect(coloration)
    coloration.connect(pan)
    pan.connect(voices)
    const now = ctx.currentTime + Math.min(0.55, state.range / 343)
    function tone(type, from, to, attack, length, loud, delay = 0) {
      const start = now + delay
      const env = ctx.createGain()
      env.gain.setValueAtTime(0.0001, start)
      env.gain.exponentialRampToValueAtTime(loud, start + attack)
      env.gain.exponentialRampToValueAtTime(0.0001, start + length)
      env.connect(amp)
      let src, freq
      if (type === 'noise') {
        src = ctx.createBufferSource()
        src.buffer = noise
        src.loop = true
        const filter = ctx.createBiquadFilter()
        filter.type = 'lowpass'
        filter.Q.value = 2.9
        src.connect(filter)
        filter.connect(env)
        freq = filter.frequency
      } else {
        src = ctx.createOscillator()
        src.type = type
        src.connect(env)
        freq = src.frequency
      }
      freq.setValueAtTime(from, start)
      freq.exponentialRampToValueAtTime(to, start + length)
      src.start(start)
      src.stop(start + length + 0.03)
    }
    if (['burst', 'crash', 'step'].includes(kind)) {
      const strong = kind === 'crash',
        foot = kind === 'step'
      const dur = strong ? 2.75 : foot ? 1.85 : 1.25
      tone('sine', foot ? 73 : 133, 27, 0.028, dur * 0.53, strong ? 0.65 : 0.36)
      tone('noise', foot ? 190 : strong ? 1330 : 1710, 51, 0.014, dur, strong ? 1.29 : foot ? 1.05 : 0.72)
      tone('noise', 220, 42, 0.13, dur * 1.16, 1.66, 0.068)
    }
    if (kind === 'collapse') {
      tone('noise', 730, 128, 0.25, 3.6, 1.94)
      tone('sine', 92, 34, 0.06, 2.72, 0.53)
      for (let j = 0; j < 5; j++) tone('noise', 3300, 338, 0.04, 0.82, 0.21, j * 0.28)
    }
    if (kind === 'walk') {
      tone('noise', 1550, 143, 0.012, 0.218, 0.178)
      tone('sine', 145, 63, 0.01, 0.17, 0.09)
    }
    if (kind === 'servo') {
      tone('noise',750,125,.006,.17,.28)
      tone('sine',96,37,.009,.29,.28)
    }
    if (kind === 'boost') {
      tone('noise',1900,100,.02,.46,.68)
      tone('triangle',360,54,.012,.24,.16)
      tone('sine',104,36,.015,.32,.43)
    }
    if (kind === 'pass') tone('noise', 3200, 240, 0.08, 0.83, 0.34)
    if (kind === 'charge') tone('sine', 112, 820, 1.42, 1.92, 0.13)
    if (kind === 'laser') {
      tone('triangle', 1290, 77, 0.045, 1.81, 0.16)
      tone('noise', 3520, 290, 0.025, 1.89, 0.55)
    }
    if (kind === 'parry' || kind === 'shield' || kind === 'shatter') {
      tone('triangle', kind === 'shatter' ? 890 : 520, 88, 0.011, 0.58, 0.38)
      tone('noise', 4300, 260, 0.019, 1.13, 0.51)
    }
    if (kind === 'clear')
      for (const [i, f] of [147, 220, 293.66, 440].entries()) tone('sine', f, f, 0.16, 1.8, 0.18, i * 0.17)
    if (kind === 'lift') tone('noise', 420, 840, 0.73, 3.25, 0.79)
  }
  return {
    effect(kind, camera, pos) {
      if (ctx && on) event(kind, camera, pos, true)
    },
    setVolume(v) {
      volume = v
      if (ctx) master.gain.setTargetAtTime(v * 0.66, ctx.currentTime, 0.03)
    },
    start(t) {
      position = t
      lastCheck = t - 1
      if (!window.AudioContext) return
      connect()
      ctx.resume().catch(() => {})
      if (music.paused) music.play().catch((error) => {
        if (error.name !== 'AbortError') console.warn('背景音乐播放失败', error)
      })
      on = true
      bed.gain.setTargetAtTime(0.85, ctx.currentTime, 0.21)
    },
    stop() {
      on = false
      if (ctx) {
        music.pause()
        bed.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
        reset()
        setTimeout(() => {
          if (!on && ctx.state === 'running') ctx.suspend()
        }, 180)
      }
    },
    frame(t, camera, actor) {
      if (!ctx || !on) return
      const air = 1 - smooth(-30, -20, t) + smooth(35, 36, t) - smooth(38, 39, t)
      wind.frequency.setTargetAtTime(612 + air * 420 + sin(t * 1.7) * 168, ctx.currentTime, 0.1)
      rumble.frequency.setTargetAtTime(93 + 21 * sin(t * 0.61) + air * 50, ctx.currentTime, 0.1)
      whine.frequency.setTargetAtTime(522 + 226 * sin(t * 0.81), ctx.currentTime, 0.1)
      const { z, lift } = motion(t),
        source = vec(0, 56 + lift, z)
      if (t - lastCheck > 0.093) {
        const field = spatial(camera, source)
        world.gain.setTargetAtTime(0.081 + field.volume, ctx.currentTime, 0.079)
        worldTone.frequency.setTargetAtTime(field.hidden ? 335 : 7510, ctx.currentTime, 0.088)
        worldPan.pan.setTargetAtTime(field.pan, ctx.currentTime, 0.057)
        siren.frequency.setTargetAtTime(398 + 105 * sin(t * 1.32), ctx.currentTime, 0.12)
        sirenLevel.gain.setTargetAtTime(
          0.027 * (smooth(-24, -18, t) - smooth(1, 16, t) + smooth(67, 72, t) - smooth(75, 84, t)),
          ctx.currentTime,
          0.1,
        )
        lastCheck = t
      }
      if (actor.speed > 0.5 && actor.grounded && actor.walking > stepDistance + 0.27) {
        event('walk', camera)
        stepDistance = actor.walking + (actor.speed > 6 ? 1.43 : 0.91)
      }
      if (actor.walking < stepDistance - 3 || actor.speed < 0.5) stepDistance = actor.walking
      for (const [at, n, where] of notes) if (position < at && at <= t) event(n, camera, where || source)
      position = t
    },
  }
}
