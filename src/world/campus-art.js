import { T, PI, tau, cos, sin, min, max, clamp, texture } from '../core/engine'

// Deterministic PRNG for repeatable textures & foliage clusters
function prng(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

// === 1. Pure GLSL Procedural Sky Dome (replaces 5.2MB sky.hdr with animated clouds, sunset & starlight) ===
export function createSkyMaterial(sh, nt) {
  return new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      eve: { value: sh ? 1 : 0 },
      nt: { value: nt ? 1 : 0 },
      time: { value: 0 },
      zen: { value: new T.Color(nt ? (sh ? 0x04081c : 0x050b22) : (sh ? 0x263b8a : 0x0e63d6)) },
      mid: { value: new T.Color(nt ? (sh ? 0x101c52 : 0x0c1c48) : (sh ? 0xf2826c : 0x6ecaff)) },
      low: { value: new T.Color(nt ? (sh ? 0x22194c : 0x152758) : (sh ? 0xffd282 : 0xfff3d8)) }
    },
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
uniform float eve,nt,time;
uniform vec3 zen,mid,low;
varying vec3 dir;
float hash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*vec3(.1361,.1459,.0831));
  p3+=dot(p3,p3.yzx+32.41);
  return fract((p3.x+p3.y)*p3.z);
}
float vnoise(vec2 p){
  vec2 c=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(c),hash(c+vec2(1.,0.)),f.x),mix(hash(c+vec2(0.,1.)),hash(c+vec2(1.,1.)),f.x),f.y);
}
float fbm(vec2 p){
  return vnoise(p)*.55+vnoise(p*2.13)*.27+vnoise(p*4.57)*.12+vnoise(p*9.8)*.06;
}
void main(){
  vec3 d=normalize(dir);
  float t=max(0.,d.y);
  vec3 col=mix(mix(low,mid,smoothstep(0.,.26,t)),zen,smoothstep(.16,.76,t));
  vec2 cuv=d.xz/(t+.11)*.78+vec2(time*.0045,time*.0012);
  float cval=fbm(cuv);
  if(nt>0.5){
    vec3 moonDir=normalize(vec3(eve>.5?.42:-.48,eve>.5?.34:.42,eve>.5?.84:.76));
    float md=dot(d,moonDir);
    col+=vec3(.96,.97,1.)*smoothstep(.9965,.9982,md)*1.38;
    col+=vec3(.38,.56,.96)*pow(max(md,0.),26.)*.48;
    vec2 sp=vec2(atan(d.z,d.x)*58.,asin(clamp(d.y,-1.,1.))*58.);
    vec2 sg=floor(sp),sf=fract(sp)-.5;
    float shash=fract(sin(dot(sg,vec2(127.1,311.7)))*43758.5453);
    float starDot=smoothstep(.20,.04,length(sf))*step(.970,shash);
    col+=vec3(.92,.96,1.)*starDot*smoothstep(.08,.30,t)*1.18;
    float wisp=smoothstep(.54,.72,cval)*smoothstep(.03,.20,t)*smoothstep(.75,.25,t);
    col=mix(col,col+vec3(.12,.18,.34),wisp*.42);
    if(eve>0.5){
      float aur=sin(d.x*6.5+d.z*4.8+time*.12)*.5+.5;
      col+=mix(vec3(.08,.78,.70),vec3(.62,.24,.94),aur)*smoothstep(.12,.38,t)*smoothstep(.65,.28,t)*.28;
    }
  }else{
    vec3 sunDir=normalize(vec3(eve>.5?-.62:-.48,eve>.5?.19:.40,eve>.5?.76:.78));
    float sd=max(0.,dot(d,sunDir));
    col+=mix(vec3(1.,.90,.62),vec3(1.,.64,.30),eve)*(pow(sd,7.)*(eve>.5?.46:.28)+pow(sd,120.)*(eve>.5?.88:.65));
    float mask=smoothstep(.49,.67,cval)*smoothstep(.015,.16,t)*smoothstep(.96,.42,t);
    float ridge=smoothstep(.52,.72,fbm(cuv+sunDir.xz*.14));
    vec3 cDark=mix(vec3(.72,.84,.96),vec3(.74,.44,.52),eve);
    vec3 cLit=mix(vec3(1.,.99,.94),vec3(1.,.86,.64),eve);
    vec3 cCol=mix(cDark,cLit,clamp(ridge*.85+pow(sd,4.)*.35,0.,1.));
    col=mix(col,cCol,mask*(eve>.5?.78:.86));
  }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`
  })
}

// === 2. Baked Campus Ground AO + Dappled Tree Shade Map (grounds buildings & casts leafy shade on roads!) ===
export function bakeCampusShade(mp, heroBoxes, treeSpots, sh, nt) {
  const cx = sh ? 40 : -20, cz = sh ? -50 : -60, span = sh ? 1120 : 760
  const size = 1024, scale = size / span
  const rng = prng(sh ? 2049 : 1955)
  // Direction away from sun for soft directional building & tree shadow drop
  const sx = sh ? 3.2 : 2.2, sz = sh ? -3.4 : 1.4

  const map = texture(size, size, g => {
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, size, size)
    g.save()
    g.translate(size * 0.5, size * 0.5)
    g.scale(scale, scale)
    g.translate(-cx, -cz)

    const softDot = (x, z, r, alpha) => {
      const gr = g.createRadialGradient(x, z, 0, x, z, r)
      gr.addColorStop(0, `rgba(0,0,0,${alpha})`)
      gr.addColorStop(0.48, `rgba(0,0,0,${alpha * 0.58})`)
      gr.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = gr
      g.fillRect(x - r, z - r, r * 2, r * 2)
    }

    // 1. OSM campus building footprints -> multi-ring soft ambient occlusion + directional shadow offset
    g.lineJoin = 'round'
    for (const [, , , pts] of (mp.buildings || [])) {
      if (!pts || pts.length < 3) continue
      g.beginPath()
      for (const [x, z] of pts) g.lineTo(x, z)
      g.closePath()
      g.fillStyle = 'rgba(0,0,0,0.34)'
      g.fill()
      for (const [lw, a] of [[12, 0.08], [6, 0.14], [2.8, 0.22], [1.2, 0.28]]) {
        g.strokeStyle = `rgba(0,0,0,${a})`
        g.lineWidth = lw
        g.stroke()
      }
    }

    // 2. Handcrafted hero landmark boxes -> soft grounded AO + subtle directional cast shadow
    for (const [bx, bz, bw, bd, ba] of heroBoxes) {
      g.save()
      g.translate(bx, bz)
      g.rotate(-ba)
      g.fillStyle = 'rgba(0,0,0,0.38)'
      g.fillRect(-bw * 0.5, -bd * 0.5, bw, bd)
      for (const [pad, a] of [[6.0, 0.08], [3.2, 0.14], [1.4, 0.22]]) {
        g.strokeStyle = `rgba(0,0,0,${a})`
        g.lineWidth = pad * 2
        g.strokeRect(-bw * 0.5, -bd * 0.5, bw, bd)
      }
      g.restore()
      g.save()
      g.translate(bx + sx * 1.4, bz + sz * 1.4)
      g.rotate(-ba)
      g.fillStyle = 'rgba(0,0,0,0.14)'
      g.fillRect(-bw * 0.5, -bd * 0.5, bw, bd)
      g.restore()
    }

    // 3. Every tree -> soft layered canopy shade + trunk contact shadow + dappled sunlight specks!
    for (const [tx, tz, rad] of treeSpots) {
      softDot(tx + sx * 0.65, tz + sz * 0.65, rad * 1.42, 0.25)
      softDot(tx + sx * 0.25, tz + sz * 0.25, rad * 0.85, 0.34)
      softDot(tx, tz, max(1.1, rad * 0.30), 0.46)
      if (!nt) {
        for (let k = 0; k < 5; k++) {
          const a = rng() * tau, r = (0.25 + rng() * 0.72) * rad
          const lx = tx + sx * 0.45 + cos(a) * r, lz = tz + sz * 0.45 + sin(a) * r, lr = 0.65 + rng() * 1.05
          const gr = g.createRadialGradient(lx, lz, 0, lx, lz, lr)
          gr.addColorStop(0, 'rgba(255,255,255,0.22)')
          gr.addColorStop(1, 'rgba(255,255,255,0)')
          g.fillStyle = gr
          g.fillRect(lx - lr, lz - lr, lr * 2, lr * 2)
        }
      }
    }
    g.restore()
  })
  map.anisotropy = 4
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return { map, cx, cz, span, night: nt, sunset: sh && !nt }
}

// Inject world-space campus AO & dappled shade into any ground/surface material
export function applyShadeToMaterial(material, shade, cacheTag) {
  if (!shade) return
  const tint = shade.night ? 'vec3(0.66,0.72,0.84)' : shade.sunset ? 'vec3(0.58,0.50,0.65)' : 'vec3(0.46,0.53,0.67)'
  const prev = material.onBeforeCompile
  material.customProgramCacheKey = () => cacheTag + (shade.night ? '_n' : shade.sunset ? '_s' : '_d')
  material.onBeforeCompile = shader => {
    if (prev) prev(shader)
    shader.uniforms.uShade = { value: shade.map }
    shader.uniforms.uShadeBox = { value: new T.Vector3(shade.cx, shade.cz, shade.span) }
    shader.vertexShader = 'varying vec2 vShadeXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vShadeXZ=(modelMatrix*vec4(transformed,1.0)).xz;'
    )
    shader.fragmentShader = 'uniform sampler2D uShade;uniform vec3 uShadeBox;varying vec2 vShadeXZ;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      vec2 _suv=(vShadeXZ-uShadeBox.xy)/uShadeBox.z+0.5;
      float _inBox=step(0.002,_suv.x)*step(_suv.x,0.998)*step(0.002,_suv.y)*step(_suv.y,0.998);
      float _ao=mix(1.0,texture2D(uShade,clamp(_suv,0.0,1.0)).r,_inBox);
      diffuseColor.rgb*=mix(${tint},vec3(1.0),_ao);`
    )
  }
}

