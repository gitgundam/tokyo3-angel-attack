import { launch as timing } from './launch.js'
import * as T from 'three'
import { Ink, group, vec, sin, cos, PI, clamp, mix, max, sqrt, smooth } from './shape.js'

// 以三视图的髋关节为原点，前胸朝 +Z。左右共享同一个局部坐标系。
const black = 0x101122,
  tendon = 0x20203a,
  charcoal = 0x30304f,
  metal = 0x494363
const violet = 0x884ea5,
  lavender = 0xa264bc,
  purple = 0x65377c,
  shadow = 0x38264f
const lime = 0xadfc14,
  moss = 0x83cc12,
  tooth = 0xf6e8c5,
  bone = 0xdacbab
const eye = 0xffed8b,
  orange = 0xffab13,
  pupil = 0x37214c
const sides = [-1, 1],
  down = vec(0, -1, 0)
const shell = (g, rows, c, n = 10) => g.loft(rows, c, n, 'y', true, PI / n)
function reflected(parent, s, x = 0, y = 0, z = 0) {
  const part = group(parent, x, y, z)
  part.scale.x = s
  return part
}
function triangle(g, a, b, c, color, flip = false) {
  const n = g.vertex(...a, color)
  g.vertex(...b, color)
  g.vertex(...c, color)
  if (flip) g.idx.push(n, n + 2, n + 1)
  else g.idx.push(n, n + 1, n + 2)
}
// A faceted panel with a raised ridge, a dark return edge and a solid back.
function facet(g, edge, tip, c, depth = 0.71, side = shadow) {
  const p = edge.map((v) => v.slice())
  let area = 0
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length]
    area += a[0] * b[1] - b[0] * a[1]
  }
  if (area < 0) p.reverse()
  const back = ([x, y, z]) => [x, y, z - depth]
  for (let j = 0; j < p.length; j++) {
    const a = p[j],
      b = p[(j + 1) % p.length]
    triangle(g, tip, a, b, Array.isArray(c) ? c[j % c.length] : c)
    triangle(g, back(tip), back(a), back(b), side, true)
    g.quad(back(a), back(b), b, a, side)
  }
}
function port(g, x, y, z, r) {
  for (const [w, d, c] of [
    [1, 0, black],
    [0.925, 0.06, bone],
    [0.826, 0.12, metal],
    [0.69, 0.17, black],
  ]) {
    g.pipe([x, y, z + d - 0.08], [x, y, z + d + 0.08], r * w, r * w, c, 16)
  }
}
const graphite=0x211d2c, ebony=0x16121e, alloy=0xbdb2a6, platinum=0xe3d8c6,
  steel=0x898083, bronze=0xca6b09, amber=0xffa816

