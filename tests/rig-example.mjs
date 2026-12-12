import { BoxGeometry } from 'three'

// Generated stick figure with named joints for the GLB import test.
export function example() {
  const nodes = [{ name: 'Hips', children: [], translation: [0, 1, 0] }],
    positions = [[0, 1, 0]]
  const add = (name, parent, x, y, z = 0) => {
    const i = nodes.length
    nodes.push({ name, translation: [x, y, z], children: [] })
    nodes[parent].children.push(i)
    const p = positions[parent]
    positions.push([p[0] + x, p[1] + y, p[2] + z])
    return i
  }
  const spine = add('Spine', 0, 0, 0.4)
  add('Head', spine, 0, 0.45)
  for (const s of [1, -1]) {
    const p = s === 1 ? 'Left' : 'Right'
    const arm = add(p + 'Arm', spine, 0.25 * s, 0.24)
    const fore = add(p + 'ForeArm', arm, 0.34 * s, -0.04)
    add(p + 'Hand', fore, 0.31 * s, -0.025)
    const leg = add(p + 'UpLeg', 0, 0.13 * s, 0)
    const shin = add(p + 'Leg', leg, 0, -0.44, 0.025)
    add(p + 'Foot', shin, 0, -0.44, -0.025)
  }
  const joints = nodes.map((_, i) => i)
  const indexes = [],
    vertices = [],
    weights = [],
    inverse = []
  for (let i = 0; i < joints.length; i++) {
    const [x, y, z] = positions[i],
      h = i === 1 ? 0.54 : i === 2 ? 0.29 : 0.16
    const mesh = new BoxGeometry(h * 0.89, h, h * 0.74).toNonIndexed()
    for (let j = 0; j < mesh.attributes.position.count; j++) {
      vertices.push(
        x + mesh.attributes.position.getX(j),
        y + mesh.attributes.position.getY(j),
        z + mesh.attributes.position.getZ(j),
      )
      indexes.push(i, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
    inverse.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1)
  }
  const binary = [
    new Float32Array(vertices),
    new Uint16Array(indexes),
    new Float32Array(weights),
    new Float32Array(inverse),
  ]
  const data = Buffer.concat(binary.map((a) => Buffer.from(a.buffer)))
  const count = vertices.length / 3
  let offset = 0
  const bufferViews = binary.map((arr) => {
    const v = { buffer: 0, byteOffset: offset, byteLength: arr.byteLength }
    offset += arr.byteLength
    return v
  })
  nodes.push({ mesh: 0, skin: 0 })
  const doc = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0, nodes.length - 1] }],
    nodes,
    skins: [{ joints, inverseBindMatrices: 3, skeleton: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 } }] }],
    buffers: [{ byteLength: data.byteLength }],
    bufferViews,
    accessors: [
      { bufferView: 0, componentType: 5126, type: 'VEC3', count, max: [1.1, 2, 0.3], min: [-1.1, 0, -0.3] },
      { bufferView: 1, componentType: 5123, type: 'VEC4', count },
      { bufferView: 2, componentType: 5126, type: 'VEC4', count },
      { bufferView: 3, componentType: 5126, type: 'MAT4', count: joints.length },
    ],
  }
  const json = JSON.stringify(doc)
  const header = Buffer.from(json.padEnd(Math.ceil(json.length / 4) * 4, ' '))
  const ints = (...arr) => Buffer.from(new Uint32Array(arr).buffer)
  return Buffer.concat([
    ints(0x46546c67, 2, 28 + header.length + data.length, header.length, 0x4e4f534a),
    header,
    ints(data.length, 0x004e4942),
    data,
  ])
}
