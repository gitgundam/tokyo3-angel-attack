import * as T from 'three'
import { vec, rng, min, max } from './shape.js'

function noiseMap() {
  const next = rng(178),
    a = new Uint8Array(256 * 256 * 4)
  for (let i = 0; i < a.length; i++) a[i] = next() * 256
  const t = new T.DataTexture(a, 256, 256)
  t.minFilter = t.magFilter = T.LinearFilter
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.needsUpdate = true
  return t
}
const noiseGLSL = `
uniform sampler2D noiseTex;
float noise(vec2 p) {
  vec2 f=fract(p); f=f*f*(3.-2.*f);
  return texture2D(noiseTex,(floor(p)+f+0.5)/256.).r;
}
mat2 rot=mat2(.8,-.6,.6,.8);
float fbm(vec2 p) {
  float f=noise(p)*.5;
  p=rot*p*2.1; f+=noise(p)*.25;
  p=rot*p*2.1; f+=noise(p)*.13;
  p=rot*p*2.1; f+=noise(p)*.07;
  p=rot*p*2.1; f+=noise(p)*.035;
  return f;
}
`

const skyVert = `
varying vec3 direction;
void main(){
  direction = position;
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
}
`
const clouds = `
varying vec3 direction;
${noiseGLSL}
float field(vec2 p){
  float f=noise(p)*.54;
  p=rot*p*2.28; f+=noise(p)*.25;
  p=rot*p*2.27; f+=noise(p)*.115;
  p=rot*p*2.22; f+=noise(p)*.058;
  p=rot*p*2.17; f+=noise(p)*.029;
  p=rot*p*2.1; f+=noise(p)*.015;
  p=rot*p*2.15; f+=noise(p)*.008;
  return f;
}
void main(){
  vec3 rd=normalize(direction);
  float h=max(0.,rd.y);
  vec3 sky=mix(vec3(.84,.948,.94),vec3(.224,.698,.925),smoothstep(-.03,.29,h));
  sky=mix(sky,vec3(.069,.29,.64),pow(smoothstep(.08,.8,h),.68));
  sky=mix(sky,vec3(.04,.18,.49),smoothstep(.54,1.,h));
  vec2 p=rd.xz/(h+.115);
  vec2 streak=p*vec2(.48,4.)+vec2(13.,19.);
  sky+=vec3(.26,.22,.13)*smoothstep(.48,.81,fbm(streak))*(.25+.75*h);
  vec2 q=p*1.55+vec2(17.1,25.2);
  float d=field(q);
  float e=d+(.19-.46*h)*.21;
  float wisps=smoothstep(.56,.75,field(q*1.5+6.));
  sky=mix(sky,vec3(.95,.99,1.),wisps*.52);
  float slope=field(q+normalize(p+vec2(-.85,.55))*.115)-d;
  float light=slope*.9+fbm(q*2.6)*.17+.046-(d-.45)*.61;
  vec3 cloud=mix(vec3(.49,.685,.836),vec3(.74,.844,.928),smoothstep(-.095,.028,light));
  cloud=mix(cloud,vec3(.927,.965,1.),smoothstep(.018,.073,light));
  cloud=mix(cloud,vec3(1.,1.,.98),smoothstep(.065,.13,light));
  cloud=mix(cloud,vec3(1.),.17+.47*(1.-smoothstep(.53,.63,e)));
  sky=mix(sky,cloud,smoothstep(.516,.564,e));
  sky=mix(vec3(.86,.947,.976),sky,smoothstep(.008,.145,h)*.77+.23);
  float sun=max(0.,dot(rd,normalize(vec3(-.6,.52,-.8))));
  sky+=vec3(1.,.84,.55)*(.21*pow(sun,10.)+.38*pow(sun,200.)+.82*pow(sun,2300.));
  sky=mix(vec3(.82,.915,.962),sky,smoothstep(-.013,.052,rd.y));
  gl_FragColor=vec4(sky,1.);
}
`