// === 3. Procedural Bezier Leaf-Spray Textures & Volumetric Tree Canopies (3 InstancedMeshes total!) ===
let cachedLeafMaps = null

function buildLeafTexture(kind) {
  const rng = prng(kind === 'ginkgo' ? 7711 : kind === 'scholar' ? 8822 : 9933)
  const tex = texture(512, 512, g => {
    g.clearRect(0, 0, 512, 512)
    g.translate(256, 256)
    const count = kind === 'pine' ? 54 : 50
    for (let b = 0; b < count; b++) {
      const a = b * 2.39996
      const rad = (kind === 'pine' ? 175 : 185) * Math.sqrt((b + 0.5) / count)
      const cx = rad * sin(a) * 1.06, cy = rad * cos(a) * 0.92
      const baseTone = 148 + rng() * 68 + (1 - rad / 210) * 32
      // Subtle twig spine
      g.strokeStyle = 'rgba(72,62,48,0.68)'
      g.lineWidth = 1.6
      g.beginPath()
      g.moveTo(0, 26)
      g.quadraticCurveTo(cx * 0.55, cy * 0.45 + 18, cx, cy)
      g.stroke()

      const perSpray = kind === 'ginkgo' ? 18 : kind === 'scholar' ? 24 : 26
      for (let k = 0; k < perSpray; k++) {
        const a0 = rng() * tau, dl = Math.sqrt(rng()) * 54
        const lx = cx + cos(a0) * dl, ly = cy + sin(a0) * dl * 0.85
        const tone = clamp(Math.round(baseTone + rng() * 48 - 18), 115, 255)
        g.save()
        g.translate(lx, ly)
        g.rotate(a0 + (rng() - 0.5) * 0.9)
        g.fillStyle = `rgb(${tone},${tone},${Math.round(tone * 0.96)})`
        if (kind === 'ginkgo') {
          // Iconic notched fan-shaped BUPT autumn ginkgo leaf!
          const s = 11 + rng() * 9.5
          g.beginPath()
          g.moveTo(0, s * 0.45)
          g.quadraticCurveTo(-s * 0.88, 0, -s * 0.65, -s * 0.72)
          g.quadraticCurveTo(-s * 0.22, -s * 0.95, 0, -s * 0.56)
          g.quadraticCurveTo(s * 0.22, -s * 0.95, s * 0.65, -s * 0.72)
          g.quadraticCurveTo(s * 0.88, 0, 0, s * 0.45)
          g.fill()
        } else if (kind === 'scholar') {
          // Pointed oval scholar-tree / campus shade leaf
          const r = 7.5 + rng() * 8.5
          g.beginPath()
          g.moveTo(-r, 0)
          g.bezierCurveTo(-r * 0.45, -r * 0.65, r * 0.4, -r * 0.52, r, 0)
          g.bezierCurveTo(r * 0.55, r * 0.52, -r * 0.35, r * 0.6, -r, 0)
          g.fill()
        } else {
          // Crisp radiating pine needle burst
          const len = 13 + rng() * 11
          g.fillRect(-len * 0.5, -1.6, len, 3.2)
          g.rotate(0.48)
          g.fillRect(-len * 0.45, -1.4, len * 0.9, 2.8)
        }
        g.restore()
      }
    }
  })
  tex.anisotropy = 2
  return tex
}