// Map a panel drawn in the YZ elevation onto the side of the body.
function flankPanel(g,edge,peak,c,d=.64,side=shadow){
  const local=new Ink()
  facet(local,edge.map(([z,y,x])=>[-z,y,x]),[-peak[0],peak[1],peak[2]],c,d,side)
  const offset=g.p.length/3
  for(let i=0;i<local.p.length;i+=3){
    const col=(local.c[i]<<16)+(local.c[i+1]<<8)+local.c[i+2]
    g.vertex(local.p[i+2],local.p[i+1],-local.p[i],col)
  }
  for(const k of local.idx)g.idx.push(k+offset)
}
function socket(g,x,y,z,r,n=vec(0,0,1)){
  const axis=n.clone().normalize()
  const u=vec(0,1,0).cross(axis).normalize(),v=axis.clone().cross(u)
  const center=vec(x,y,z)
  const profile=[[1.14,-.23,black],[1.05,.02,graphite],[.94,.19,platinum],[.82,.14,alloy],[.72,-.06,metal],[.57,-.27,black],[0,-.27,0x080610]]
  const point=(i,k)=>{
    const [radius,h]=profile[i],a=2*PI*k/24
    return center.clone().addScaledVector(u,r*radius*cos(a)).addScaledVector(v,r*radius*sin(a)).addScaledVector(axis,r*h).toArray()
  }
  for(let i=1;i<profile.length;i++)for(let k=0;k<24;k++){
    g.quad(point(i-1,k),point(i-1,k+1),point(i,k+1),point(i,k),profile[i][2])
  }
}
function helmet(parent,mat){
  const g=new Ink()
  shell(g,[[-3.16,1.58,2.8,0,.52],[-1.73,2.37,4.14,0,-.15],[.18,3.05,5.27,0,-.6],
    [1.93,3.06,5.27,0,-.92],[3.6,2.44,4.5,0,-1.38],[4.69,1.42,3.36,0,-1.23],[5.38,.26,1.49,0,-.83]],graphite,12)
  shell(g,[[.93,3.19,4.86,0,-.38],[2.11,3.11,5.32,0,-.98],[3.77,2.51,4.67,0,-1.51],
    [4.96,1.18,3.17,0,-1.13],[5.58,.23,1.64,0,-.76]],violet,12)
  // Deep jaw, silver segmented teeth, tapered chin.
  shell(g,[[-6.91,.09,.19,0,4.64],[-5.33,.64,1.04,0,4.16],[-3.61,1.39,2.02,0,3.32],
    [-2.64,2.06,2.19,0,3.31],[-1.27,2.55,2.48,0,2.19]],steel,8)
  facet(g,[[-1.07,-2.96,5.47],[0,-3.5,5.56],[1.07,-2.96,5.47],[.58,-5.43,5.12],[0,-6.94,4.73],[-.58,-5.43,5.12]],[0,-4.12,5.98],alloy,.46,metal)
  const side=new Ink()
  // Narrow slanted, inset golden eyes under a swept purple brow.
  facet(side,[[0,-.85,5.45],[1.54,.31,5.02],[2.81,1.25,3.8],[2.24,-1.35,4.3],[.8,-1.6,5.1]],[1.44,-.66,5.1],black,.56)
  facet(side,[[.74,-.92,5.63],[2.15,.28,4.94],[1.76,-.71,5.34],[1.26,-.92,5.55]],[1.44,-.56,5.57],eye,.13,pupil)
  facet(side,[[0,-1.03,5.93],[2.91,1.2,4.66],[2.4,3.14,3.17],[.54,4.86,2.37],[0,4.96,2.14]],[1.55,1.79,5.36],violet,.98)
  facet(side,[[.01,-.87,5.86],[.02,3.61,4.05],[1.83,2.39,4.64],[2.64,.96,4.52]],[.69,1.03,5.63],lavender,.48)
  facet(side,[[0,-1.72,5.77],[.95,-1.24,5.42],[2.38,-.99,4.43],[2.8,-.22,3.9],[2.23,-2.19,4.21],[1.13,-2.76,5.23],[.03,-3.5,5.92]],[1.1,-1.98,5.74],purple,.47)
  facet(side,[[0,-1.53,5.88],[.62,-1.07,5.56],[.92,-1.51,5.52],[0,-2.41,6.23]],[.25,-1.71,6.03],violet,.21)
  facet(side,[[.32,-3.82,5.57],[1.26,-2.75,5.24],[1.81,-2.57,4.69],[1.46,-3.52,4.65],[.67,-4.22,5.32]],[1.07,-3.36,5.32],alloy,.31,metal)
  // Swept ears and rear helmet plates are also visible from the side.
  flankPanel(side,[[4.77,1.17,2.65],[-.5,3.3,2.96],[-4.82,5,1.95],[-7.82,5.31,.99],[-5.59,2.71,2.36],[-1.3,.78,3.06]],[.14,2.13,3.42],violet,1.65)
  flankPanel(side,[[2.55,.42,2.86],[-2.46,2.57,3.14],[-8.29,2.34,1.75],[-5.21,.3,2.76],[.61,-1.49,3.5]],[-1.64,1,4.06],purple,2.08)
  flankPanel(side,[[3.98,-1.14,2.51],[1.64,-2.47,2.94],[-4.35,-.26,3.51],[-5.56,.75,2.65]],[.43,-.67,3.75],shadow,1.32)
  facet(side,[[2.78,.72,1.98],[3.55,1.59,.8],[5.63,-.36,.92],[4.23,-2.53,1.34],[2.93,-1.34,1.98]],[4.09,-.49,2.75],violet,4.41)
  facet(side,[[3.07,-.14,2.45],[5.63,-.45,1.4],[5.35,-1.83,1.72],[4.59,-2.22,2.48],[3.42,-1.42,2.68]],[4.38,-.88,3],lime,1.9,moss)
  flankPanel(side,[[2.69,-.46,4.15],[1.54,-1.94,5.06],[-2.87,-.58,5.31],[-4.12,.57,4.56],[.53,.37,5.25]],[.43,-.62,5.61],lime,.86,moss)
  side.ball(3.71,-1.83,.05,.94,.64,1.24,black,8)
  for(const s of sides)side.mount(reflected(parent,s),mat)
  // At side elevation the horn points forward more than it rises.
  shell(g,[[.52,.05,.14,0,5.91],[1.8,.71,.91,0,5.21],[2.94,.75,1.14,0,5.05],[4.65,.54,.83,0,7.85],[9.31,.079,.13,0,15.47]],purple,7)
  shell(g,[[1.06,.06,.19,0,5.91],[2.62,.5,.44,0,5.94],[3.43,.52,.64,0,6.17]],lime,6)
  shell(g,[[4.19,.649,1.04,0,7.15],[4.89,.599,.97,0,8.29]],lime,7)
  for(let j=0;j<3;j++){
    const y=3.6-j*1.77,z=-4.73-j*.23
    g.plate([[-3.31,y-1.88],[0,y+.17],[3.31,y-1.88],[2.43,y-2.31],[0,y-1.14],[-2.43,y-2.31]],z,1.64,j===1?purple:violet,.14)
  }
  g.mount(parent,mat)
}
function chest(parent,mat){
  const center=new Ink()
  shell(center,[[-2,4.6,3.56],[5,4.18,3.14],[10.83,5.24,3.46],[15,6.27,4.94],[18.39,7.92,5.64],
    [22.55,9.42,5.31],[25.04,7.04,4.11],[26.27,3.23,3.2]],graphite,14)
  shell(center,[[21.86,.23,.38,0,4.1],[24.1,5.11,3.53,0,1.74],[26.2,3.42,2.91,0,1.04],
    [28.87,2.66,2.59,0,.86],[32.18,2.22,2.19,0,.21]],bronze)
  const half=new Ink(),rear=new Ink()
  facet(half,[[0,22.9,6.01],[3.87,25.68,4.31],[2.11,27.59,3.17],[.37,30.8,3.44]],[1.41,25.12,5.4],amber,.62,bronze)
  facet(half,[[0,22,6.04],[3.09,24.98,5.28],[6.79,24.64,4.93],[8.97,23.55,3.47],[7.61,19.61,5.35],[1.39,18.57,6.62]],[4.68,22.47,6.58],violet,1.3)
  facet(half,[[1.91,28.42,2.66],[3.44,27.46,1.84],[9.08,26.77,.32],[8.57,23.79,3.16],[5.16,24.19,3.67]],[4.18,26.15,3.26],purple,2)
  facet(half,[[5.14,26.79,2.62],[8.94,27.49,1.88],[9.75,23.98,3.93],[5.39,24.95,4.28]],[7.62,25.72,3.99],violet,1.92)
  socket(half,7.69,25.94,4.12,.75)
  // Each half of the breastplate carries three round recesses.
  facet(half,[[0,20.16,7.03],[2.43,22.65,6.76],[6.23,23.89,5.35],[8.07,22.88,4.76],[5.55,19.22,5.64],[5.02,17.24,5.96],[3.17,16.6,6.36],[0,18.09,7.12]],[3.91,20.38,7.81],alloy,1.91,metal)
  facet(half,[[0,20.26,7.21],[2.64,22.99,6.67],[6.24,23.94,5.53],[8.21,23.19,4.88],[6.58,22.65,5.84],[2.94,22.23,7.16]],[3.47,22.64,7.13],platinum,.42,alloy)
  socket(half,3.59,21.83,7.63,.98,vec(.13,.15,1))
  socket(half,5.85,21.44,7.08,.99,vec(.28,.1,1))
  socket(half,3.71,19.21,7.65,.98,vec(.12,-.1,1))
  facet(half,[[5.07,18.97,6.34],[8.23,22.49,4.68],[9.32,20.8,2.06],[8.6,17.92,3.01],[6.24,16.88,4.88],[4.77,17.51,6.12]],[6.81,19.08,6.41],violet,1.13)
  // Purple, black and green interlocking abdominal chevrons.
  facet(half,[[0,14.8,5.63],[4.98,17.36,4.31],[7.39,17.51,2.04],[5.69,13.29,3.17],[0,10.41,5.14]],[4.39,13.89,5.17],violet,1.15)
  facet(half,[[0,11.31,5.49],[5.42,15.13,3.39],[5.12,12.42,3.83],[0,8.74,4.88]],[2.43,11.51,5.13],purple,.98)
  facet(half,[[0,8.52,4.67],[4.81,12.08,3.24],[5.26,10.05,3.28],[4.86,8.57,3.21],[0,4.25,4.93]],[3.25,8.54,4.56],lime,1.03,moss)
  facet(half,[[0,4.71,5.02],[4.97,9.14,3.58],[3.76,6.58,3.95],[0,3.32,4.71]],[3.1,6.08,4.43],black,.87)
  shell(half,[[5.8,.37,.62,4.32],[7.51,1.05,3.16,4.29],[10.09,1.23,3.12,4.18],[11.42,.32,.71,4.14]],lime,8)
  shell(half,[[10.88,1.11,2.82,4.58],[13.72,2.01,3.86,4.96],[17.27,1.73,4.04,6.01],[22.41,2.16,4.14,7.35],[25.11,1.01,3.55,8.21]],purple)
  // Rear breastplate, neck trim, paired vents and three silver vertebrae.
  facet(rear,[[0,26.42,4.83],[3.71,25.92,3.73],[9.54,22.63,2.37],[6.56,18.47,4.04],[2.38,17.71,5.41],[0,19.94,6.34]],[4.76,22.29,6.16],violet,1.64)
  facet(rear,[[0,25.79,5.04],[.61,30.45,3.19],[2.61,26.57,3.53],[4.35,25.39,3.63]],[1.1,27.11,4.81],amber,.48)
  facet(rear,[[4.36,25.22,3.72],[8.86,27.02,2.72],[9.55,23.79,3.54],[8.16,23.82,4.19]],[7.73,25.84,4.16],violet,1.17)
  socket(rear,7.35,25.67,4.53,.74)
  socket(rear,4.88,21.66,6.26,1.04)
  socket(rear,3.96,18.85,6.04,.94)
  facet(rear,[[1.74,19.54,5.84],[5.52,17.08,4.61],[6.61,14.44,2.81],[4.38,11.36,3.63],[1.28,13.38,4.7]],[3.64,15.11,5.78],violet,1.56)
  facet(rear,[[.79,12.69,4.34],[4.51,13.7,3.39],[5.5,11.06,2.51],[4.34,8.02,2.83],[1.59,7.54,4.11]],[3.26,10.42,4.32],lime,.66,moss)
  for(const s of sides){
    half.mount(reflected(parent,s),mat)
    const back=reflected(parent,s);back.rotation.y=PI;rear.mount(back,mat)
  }
  const spine=new Ink()
  for(let i=0;i<3;i++){
    const y=17.38-4.18*i,z=5.97-.49*i
    spine.plate([[-2.32,y+1.05],[0,y+2.18],[2.32,y+1.05],[1.52,y-1.64],[0,y-3.16],[-1.52,y-1.64]],z,.83,graphite,.17)
    facet(spine,[[-1.86,y+.76,z+.27],[0,y+1.48,z+.59],[1.86,y+.76,z+.27],[1.19,y-1.22,z+.63],[0,y-2.38,z+.66],[-1.19,y-1.22,z+.63]],[0,y-.46,z+1],alloy,.55,metal)
  }
  const back=group(parent);back.rotation.y=PI;spine.mount(back,mat)
  center.mount(parent,mat)
}