function skyBox(renderer, scene, uniforms, size) {
  // Precompute the painted sky in every direction so an orbit costs a single lookup.
  const cube = new T.WebGLCubeRenderTarget(size, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter })
  const geo = new T.BoxGeometry(2, 2, 2)
  const source = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: skyVert,
      fragmentShader: clouds,
      side: T.BackSide,
      depthWrite: false,
    }),
  )
  source.frustumCulled = false
  const skyScene = new T.Scene()
  skyScene.add(source)
  const cam = new T.CubeCamera(0.1, 10, cube)
  cam.update(renderer, skyScene)
  source.material.dispose()
  const sky = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: { sky: { value: cube.texture }, time: uniforms.time },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: skyVert,
      fragmentShader: `
    varying vec3 direction; uniform samplerCube sky; uniform float time;
    void main(){
      vec3 dir=normalize(direction);
      dir.x+=dir.y*sin(time*.019)*.083;
      vec3 day=textureCube(sky,dir).rgb;
      float sunset=smoothstep(56.8,61.7,time);
      float night=smoothstep(61.3,65.,time);
      float height=max(0.,dir.y);
      float cloud=smoothstep(.48,1.,day.r);
      vec3 dusk=mix(vec3(1.,.631,.32),vec3(.182,.158,.436),smoothstep(.015,.515,height));
      dusk+=cloud*vec3(.435,.109,.095);
      float light=max(0.,dot(dir,normalize(vec3(-.25,.185,.95))));
      dusk+=vec3(1.,.533,.183)*(.46*pow(light,18.)+.38*pow(light,124.));
      vec3 midnight=mix(vec3(.228,.332,.554),vec3(.019,.029,.118),smoothstep(.0,.53,height));
      midnight+=vec3(.06,.09,.138)*cloud*(.44+height);
      vec2 st=dir.xz/(dir.y+.97)*292.;
      float star=fract(52.982*fract(dot(floor(st),vec2(.06711056,.00583715))));
      midnight+=vec3(.78,.92,1.)*step(.991,star)*(1.-smoothstep(.05,.286,length(fract(st)-.5)))*smoothstep(.09,.3,height)*(1.-cloud);
      float moon=max(0.,dot(normalize(dir),normalize(vec3(.453,.407,-.81))));
      midnight+=vec3(.68,.84,1.)*(.21*pow(moon,58.)+.39*pow(moon,540.)+.97*smoothstep(.9992,.99931,moon));
      gl_FragColor=vec4(mix(mix(day,dusk,sunset),midnight,night),1.);
    }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = 100
  sky.layers.enable(2)
  scene.add(sky)
}

const vertex = `
attribute vec3 color;
varying vec3 N, P, ink;
varying vec2 vUv;
void main(){
  ink=color;
  vUv=uv;
  P=(modelMatrix*vec4(position,1.)).xyz;
  N=normalize(vec3(vec4(normalMatrix*normal,0.)*viewMatrix));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`

const fragment = `
varying vec3 N, P, ink;
varying vec2 vUv;
uniform float time;
uniform vec3 anchor;
uniform vec3 wake;
uniform vec3 explosion;
uniform float combat;
uniform float playerHurt;
uniform float bossHurt;
uniform float overload;
uniform float energy;
uniform sampler2D atlas;
uniform sampler2D sunDepth;
uniform float shadowSize;
uniform mat4 sunlight;
float castShadow(vec3 pos,float nd){
  vec4 p=sunlight*vec4(pos,1.);
  vec3 c=p.xyz*.5+.5;
  vec2 edge=abs(c.xy-.5);
  float fade=1.-smoothstep(.4,.49,max(edge.x,edge.y));
  if(fade<=0.||c.z>1.||c.z<0.)return 0.;
  float z=c.z-(.00029+.00049*clamp(1.-nd,0.,1.));
  vec2 offset=vec2(.54,.54)/shadowSize;
  float r=step(texture2D(sunDepth,c.xy+offset).r,z);
  r+=step(texture2D(sunDepth,c.xy-offset).r,z);
  r+=step(texture2D(sunDepth,c.xy+vec2(-offset.x,offset.y)).r,z);
  r+=step(texture2D(sunDepth,c.xy+vec2(offset.x,-offset.y)).r,z);
  return fade*r*.25;
}
${noiseGLSL}
void main(){
  vec3 eye=cameraPosition-P;
  #if defined(TOWN) || defined(HILL) || defined(WATER)
    if(combat>0. && P.y<.56 && abs(P.x+8.)<28. && abs(P.z-1499.)<27.) discard;
  #endif
  #if defined(TOWN) || defined(TREE)
    if(combat>0.&&P.y>0.56){
      vec2 offset=abs(P.xz-vec2(0.,1430.));
      if(offset.x<128.&&offset.y<135.) discard;
      if(length(eye)<98.) discard;
      vec2 focus=vec2(0.,1430.);
      vec2 sight=normalize(cameraPosition.xz-focus);
      if(dot(P.xz-focus,sight)>121.&&length(P.xz-cameraPosition.xz)<176.)discard;
    }
  #endif
  float farZ=length(eye);
  vec3 v=normalize(eye);
  vec3 n=normalize(N);
  vec3 sun=normalize(vec3(-.63,.85,.44));
  float nl=dot(n,sun);
  float nv=max(.0,dot(n,v));
  float rim=pow(1.-nv,3.);
  float spec=dot(n,normalize(v+sun));
  float sky=.5+.5*n.y;
  vec3 color=ink;
  float sunset=smoothstep(56.8,61.7,time);
  float night=smoothstep(61.3,65.,time);
  float twilight=sunset*(1.-night);
  float fog=1.-exp(-.00132*max(0.,farZ-65.));
  vec3 mist=mix(vec3(.52,.753,.864),vec3(.812,.909,.93),smoothstep(420.,2600.,farZ));
  #if defined(TOWN)
    vec3 facadeColor=vec3(1.);
    if(vUv.x>0.)facadeColor=texture2D(atlas,vUv).rgb;
    color*=facadeColor;
    if(P.y<.23&&n.y>.89){
      float detail=noise(P.xz*43.)*.12+noise(P.xz*4.2)*.06+noise(P.xz*.21)*.17;
      color*=.795+detail;
    }
    float t=smoothstep(.02,.045,nl);
    float k=.52+sky*.15+max(.0,nl)*.31+t*.13;
    color*=k*mix(vec3(.72,.83,1.),vec3(1.06,1.,.92),t);
    color*=mix(vec3(.54,.67,.82),vec3(1.),smoothstep(-9.,14.,P.y));
    color+=vec3(.105,.19,.295)*(1.-t)*.36;
    color+=vec3(.078,.083,.089)*smoothstep(.77,1.,spec);
    if(vUv.x>0.&&vUv.y<.86) color+=vec3(.12,.18,.25)*(1.-smoothstep(.2,1.,nv))*.43;
  #elif defined(TREE)
    vec2 seed=P.xy+P.z*vec2(.544,.79);
    float leaf=fbm(seed*1.88)*.61+noise(seed*7.3)*.56+noise(seed*14.7)*.2;
    float l=nl+leaf*.67-.49;
    vec3 deep=mix(vec3(.047,.135,.168),vec3(.106,.275,.245),smoothstep(-.12,.01,l));
    color=mix(deep,ink*.86,smoothstep(.25,.37,l));
    color=mix(color,ink*vec3(1.32,1.13,.9),smoothstep(.59,.71,l));
    color+=vec3(.23,.22,.057)*smoothstep(1.14,1.32,l);
    color*=.65+smoothstep(-2.,11.,P.y)*.44;
    color*=.8+.34*leaf;
  #elif defined(HILL)
    vec2 q=(P.xz+P.y*vec2(.08,1.4));
    float l=fbm(q*.067);
    float s=noise(q*.7);
    float t=smoothstep(.06,.66,nl+1.25*l-.68);
    color=mix(ink*vec3(.5,.69,.9),ink*vec3(1.02,1.19,1.11),t);
    color*=.65+.45*l+.25*s+.17*noise(q*.25);
    color+=vec3(.075,.18,.24)*(1.-t);
    fog=1.-exp(-.00115*max(0.,farZ-45.));
    mist=mix(vec3(.28,.595,.75),vec3(.735,.846,.913),smoothstep(550.,2950.,farZ));
  #elif defined(WATER)
    vec2 xy=P.xz;
    float rip=noise(xy*vec2(.062,.61)+vec2(time*.25,time*.8));
    float glint=noise(xy*vec2(.035,.37)-time*.222);
    float und=fbm(xy*.056+time*.075);
    float crest=noise(xy*vec2(.052,.94)+vec2(.52,-.69)*time-rip*.29);
    float wavePattern=glint*rip*.75+und*.4;
    vec2 sep=xy-vec2(0.,wake.y+27.*(1.-smoothstep(-35.,-27.,time)));
    float radial=length(sep*vec2(1.,.75));
    float shallow=smoothstep(-613.,-216.,xy.y);
    color=mix(vec3(.057,.329,.591),vec3(.069,.636,.767),shallow);
    color+=vec3(.01,.083,.089)*(wavePattern*2.-.6);
    color=mix(color,vec3(.38,.839,.911),.25*smoothstep(.43,.81,wavePattern));
    float sunPath=pow(max(0.,dot(normalize(v.xz),normalize(vec2(.69,.92)))),26.);
    float spark=smoothstep(.67-.18*sunPath,.74-.14*sunPath,crest*glint);
    color+=vec3(.85,.765,.58)*spark+vec3(.35,.37,.225)*sunPath*smoothstep(.41,.65,wavePattern);
    float pulse=length(xy-vec2(0.,-429.))+(und-.5)*12.-(time+34.7)*16.;
    float circle=(1.-smoothstep(2.,10.,abs(pulse)))*smoothstep(-34.7,-33.3,time)*(1.-smoothstep(-29.,-22.,time));
    float surf=(1.-smoothstep(.4,8.6,abs(radial-19.+(und-.5)*21.)))*(1.-smoothstep(-22.,-19.,time));
    float waterline=smoothstep(-235.,-215.,P.z+6.*glint);
    float froth=max(max(circle,surf),waterline)*smoothstep(.21,.55,wavePattern);
    color=mix(color,vec3(.86,.992,1.),froth);
    float alpha=mix(.957,.31,1.-smoothstep(29.,58.,radial));
    alpha=max(alpha,min(1.,spark+froth));
    vec3 reflection=mix(color,vec3(.778,.909,.975),smoothstep(301.,1442.,farZ));
    reflection=mix(reflection,reflection*vec3(1.28,.64,.43)+vec3(.14,.062,.09),twilight);
    reflection=mix(reflection,reflection*vec3(.128,.232,.436),night);
    gl_FragColor=vec4(reflection,clamp(alpha,.31,1.));
    return;
  #elif defined(MECH)
    float t=smoothstep(.051,.098,nl);
    float band=smoothstep(.61,.67,nl);
    color=ink*(.52+.39*t+.175*band);
    color+=vec3(.016,.014,.035)+vec3(.075,.056,.094)*smoothstep(.9,.946,spec);
    color+=vec3(.14,.11,.27)*rim*sky;
    if(ink.g>.74&&ink.b<.16){
      color=ink*(.745+.18*t+.105*band)+vec3(.04,.065,.0);
      color+=vec3(.21,.12,.1)*overload;
    }
    if(ink.r>.97&&ink.g>.62&&ink.b<.17)color=ink*(.82+t*.23);
    if(ink.r>.97&&ink.g>.9&&ink.b>.46&&ink.b<.63)color=ink+vec3(.26,.24,.04);
    color=mix(color,vec3(1.,.235,.076),playerHurt*.62);
    fog*=.22;
  #elif defined(CORE)
    vec3 r=reflect(-v,n);
    float f=pow(1.-nv,2.);
    color=mix(vec3(.245,.003,.055),vec3(.95,.01,.036),smoothstep(.0,.94,nv));
    color+=vec3(.31,.108,.013)*smoothstep(.05,.89,-r.y);
    color+=vec3(.21,.028,.047)*smoothstep(.23,.42,r.y);
    color+=vec3(1.,.82,.69)*smoothstep(.981,.988,spec);
    color+=vec3(.7,.23,.13)*smoothstep(.987,.994,dot(n,normalize(v+vec3(.5,.5,.3))));
    color+=vec3(.75,.08,.015)*rim;
    color+=vec3(.2,.095,.025)*(.55+.45*sin(time*3.3))*nv*nv;
    fog*=.32;
  #elif defined(BODY)
    float t=smoothstep(.08,.116,nl);
    float tone=smoothstep(.625,.65,nl);
    float ivory=step(.38,ink.r);
    vec3 flesh=ink*(.26+t*.48+tone*.33);
    flesh+=vec3(.011,.015,.031)+vec3(.041,.107,.109)*smoothstep(.91,.929,spec);
    flesh+=vec3(.06,.138,.147)*rim*(.5+sky)*smoothstep(-.5,.25,nl);
    vec3 bone=ink*mix(vec3(.45,.49,.55),vec3(1.04,1.01,.94),t);
    bone+=vec3(.083,.081,.08)*tone;
    color=mix(flesh,bone,ivory);
    color+=vec3(.63,.7,.77)*smoothstep(.73,.9,rim)*smoothstep(.01,.4,nl);
    color+=vec3(.85,.024,.017)*pow(max(0.,1.-length(P-anchor)/16.),2.)*(1.-ivory*.38);
    fog*=.72;
  #elif defined(CRAFT)
    float t=smoothstep(.035,.08,nl);
    color*=mix(vec3(.397,.45,.57),vec3(1.035,1.015,.98),t);
    color+=vec3(.08,.09,.14)*sky*sky;
    color+=vec3(.15,.16,.16)*smoothstep(.87,.92,spec);
    color+=vec3(.29,.33,.4)*rim*.56;
    if(ink.r>.9&&ink.g>.43&&ink.b<.31)color=ink;
  #endif
  #if defined(TOWN) || defined(TREE) || defined(HILL)
    float shadow=castShadow(P+n*.13,nl);
    color*=mix(vec3(1.),vec3(.47,.57,.71),shadow*clamp(nl*1.68+.39,.24,1.));
    color+=vec3(.026,.037,.061)*shadow;
  #elif defined(BODY) || defined(CRAFT)
    float shadow=castShadow(P+n*.17,nl);
    color*=mix(vec3(1.),vec3(.59,.66,.78),shadow*smoothstep(-.06,.52,nl));
  #endif
  #if !defined(CORE) && !defined(LIT) && !defined(MECH)
    color=mix(color,color*vec3(1.17,.694,.61)+vec3(.086,.025,.064),twilight);
    #if defined(BODY)
      vec3 moonlight=color*vec3(.49,.64,.84);
      moonlight+=vec3(.27,.46,.72)*rim*(.3+sky)*.85;
      moonlight+=vec3(.58,.024,.036)*pow(max(0.,1.-length(P-anchor)/24.),2.);
      color=mix(color,moonlight,night);
    #else
      color=mix(color,color*vec3(.19,.286,.527)+vec3(.017,.029,.081),night);
    #endif
  #endif
  #if defined(BODY)
    color+=combat*vec3(.074,.123,.169)*sky;
    color=mix(color,vec3(1.,.734,.39),bossHurt*.76);
  #endif
  mist=mix(mist,vec3(.816,.431,.375),twilight);
  mist=mix(mist,vec3(.105,.19,.336),night);
  #if defined(TOWN)
    if(night>0.){
      float blackout=1.-.8*smoothstep(65.7,66.1,time)*(1.-smoothstep(40.,165.,length(P.xz-vec2(-23.,1053.))));
      if(vUv.x>0.&&vUv.y<.866&&facadeColor.r<.57&&abs(n.y)<.2){
        float lit=noise(floor(vUv*vec2(37.,42.))+floor(P.xz*.011));
        vec3 lamp=mix(vec3(.37,.72,1.),vec3(1.,.708,.298),step(.64,lit));
        color+=lamp*night*blackout*step(.542,lit)*(.26+.69*lit)*smoothstep(.12,.32,facadeColor.b);
      }
      if(ink.r>.73&&ink.g<.425&&P.y>12.)color+=night*vec3(.28,.048,.021);
      if(abs(P.x)<27.){
        float cell=P.z>515.?36.:22.;
        float offset=P.z>515.?865.:-190.;
        float slot=floor((P.z-offset)/cell);
        float dist=length(vec2(abs(P.x)-11.4,P.z-offset-cell*(slot+.5)));
        if(abs(mod(slot,3.)-1.)>.5){
          if(P.y<.4)color+=vec3(.28,.216,.123)*(1.-smoothstep(.0,9.4,dist))*night;
          if(dist<.83&&abs(P.y-7.9)<.15)color+=vec3(1.,.85,.51)*night;
        }
      }
      float bounce=1.-smoothstep(7.,45.,length(P-anchor));
      color+=vec3(.27,.026,.044)*bounce*night;
    }
  #endif
  float column=smoothstep(65.54,65.78,time)-smoothstep(66.34,66.94,time);
  color+=vec3(1.,.176,.392)*column*pow(1.-smoothstep(0.,139.,length(P.xz-vec2(-23.,1053.))),2.);
  color+=vec3(1.,.395,.092)*energy*pow(max(0.,1.-length(P-explosion)/63.),2.);
  if(P.z< -205.&&P.y<-.91){
    float caustic=noise(P.xz*vec2(.14,.43)+time*.49);
    vec3 azure=color*vec3(.25,.65,.72)+vec3(.009,.13,.171)*caustic;
    color=mix(azure,vec3(.025,.29,.42),(1.-smoothstep(-62.,-1.,P.y)));
    fog*=.28;
  }
  gl_FragColor=vec4(mix(color,mist,fog),1.);
}
`

const postFrag = `
varying vec2 vUv;
uniform sampler2D frame;
uniform sampler2D zBuf;
uniform vec2 px;
uniform float flash;
uniform float time;
float z(vec2 d){
  return 1.-texture2D(zBuf,vUv+d*px).x;
}
void main(){
  vec3 c=texture2D(frame,vUv).rgb;
  float center=z(vec2(0.));
  float dx=z(vec2(1.,0.))+z(vec2(-1.,0.))-2.*center;
  float dy=z(vec2(0.,1.))+z(vec2(0.,-1.))-2.*center;
  float edge=smoothstep(.019,.13,(abs(dx)+abs(dy))/max(.00008,center));
  c=mix(c,vec3(.023,.049,.089),edge*.67*smoothstep(.000025,.00039,center));
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+floor(time*12.),vec2(.06711056,.00583715))));
  c+=.021*(grain-.5);
  c=(c-.48)*1.044+.48;
  vec2 p=(vUv-.5);
  c*=1.-.38*dot(p,p);
  c+=vec3(1.,.897,.705)*flash;
  gl_FragColor=vec4(c,1.);
}
`

export function createStage(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    alpha: false,
  })
  renderer.outputColorSpace = T.LinearSRGBColorSpace
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.12, 4800)
  const uni = {
    noiseTex: { value: noiseMap() },
    atlas: { value: null },
    time: { value: 0 },
    anchor: { value: vec() },
    energy: { value: 0 },
    explosion: { value: vec() },
    flash: { value: 0 },
    combat: { value: 0 },
    playerHurt: { value: 0 },
    bossHurt: { value: 0 },
    overload: { value: 0 },
  }
  const mats = {}
  for (const kind of ['body', 'core', 'craft', 'town', 'hill', 'tree', 'water', 'lit', 'mech']) {
    mats[kind] = new T.ShaderMaterial({
      defines: { [kind.toUpperCase()]: 1 },
      uniforms: uni,
      vertexShader: vertex,
      fragmentShader: fragment,
    })
  }
  // Keep multi-sampled buffers within a phone-sized pixel budget.
  const touch = matchMedia('(pointer:coarse)').matches
  const maxPixels = touch ? 1600000 : 3000000
  skyBox(renderer, scene, uni, touch ? 768 : 1024)

  const rt = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1), samples: touch ? 2 : 4 })
  const post = new T.Scene(),
    pc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    px = new T.Vector2()
  post.add(
    new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: {
          frame: { value: rt.texture },
          zBuf: { value: rt.depthTexture },
          px: { value: px },
          time: uni.time,
          flash: uni.flash,
        },
        vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position,1.0);}',
        fragmentShader: postFrag,
        depthTest: false,
        depthWrite: false,
      }),
    ),
  )
  function resize(quality = 1) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    const scale = min(window.devicePixelRatio, Math.sqrt(maxPixels / (w * h)), 2) * quality
    const x = max(1, Math.round(w * scale)),
      y = max(1, Math.round(h * scale))
    renderer.setSize(x, y, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    rt.setSize(x, y)
    px.set(1 / x, 1 / y)
  }
  const light = new T.OrthographicCamera(-313, 313, 313, -313, 1, 1360)
  const shadowSize = touch ? 1024 : 2048
  const shadowMap = new T.WebGLRenderTarget(shadowSize, shadowSize, {
    depthTexture: new T.DepthTexture(shadowSize, shadowSize),
  })
  uni.shadowSize = { value: shadowSize }
  const depthMaterial = new T.MeshDepthMaterial({ side: T.FrontSide })
  const sunAxis = vec(-0.63, 0.85, 0.44).normalize()
  light.layers.set(1)
  uni.sunDepth = { value: shadowMap.depthTexture }
  uni.sunlight = { value: new T.Matrix4() }
  let castersReady = false
  function draw() {
    if (!castersReady) {
      scene.traverse((obj) => {
        if (
          obj.material &&
          Object.values(mats).includes(obj.material) &&
          obj.material !== mats.lit &&
          obj.material !== mats.water
        )
          obj.layers.enable(1)
      })
      castersReady = true
    }
    const center = vec(
      Math.round(camera.position.x / 45) * 39,
      50,
      Math.round(
        (Math.abs(uni.anchor.value.z - camera.position.z) > 304 ? camera.position.z : uni.anchor.value.z) / 25,
      ) * 25,
    )
    light.position.copy(center).addScaledVector(sunAxis, 600)
    light.lookAt(center)
    light.updateMatrixWorld()
    uni.sunlight.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
    renderer.setRenderTarget(shadowMap)
    scene.overrideMaterial = depthMaterial
    renderer.render(scene, light)
    scene.overrideMaterial = null
    renderer.setRenderTarget(rt)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(post, pc)
  }
  resize()
  return { renderer, scene, camera, uni, mats, resize, draw }
}