// 3-crossed tilted volumetric leaf-spray geometry with soft spherical vertex normals (Ghibli-style soft canopy shading!)
function makeCanopyGeo() {
  const pos = [], norm = [], uv = [], idx = []
  const tilts = [
    [0, 0.22, 0],
    [PI / 3, -0.24, 0.14],
    [(2 * PI) / 3, 0.20, -0.16]
  ]
  const q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), n = new T.Vector3()
  const corners = [[-0.5, -0.45, 0], [0.5, -0.45, 0], [0.5, 0.52, 0], [-0.5, 0.52, 0]]
  const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]
  let base = 0
  for (const [ry, rx, rz] of tilts) {
    e.set(rx, ry, rz)
    q.setFromEuler(e)
    for (let i = 0; i < 4; i++) {
      v.set(corners[i][0], corners[i][1], corners[i][2]).applyQuaternion(q)
      pos.push(v.x, v.y, v.z)
      // Outward + upward spherical normal wraps directional & hemisphere sunlight smoothly across all cards!
      n.set(v.x * 0.75, v.y * 0.65 + 0.62, v.z * 0.75).normalize()
      norm.push(n.x, n.y, n.z)
      uv.push(uvs[i][0], uvs[i][1])
    }
    // Emit both front & back winding triangles sharing identical upward spherical normals,
    // so rendering with FrontSide NEVER triggers Three.js DoubleSide normal inversion!
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2)
    base += 4
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeBoundingBox()
  return g
}