function pelvisArmor(parent,mat){
  const g=new Ink()
  shell(g,[[-5.55,.39,.61,0,.54],[-3.98,2.36,2.67],[-2.13,4.74,3.73],[1.16,5.25,3.89],[6.22,4.59,3.54]],black,12)
  for(const s of sides){
    g.ball(s*4.94,.06,-.08,3.53,4.14,3.92,graphite,12)
    const p=new Ink()
    facet(p,[[0,2.93,4.42],[4.55,7.86,2.79],[5.94,4.33,1.64],[4.48,2.11,2.37],[2.01,.05,4.11],[0,-2.04,4.34]],[3.63,3.19,4.37],violet,1.22)
    facet(p,[[.03,-1.45,4.48],[3.89,2.06,2.92],[1.61,-3.97,3.65],[0,-5.82,2.31]],[.88,-2.16,4.63],purple,1.72)
    p.mount(reflected(parent,s),mat)
    const rear=reflected(parent,s);rear.rotation.y=PI
    const q=new Ink()
    facet(q,[[0,5.14,4.16],[4.87,6.84,2.81],[5.73,3.63,1.56],[3.66,1.48,3.61],[0,-1.14,5.34]],[2.23,3.67,4.39],violet,1.26)
    facet(q,[[0,-1.17,5.36],[3.46,1.19,4.01],[1.68,-3.6,4.03],[0,-5.38,2.44]],[1.16,-1.76,4.81],purple,1.07)
    q.mount(rear,mat)
  }
  g.mount(parent,mat)
}

