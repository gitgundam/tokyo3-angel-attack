import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { vec } from './shape.js'

const normalName = (s) => s.toLowerCase().replace(/mixamorig\d*|armature|jbip|[_.: -]/g, '')
function match(bones, patterns) {
  const compact = patterns.map(normalName)
  return bones.find((b) => compact.includes(normalName(b.name)))
}
function sideBone(bones, side, names) {
  const keys = side === 1 ? ['left', 'l'] : ['right', 'r']
  return match(
    bones,
    names.flatMap((name) => keys.flatMap((k) => [k + name, name + k])),
  )
}
function disposeModel(object) {
  object.removeFromParent()
  const resources = new Set()
  object.traverse((o) => {
    if (o.geometry) resources.add(o.geometry)
    if (o.skeleton) resources.add(o.skeleton)
    if (o.material) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        resources.add(m)
        for (const item of Object.values(m)) if (item?.isTexture) resources.add(item)
      }
    }
  })
  for (const resource of resources) resource.dispose()
}

// Keep the authored rest-axis corrections on the right of the game's joint
// rotations. This accommodates both T and A poses without applying translations.
function retarget(model) {
  const bones = []
  model.traverse((obj) => {
    if (obj.isBone) bones.push(obj)
  })
  const spine = match(bones, ['spine', 'spine01', 'chest', 'upperChest', 'torso'])
  const skull = match(bones, ['head'])
  const legs = [],
    arms = []
  for (const side of [-1, 1]) {
    arms.push([
      sideBone(bones, side, ['upperarm', 'arm', 'uparm', 'shoulderarm']),
      sideBone(bones, side, ['lowerarm', 'forearm', 'elbow']),
      sideBone(bones, side, ['hand', 'wrist']),
    ])
    legs.push([
      sideBone(bones, side, ['upperleg', 'upleg', 'thigh']),
      sideBone(bones, side, ['lowerleg', 'leg', 'calf', 'shin']),
      sideBone(bones, side, ['foot', 'ankle']),
    ])
  }
  if (!skull || !spine || [...legs, ...arms].flat().some((b) => !b))
    throw Error('缺少可识别的人形骨骼，请使用标准人形或 Mixamo 骨骼。')
  const stand = new T.Group()
  stand.add(model)
  model.updateMatrixWorld(true)
  if (arms[1][0].getWorldPosition(vec()).x < arms[0][0].getWorldPosition(vec()).x) stand.rotation.y = Math.PI
  stand.updateMatrixWorld(true)
  const bounds = new T.Box3().setFromObject(stand, true)
  const height = bounds.max.y - bounds.min.y
  if (!Number.isFinite(height) || height < 0.001) throw Error('模型中没有可以显示的网格。')
  const scale = 92 / height,
    center = bounds.getCenter(vec()),
    bind = []
  stand.scale.setScalar(scale)
  stand.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale)
  const floor = stand.position.y
  stand.updateMatrixWorld(true)
  const parentRot = new T.Quaternion(),
    targetRot = new T.Quaternion()
  let hero = null
  function add(bone, link, end) {
    const offset = bone.getWorldQuaternion(new T.Quaternion())
    if (end) {
      const direction = end.getWorldPosition(vec()).sub(bone.getWorldPosition(vec()))
      if (direction.length() > 0.01)
        offset.premultiply(new T.Quaternion().setFromUnitVectors(direction.normalize(), vec(0, -1, 0)))
    }
    bind.push({ bone, link, offset })
  }
  const lamp = new T.HemisphereLight(0xe8f6ff, 0x645d8e, 1.89)
  const key = new T.DirectionalLight(0xfff1de, 2.3)
  key.position.set(6, 8, 4)
  for (const item of [key, lamp]) {
    item.layers.enable(2)
    stand.add(item)
  }
  return {
    mount(rig) {
      hero = rig
      add(spine, rig.torso)
      add(skull, rig.head)
      for (let i = 0; i < 2; i++) {
        const a = rig.arms[i],
          b = rig.legs[i],
          arm = arms[i],
          leg = legs[i]
        add(arm[0], a.shoulder, arm[1])
        add(arm[1], a.elbow, arm[2])
        add(arm[2], a.palm)
        add(leg[0], b.upper, leg[1])
        add(leg[1], b.lower, leg[2])
        add(leg[2], b.foot)
      }
      rig.root.add(stand)
      stand.traverse((o) => {
        o.layers.enable(2)
        if (o.isMesh) o.layers.enable(1)
      })
    },
    sync() {
      stand.position.y = floor + hero.pelvis.position.y - 55.72
      for (const { bone, link, offset } of bind) {
        bone.parent.getWorldQuaternion(parentRot).invert()
        link.getWorldQuaternion(targetRot)
        bone.quaternion.copy(parentRot).multiply(targetRot).multiply(offset)
      }
    },
    dispose() {
      disposeModel(stand)
    },
  }
}
export async function readSkin(file) {
  if (!file || !file.name.toLowerCase().endsWith('.glb')) throw Error('请选择单文件 .glb 模型。')
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => {
    if (url.startsWith('data:') || url.startsWith('blob:')) return url
    throw Error('请将贴图和骨骼一起打包进 GLB。')
  })
  const doc = await new GLTFLoader(manager).parseAsync(await file.arrayBuffer(), '')
  try {
    return retarget(doc.scene)
  } catch (e) {
    disposeModel(doc.scene)
    throw e
  }
}

export function bindSkins(arena) {
  const $ = (id) => document.getElementById(id)
  const input = $('model-file'),
    button = $('import-model'),
    hint = $('model-hint'),
    reset = $('reset-model')
  const help = hint.textContent
  button.onclick = () => input.click()
  function apply(model, name) {
    arena.mech.skin(model)
    reset.hidden = !model
    $('suit-name').textContent = name
    $('hangar').querySelector('strong').textContent = name
    $('hangar').querySelector('.hangar-title span').hidden = !!model
    $('deploy').childNodes[1].nodeValue = model ? '驾驶机体' : '驾驶初号机'
    $('deploy').setAttribute('aria-label', model ? '驾驶机体' : '驾驶初号机')
    $('inspect').setAttribute('aria-label', model ? '查看机体' : '查看初号机')
    hint.textContent = model ? '已载入 ' + name + '，按 C 查看。' : help
  }
  reset.onclick = () => apply(null, '初号机')
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    hint.textContent = '正在匹配人形骨骼…'
    try {
      const skin = await readSkin(file)
      apply(skin, file.name.slice(0, -4))
    } catch (e) {
      hint.textContent =
        e.message.includes('骨骼') || e.message.includes('网格')
          ? e.message
          : '无法读取该模型，请选择未压缩、带人形骨骼的 GLB。'
    } finally {
      input.value = ''
    }
  }
}