export function createFoliageBaker(parent, nt) {
  if (!cachedLeafMaps) {
    cachedLeafMaps = {
      geo: makeCanopyGeo(),
      ginkgo: buildLeafTexture('ginkgo'),
      scholar: buildLeafTexture('scholar'),
      pine: buildLeafTexture('pine')
    }
  }
  const buckets = { ginkgo: [], scholar: [], pine: [] }
  return {
    push(kind, colorHex, x, y, z, sx, sy, sz, rotY) {
      buckets[kind].push([colorHex, x, y, z, sx, sy, sz, rotY])
    },
    bake() {
      const dummy = new T.Object3D(), col = new T.Color()
      for (const kind of ['ginkgo', 'scholar', 'pine']) {
        const list = buckets[kind]
        if (!list.length) continue
        const m = new T.MeshLambertMaterial({
          map: cachedLeafMaps[kind],
          alphaTest: 0.36,
          side: T.FrontSide
        })
        const im = new T.InstancedMesh(cachedLeafMaps.geo, m, list.length)
        for (let i = 0; i < list.length; i++) {
          const [cHex, x, y, z, sx, sy, sz, ry] = list[i]
          dummy.position.set(x, y, z)
          dummy.rotation.set(0, ry, 0)
          dummy.scale.set(sx, sy, sz)
          dummy.updateMatrix()
          im.setMatrixAt(i, dummy.matrix)
          col.setHex(cHex)
          if (nt) col.multiplyScalar(0.34).lerp(new T.Color(0x0f2447), 0.52)
          im.setColorAt(i, col)
        }
        im.instanceMatrix.needsUpdate = true
        im.instanceColor.needsUpdate = true
        parent.add(im)
      }
    }
  }
}