function shoulderTower(pad,mat){
  const g=new Ink()
  // Narrow pylons have a tall, deep black spine and bevelled end caps.
  shell(g,[[-8.01,1.29,2.04,0,.4],[-3.88,2.32,4.33,0,.36],[.94,2.93,5.53,0,.24],
    [5.97,2.67,5.29,.05,-.74],[9.22,1.67,3.41,-.1,-1.56],[19.66,1.28,2.56,.01,-1.82],[20.04,1.21,2.32,.01,-1.71]],graphite,8)
  shell(g,[[12.38,.53,1.77,.69,-.09],[19.62,1.19,2.26,.18,-1.18],[20.11,1.08,2.12,-.06,-1.23],[20.29,.37,.49,-.15,-1.88]],lime,7)
  flankPanel(g,[[.96,19.84,1.23],[-2.62,20.19,1.08],[-.68,12.52,1.61],[1.13,12.12,1.41]],[.41,16.13,1.48],lime,.88,moss)
  g.ball(.11,.57,0,3.53,5.06,5.98,black,10)
  facet(g,[[-4.11,6.55,1.61],[-2.22,7.62,2.8],[.17,4.18,5.9],[.48,-1.37,5.68],[-2.83,-4.37,3.11],[-4.11,-1.72,1.85]],[-2.33,1.69,4.91],violet,2.38)
  facet(g,[[-2.41,7.42,3.01],[-.81,9.13,1.58],[1.52,6.42,4.74],[2.03,.54,5.26],[.63,-6.03,3.32],[-1.88,-4.71,4.21],[-1.86,.13,5.93]],[-.33,3.64,6.34],graphite,2.6)
  facet(g,[[.1,5.84,5.64],[1.38,5.48,5.61],[2.14,2.66,5.88],[.94,-4.66,5.02],[-.13,-4.58,5.28],[-1.03,1.48,6.37]],[-.41,2.41,6.5],lime,.82,moss)
  facet(g,[[1.27,3.73,6.44],[2.08,3.46,6.11],[2.33,-.73,5.59],[1.29,-4.22,5.51],[.77,-2.08,6.04]],[1.31,.55,6.46],black,.41)
  // Side bearing with orange hazard band around the purple shoulder.
  flankPanel(g,[[3.63,1.79,2.46],[1.55,4.93,2.46],[-1.36,6.74,1.94],[-5.28,7.44,1.33],[-6.91,3.64,2.24],[-5.21,.24,3.01],[-2.03,-3.66,2.91],[2.15,-2.45,3.16]],[-.67,1.2,3.79],violet,1.79)
  g.pipe([2.5,1.18,.04],[4.16,1.18,.04],3.77,3.16,shadow,12)
  flankPanel(g,[[3.01,2.21,4.09],[2.24,3.11,4.17],[1.49,.45,4.49],[-1.5,-1.04,4.35],[-1.75,-2.08,3.98],[3.44,.47,4.28]],[2.61,.54,4.68],amber,.62,bronze)
  socket(g,4.54,2.11,.41,1.43,vec(1,.24,.19))
  const back=group(pad);back.rotation.y=PI
  const b=new Ink()
  facet(b,[[-1.32,19.88,4.41],[-.21,20.34,4.53],[1.27,19.97,4.39],[.66,12.17,5.04],[-.85,12.31,4.88]],[.04,17.79,4.81],lime,.84,moss)
  facet(b,[[-2.69,3.39,3.81],[-1.41,8.02,4.15],[2.93,6.9,3.37],[3.92,.42,2.78],[1.31,-4.34,4.42],[-1.91,-3.75,4.27]],[.49,2.21,6.53],purple,2.07)
  facet(b,[[-1.21,5.84,5.57],[.12,5.82,5.91],[1.28,2.44,6.69],[.18,-4.29,5.91],[-1.19,-4.39,5.04],[-2.32,2.19,5.64]],[-.03,2.41,6.97],lime,.98,moss)
  facet(b,[[-2.2,3.09,5.91],[-1.21,3.22,6.63],[-.97,-1.53,6.42],[-1.6,-2.73,5.94]],[-1.67,.36,6.74],black,.28)
  b.mount(back,mat)
  g.mount(pad,mat)
}
function handSculpt(parent,s,mat){
  const g=new Ink(),local=reflected(parent,s)
  shell(g,[[-5.46,1.31,2.58,.12],[-3.8,1.66,3.27,.14],[-1.4,1.28,2.43],[.46,1.12,1.51]],purple,9)
  const back=new Ink()
  flankPanel(g,[[1.97,-.39,1.12],[-1.75,-.52,1.16],[-2.17,-3.26,1.67],[-1.36,-4.31,1.71],[1.91,-3.71,1.69],[2.16,-2.81,1.51]],[.41,-2.83,2.02],platinum,.66,metal)
  flankPanel(g,[[1.37,-.5,1.48],[.22,-1.85,1.94],[-.49,-1.85,1.94],[-1.32,-.5,1.51],[-.88,-2.63,2.01],[.64,-2.71,2.03]],[.08,-2.18,2.17],amber,.37,bronze)
  g.mount(local,mat)
  const fingers=[]
  for(let j=0;j<4;j++){
    const z=2.18-j*1.39
    const digit=group(local,.3,-4.54,z),L=2.62-.39*Math.abs(j-1)
    const a=new Ink()
    a.ball(0,.04,0,.77,.81,.71,shadow,8)
    shell(a,[[-L,.55,.51,.26],[-L*.6,.71,.63,.35],[-.14,.7,.68]],violet,6)
    a.mount(digit,mat)
    const middle=group(digit,.26,-L,0),b=new Ink()
    b.ball(0,0,0,.6,.55,.54,black,7)
    shell(b,[[-2.39,.47,.43,-.31],[-1.08,.58,.61,-.16],[-.12,.57,.56]],violet,6)
    b.mount(middle,mat)
    const tip=group(middle,-.3,-2.28,0),c=new Ink()
    c.ball(0,0,0,.49,.53,.49,shadow,6)
    c.pipe([0,-.09,0],[-.51,-1.37,0],.5,.38,violet,7)
    c.pipe([-.51,-1.36,0],[-1.36,-2.2,.13],.41,.17,purple,6)
    c.mount(tip,mat)
    fingers.push({digit,middle,tip,j})
  }
  const thumb=group(local,-.92,-2.56,2.32),k=new Ink()
  k.pipe([0,0,0],[-1.79,-1.73,.69],.94,.78,violet,6)
  k.pipe([-1.79,-1.73,.69],[-2.49,-3.11,.94],.73,.61,purple,7)
  k.pipe([-2.44,-3.08,.94],[-2.42,-5.04,1],.61,.32,violet,6)
  k.mount(thumb,mat)
  return amount=>{
    thumb.rotation.z=amount*.94
    for(const {digit,middle,tip,j} of fingers){
      digit.rotation.z=.16-j*.066-amount*1.23
      middle.rotation.z=-.33-1.05*amount
      tip.rotation.z=-.41-.81*amount
      digit.rotation.x=.059*(j-1.5)
    }
  }
}
function arm(parent,s,mat){
  const shoulder=group(parent,s*13.76,21.1,0),elbow=group(shoulder,0,-13.15,0),palm=group(elbow,0,-15.94,0)
  const pad=reflected(parent,s,13.53*s,21.64,0)
  shoulderTower(pad,mat)
  const upper=reflected(shoulder,s),fore=reflected(elbow,s)
  const a=new Ink()
  a.ball(0,0,0,2.91,3.43,3.41,graphite)
  shell(a,[[-13.76,1.64,1.91],[-11.12,2.18,2.42],[-8.23,2.68,2.91],[-4.13,2.95,3.11],[-.81,2.76,3.1]],graphite)
  shell(a,[[-9.41,2.49,2.93],[-5.54,3.31,3.36],[-2.42,2.43,2.88]],purple)
  for(const dir of [1,-1]){
    const stripe=new Ink()
    facet(stripe,[[-2.42,-5.01,1.6],[0,-8.24,3.13],[2.78,-5.13,1.31],[2.31,-8.94,1.61],[.03,-12.31,2.84],[-2.33,-8.74,1.74]],[.14,-9.55,3.35],lime,1.6,moss)
    const mount=group(upper);mount.rotation.y=dir===1?0:PI;stripe.mount(mount,mat)
  }
  flankPanel(a,[[2.76,-6.07,1.72],[.46,-6.91,3.28],[-2.67,-4.71,1.54],[-2.4,-8.64,1.68],[.45,-11.18,2.47],[2.42,-8.36,1.75]],[-.08,-8.25,3.24],lime,1.14,moss)
  a.mount(upper,mat)
  const b=new Ink()
  shell(b,[[-16.25,1.69,2],[-12.17,1.89,2.29],[-7.13,2.5,3.48,.08,-.41],[-4.2,2.88,4.04,-.07,-.78],[-1.48,2.43,3.15],[.52,1.92,1.76]],graphite,9)
  shell(b,[[-14.37,1.49,1.81],[-6.97,2.81,3.66,.18,-.42],[-4.56,3.07,4.16,-.07,-.87],[-.49,2.03,2.88]],purple,10)
  facet(b,[[1.16,1.19,1.09],[2.81,-3.39,1.14],[1.43,-8.31,2.78],[-1.81,-11.3,1.21],[-2.76,-5.53,.72],[-.67,-1.19,2.98]],[.33,-4.62,3.56],violet,1.34)
  shell(b,[[-14.46,.45,.62,1.42,.09],[-9.51,1.07,2.82,1.83,.17],[-6.04,1.37,3.55,1.91,-.43],[-3.5,.14,.33,2.43,-.16]],lime,8)
  facet(b,[[1.33,-3.4,3.23],[2.97,-5.92,2.41],[1.76,-13.88,1.68],[.58,-13.71,2.32],[.18,-6,3.71]],[1.35,-6.85,3.83],lime,.66,moss)
  shell(b,[[-16.78,1.92,2.3],[-15.81,1.96,2.31],[-14.51,1.64,2.13]],graphite)
  const rear=group(fore);rear.rotation.y=PI
  const plate=new Ink()
  facet(plate,[[-1.22,-2.66,3.6],[-2.99,-5.8,2.52],[-1.76,-14.42,1.67],[-.66,-13.92,2.33],[-.27,-6,4.51]],[-1.56,-6.84,4.49],lime,.51,moss)
  plate.mount(rear,mat)
  b.mount(fore,mat)
  const fingers=handSculpt(palm,s,mat)
  return {s,shoulder,elbow,palm,pad,fingers}
}
function leg(parent,s,mat){
  const upper=group(parent,s*4.94,0,-.21),lower=group(upper,0,-22.64,0),foot=group(lower,0,-27.78,0)
  const thigh=reflected(upper,s),calf=reflected(lower,s),boot=reflected(foot,s)
  const g=new Ink()
  shell(g,[[-22.93,1.96,2.51],[-18.41,2.48,2.61],[-11.11,3.03,3.21],[-4.56,4.14,4.43],[-.31,4.37,4.63],[2.81,3.01,3.21]],graphite)
  shell(g,[[-19.57,2.03,2.94],[-15.66,2.69,3.12],[-8.16,3.21,3.76,.17],[-3.31,4.24,4.43],[.74,3.98,4.72],[3.02,2.54,3.43]],violet,9)
  facet(g,[[-2.13,-.08,4.19],[.11,1.68,4.89],[3.46,-1.37,3.01],[3.19,-5.28,2.4],[1.96,-17.6,2.03],[.82,-19.99,3.02],[-2.42,-17.91,1.86]],[.61,-7.13,4.24],violet,1.22)
  facet(g,[[.1,3.57,3.21],[2.44,4.27,1.33],[3.97,-1.9,1.67],[1.19,-.21,4.76]],[2.41,1.08,4.08],platinum,2.56,alloy)
  flankPanel(g,[[3.29,2.77,2.21],[-.31,4.39,1.6],[-3.01,2.21,2.99],[-2.66,-.74,3.72],[1.54,.26,4.39]],[.5,1.91,4.18],alloy,1.18,metal)
  const back=group(thigh);back.rotation.y=PI
  const thighBack=new Ink()
  facet(thighBack,[[-4.12,-1.47,1.66],[-2.25,4.21,1.58],[.56,3.73,3.96],[1.19,-.12,4.6]],[-1.56,1.09,4.12],platinum,1.86,alloy)
  facet(thighBack,[[-3.63,-2.37,2.89],[-.61,.49,4.94],[2.94,-7.79,3.09],[1.88,-17.42,2.44],[-.96,-19.98,2.91]],[-.15,-8.21,4.11],violet,1)
  thighBack.mount(back,mat)
  g.ball(0,-22.21,.36,2.45,3.53,3.07,black,12)
  facet(g,[[-2.37,-20.18,2.36],[.14,-18.84,3.27],[2.41,-20.42,2.11],[1.34,-24.95,2.63],[.04,-28.31,2.72],[-1.54,-25.13,2.43]],[0,-22.82,4.23],graphite,1.01)
  facet(g,[[-1.78,-19.92,3.24],[1.72,-20.03,3.24],[-.36,-23.89,4.5]],[0,-21.81,4.36],lime,.67,moss)
  g.mount(thigh,mat)
  const b=new Ink()
  shell(b,[[-27.43,2.54,3.21],[-23,2.31,2.72,0,-.22],[-15.22,2.69,3.42,0,-.73],[-8.39,3.72,5.03,0,-1.35],[-5.37,3.26,4.26,0,-.91],[-.83,2.18,2.96]],purple,9)
  facet(b,[[-2.06,-2.48,2.06],[1.65,-1.32,1.84],[3.89,-7.88,.69],[2.31,-22.94,1.89],[.41,-25.9,2.76],[-1.92,-21.15,1.62]],[.35,-9.13,3.52],violet,1.3)
  facet(b,[[-1.29,-3.59,2.24],[-.42,-6.26,3.62],[1.41,-5.17,2.97],[-.23,-13.42,3.77]],[-.21,-7.56,4.02],lime,.45,moss)
  const rear=group(calf);rear.rotation.y=PI
  const q=new Ink()
  facet(q,[[-2.57,-.39,2.57],[1.97,.13,2.41],[1.11,-4.64,4.87],[.21,-6.73,5.36],[-1.03,-5.04,5.02]],[-.32,-2.04,4.04],graphite,1.54)
  facet(q,[[-1.98,-3.81,4.52],[.07,-6.46,5.67],[1.31,-4.86,5.28],[.22,-14.93,5.01]],[-.01,-8.41,6.64],lime,1.23,moss)
  q.mount(rear,mat)
  b.mount(calf,mat)
  const d=new Ink()
  shell(d,[[-6.12,3.36,7.52,0,3.18],[-5.42,3.67,7.61,0,3.34],[-5.16,3.73,7.42,0,3.36]],black)
  shell(d,[[-5.81,3.76,7.65,0,3.42],[-4.9,3.81,7.63,0,3.42]],amber)
  shell(d,[[-4.98,3.72,7.57,0,3.45],[-3.41,3.49,7.06,0,3.05],[-1.42,3.28,5.28,0,.76],[1.1,2.84,3.63]],purple)
  shell(d,[[-.53,2.78,3.17],[1.42,3.23,3.51],[4.07,2.63,3.11]],violet)
  shell(d,[[-2.25,2.92,3.77],[.04,3.33,3.84],[2.12,3.09,3.48],[3.91,2.71,3.18]],lime,9)
  facet(d,[[-2.91,3.46,2.05],[.47,2.32,3.85],[2.48,3.53,2.43],[2.57,-3.06,5.27],[.78,-1.42,4.89],[-2.41,-1.9,4.46]],[.24,.27,4.89],lime,.87,moss)
  socket(d,3.35,-1.42,.04,1.36,vec(1,0,.02))
  d.mount(boot,mat)
  return {s,upper,lower,foot}
}
function twoBone(parent, child, target, bias, l1, l2) {
  const len = clamp(target.length(), Math.abs(l1 - l2) + 0.2, l1 + l2 - 0.08)
  const axis = target.normalize()
  bias.addScaledVector(axis, -bias.dot(axis)).normalize()
  const d = (len * len + l1 * l1 - l2 * l2) / (2 * len)
  const joint = axis
    .clone()
    .multiplyScalar(d)
    .addScaledVector(bias, sqrt(max(0, l1 * l1 - d * d)))
  const end = axis.multiplyScalar(len).sub(joint)
  parent.quaternion.setFromUnitVectors(down, joint.normalize())
  const q = new T.Quaternion().setFromUnitVectors(down, end.normalize())
  child.quaternion.copy(parent.quaternion).invert().multiply(q)
  return q
}
export function createMech(scene, mat) {
  const root = group(scene),
    rig = group(root),
    pelvis = group(rig),
    torso = group(pelvis),
    head = group(torso, 0, 32.24, 1.42)
  pelvisArmor(pelvis, mat)
  chest(torso, mat)
  helmet(head, mat)
  const legs = sides.map((s) => leg(pelvis, s, mat)),
    arms = sides.map((s) => arm(torso, s, mat))
  const mounts = { root, rig, pelvis, torso, head, legs, arms }
  const defaultMeshes = []
  root.traverse((o) => {
    if (o.isMesh) defaultMeshes.push(o)
  })
  let external = null
  function skin(model) {
    external?.dispose()
    external = model
    for (const m of defaultMeshes) m.visible = !model
    external?.mount(mounts)
  }
  function update(game, inspect = false, core) {
    const p = game.hero,
      t = game.age,
      a = p.action,
      kind = a?.kind
    const hit = a?.spec.hit || 1,
      secs = a?.age || 0
    const impact = a ? smooth(hit * 0.44, hit, secs) - smooth(hit + 0.043, a.spec.duration, secs) : 0
    const wind = a ? sin(PI * clamp(secs / hit)) : 0
    const guard = p.guard ? 1 : 0
    const dash = kind === 'dodge' ? sin(PI * clamp(secs / 0.39)) : 0
    const launch = inspect ? 0 : (1 - smooth(timing.stop, timing.side, t)) * .23 + .38 * (smooth(6.54,6.75,t) - smooth(6.75,7.22,t))
    const lost =
      game.round === 'lost'
        ? smooth(0, 1.21, game.resultAge)
        : game.hero.hp <= 0
          ? smooth(0, 0.97, (game.boss.action?.age || 0) - (game.boss.action?.wind || 0))
          : 0
    const str = p.stride,
      pace = p.pace
    const sway = sin(str) * pace
    const dashX = kind === 'dodge' ? a.dir.x*cos(p.yaw)-a.dir.z*sin(p.yaw) : 0
    const dashZ = kind === 'dodge' ? a.dir.z*cos(p.yaw)+a.dir.x*sin(p.yaw) : 0
    const side = p.walkSide*pace
    const attackSide = kind === 'hook' || kind === 'heavy' ? 1 : -1
    const punch = ['heavy', 'hook', 'jab'].includes(kind) ? impact : 0
    const kick = kind === 'kick' ? impact : 0
    const pulse = kind === 'pulse' ? impact : 0
    const crouch = launch * 11.5 + dash * 7 + guard * 3.9 + lost * 21 + wind * (kind === 'heavy' ? 5.4 : 2)
    const lift = p.grabbed > 0 ? 12 * sin(PI * clamp(p.grabbed / 0.8)) : 0
    const engaged = inspect ? 0 : smooth(timing.release, timing.ready, t)
    root.position.copy(p.pos)
    root.position.y = game.height + lift
    root.rotation.y = p.yaw

    pelvis.position.set(1.1 * sway, 55.72 - crouch + cos(str * 2) * pace * 0.92 + 0.12 * sin(3 * t), 0)
    torso.rotation.set(
      0.014 +
        0.016 * sin(t * 2.54) +
        0.152 * engaged +
        0.21 * pace * p.walkFront +
        0.29 * dash * dashZ +
        0.43 * launch +
        0.61 * lost +
        0.075 * punch -
        0.31 * kick -
        0.36 * p.blink -
        0.09 * pulse,
      -0.19 * engaged + 0.124 * sway + attackSide * (0.53 * wind - 0.45 * punch) + 0.55 * kick,
      0.075 * sway - 0.031 * engaged - attackSide * punch * 0.12 - .16*side - .39*dash*dashX,
    )
    head.rotation.set(
      -torso.rotation.x * 0.57 + launch * 0.39 + lost * 0.63,
      -torso.rotation.y * 0.55,
      0.012 * cos(t * 1.71),
    )
    // 用本帧核心的世界坐标解算关节。只在核心位于正面且能触及时修正出拳。
    const aim = core && (punch || kick) && game.range < a.spec.reach+7 &&
      Math.abs(core.y-68)<21 && core.clone().sub(p.pos).dot(a.dir)>10
    const chestTarget = aim && torso.worldToLocal(core.clone())
    for (const { s, upper, lower, foot } of legs) {
      const f = s * mix(6.4 * engaged, 0, pace) + s * sin(str) * 12.1 * pace * p.walkFront + s*dash*dashZ*6
      const spread = mix(5.23, 7.66 + dash * (2.11+4*Math.abs(dashX)), max(pace, engaged))
      const lateral = sin(str)*side*5.9 - dash*dashX*3.5
      const bend = s === -1 ? kick : 0
      const toe = 6.21 - pelvis.position.y + 6.1 * max(0, s * cos(str)) * pace + (2.57 * lift) / 12
      const ankle = vec(s * (spread+lateral), toe, f)
      if (bend > 0) {
        const raised = aim ? pelvis.worldToLocal(core.clone()).sub(upper.position) : vec(3.5,13.67,48.41)
        if (aim) raised.sub(vec(0,4,16))
        ankle.lerp(raised,bend)
      }
      const q = twoBone(upper, lower, ankle, vec(.08 * s, 0, 1), 22.64, 27.78)
      foot.quaternion
        .copy(q)
        .invert()
        .multiply(
          new T.Quaternion().setFromEuler(
            new T.Euler(-0.86 * bend + 0.21 * max(0, -s * cos(str)) * pace, s * (0.04+.13*engaged), 0),
          ),
        )
    }
    for (const { s, shoulder, elbow, palm, pad, fingers } of arms) {
      const strike = s === attackSide ? punch : 0
      const forward = s === 1 ? 15 : 19.47
      const hand = vec(s * (2.47 + .09 * sin(2 * t)), -28.84, 1.73)
      hand.lerp(vec(-s * 3.19, -15.62 + s * 2.9, forward - sway * s * 10.31 * p.walkFront), max(engaged, pace))
      if (launch) hand.lerp(vec(2.23 * s, -28.81, 1.82), launch)
      if (dash) hand.lerp(vec(s * 6 - dashX * 12, -24, -19 * dashZ), dash)
      if (guard) hand.lerp(vec(-s * 14.38, 3, 20.2), guard)
      if (lost) hand.lerp(vec(2 * s, -34, 4), lost)
      if (kind === 'pulse') hand.lerp(vec(s * 15, 4, 22), pulse)
      if (kind === 'heavy' || kind === 'hook' || kind === 'jab') {
        if (s === attackSide) {
          hand.lerp(vec(3 * s, -12, -2), wind)
          const contact = chestTarget ? chestTarget.clone().sub(shoulder.position) : vec(-7*s,5.3,36)
          if (chestTarget) contact.setLength(max(11,contact.length()-8.3))
          hand.lerp(contact,strike)
        } else hand.lerp(vec(-9 * s, -1.8, 16), max(wind, punch))
      }
      if (kick) hand.lerp(vec(s * 7, 2, s * 24), kick)
      // 命中瞬间把握拳后的长度计入前臂，拳面落在核心表面。
      twoBone(shoulder, elbow, hand, vec(s * 0.62, -0.88, -0.65), 13.15, 15.94 + 4*strike)
      palm.rotation.set(0.13 * engaged - 0.22 * strike - 0.35 * guard, s * .14 - 0.27 * s * engaged, s * .021)
      pad.rotation.set(
        -0.2 * strike + 0.07 * sway * s,
        0.14 * s * (guard + strike),
        s * (0.013 + 0.22 * guard + 0.19 * strike + 0.21 * pulse),
      )
      fingers(clamp(0.075 * engaged + engaged * 0.53 + wind * 0.33 + strike * 0.43 + guard * 0.4 - pulse * 0.45))
    }
    external?.sync()
    root.updateMatrixWorld(true)
  }
  return { ...mounts, skin, update }
}
