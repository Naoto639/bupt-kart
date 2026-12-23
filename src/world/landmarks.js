import { T, PI, tau, cos, sin, min, max, group, box, orb, cyl, mesh, mat, texture, face, floor, sign } from '../core/engine'

function prng(seed) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

// === 1. High-Detail 512x512 World-Scale Architectural Facade Materials (shared, zero per-building texture clones!) ===
function buildFacadeTex(kind, nt) {
  const rng = prng(1955 + kind * 97 + (nt ? 500 : 0))
  const t = texture(512, 512, (g, w, h) => {
    if (nt) {
      // Midnight campus masonry & curtainwall with glowing warm dorm amber & cool lab cyan windows
      const base = ['#211f35', '#152238', '#22283d', '#2b1b29'][kind]
      g.fillStyle = base; g.fillRect(0, 0, w, h)
      if (kind === 0 || kind === 3) {
        for (let y = 0; y < h; y += 16) {
          g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, y, w, 1.5)
          for (let x = (y % 32 ? 16 : 0); x < w; x += 32) {
            g.fillStyle = rng() > 0.5 ? 'rgba(255,220,190,0.03)' : 'rgba(0,0,0,0.12)'
            g.fillRect(x, y, 30, 14)
          }
        }
      }
      g.fillStyle = '#364363'; g.fillRect(0, 0, w, 24); g.fillRect(0, h - 40, w, 40)
      g.fillStyle = '#4c5c82'; g.fillRect(0, 22, w, 4); g.fillRect(0, h - 42, w, 4)
      const cols = kind === 1 ? 3 : 2, rows = 2
      for (let ry = 0; ry < rows; ry++) {
        for (let rx = 0; rx < cols; rx++) {
          const hash = ((rx * 17 + ry * 31 + kind * 13) % 11)
          const lit = hash < 5 ? '#ffdf7a' : hash < 7 ? '#58e8ff' : hash === 7 ? '#ff96c8' : '#11192c'
          const px = 28 + rx * ((w - 56) / cols), py = 46 + ry * 212
          const pw = (w - 56) / cols - 26, ph = 156
          g.fillStyle = '#0d1322'; g.fillRect(px - 6, py - 6, pw + 12, ph + 12)
          g.fillStyle = lit; g.fillRect(px, py, pw, ph)
          if (lit !== '#11192c') {
            g.fillStyle = 'rgba(255,255,255,0.42)'; g.fillRect(px + 6, py + 6, pw - 12, 22)
            g.fillStyle = 'rgba(20,28,50,0.34)'; g.fillRect(px + pw * 0.5 - 3, py, 6, ph); g.fillRect(px, py + ph * 0.48 - 3, pw, 6)
          }
        }
      }
      return
    }

    // Daytime / Sunset rich architectural brickwork & curtainwalls
    if (kind === 1) {
      // Modern BUPT glass curtainwall with aluminum mullions, spandrel bands & sky reflection
      g.fillStyle = '#cfd8e3'; g.fillRect(0, 0, w, h)
      const gr = g.createLinearGradient(0, 34, 0, h - 52)
      gr.addColorStop(0, '#1e4674'); gr.addColorStop(0.42, '#4a85b6'); gr.addColorStop(0.75, '#7cb6d6'); gr.addColorStop(1, '#396894')
      g.fillStyle = gr; g.fillRect(16, 36, w - 32, h - 88)
      // Subtle diagonal sky-reflection sheen
      g.fillStyle = 'rgba(255,252,240,0.12)'
      g.beginPath(); g.moveTo(40, 36); g.lineTo(190, 36); g.lineTo(90, h - 52); g.lineTo(16, h - 52); g.fill()
      // Horizontal floor slab & spandrel
      g.fillStyle = '#d8e0e9'; g.fillRect(0, 0, w, 36); g.fillRect(0, h - 52, w, 52)
      g.fillStyle = '#9aa8b8'; g.fillRect(0, 34, w, 5); g.fillRect(0, h - 55, w, 6)
      g.fillStyle = '#e5ebf2'
      for (const x of [16, 174, 332, w - 22]) g.fillRect(x, 34, 10, h - 84)
      g.fillRect(16, 224, w - 32, 9)
      return
    }

    // Brick (kind 0 warm terracotta / kind 3 deep Jiao-1 crimson brick) or ashlar stone (kind 2)
    const isBrick = kind === 0 || kind === 3
    g.fillStyle = kind === 3 ? '#7c3028' : kind === 0 ? '#ae523c' : '#dfd7c8'
    g.fillRect(0, 0, w, h)
    if (isBrick) {
      // Individual course brickwork with per-brick tonal variation, top light catch & recessed mortar
      const bh = 16, bw = 42
      for (let row = 0; row < h / bh; row++) {
        const y = row * bh, off = (row % 2) * (bw * 0.5)
        for (let col = -1; col <= w / bw; col++) {
          const x = col * bw + off
          const lShift = Math.round((rng() - 0.5) * 20)
          const rC = kind === 3 ? 132 + lShift : 176 + lShift
          const gC = kind === 3 ? 52 + Math.round(lShift * 0.6) : 84 + Math.round(lShift * 0.6)
          const bC = kind === 3 ? 44 + Math.round(lShift * 0.5) : 64 + Math.round(lShift * 0.5)
          g.fillStyle = `rgb(${rC},${gC},${bC})`
          g.fillRect(x + 1.5, y + 1.5, bw - 2.5, bh - 2.5)
          g.fillStyle = 'rgba(255,222,192,0.16)'; g.fillRect(x + 1.5, y + 1.5, bw - 2.5, 1.8)
          g.fillStyle = 'rgba(42,14,12,0.22)'; g.fillRect(x + 1.5, y + bh - 2.2, bw - 2.5, 1.5)
        }
      }
    } else {
      // Ashlar limestone blocks with fine mortar lines
      for (let row = 0; row < 8; row++) {
        for (let col = -1; col < 5; col++) {
          const x = col * 128 + (row % 2) * 64, y = row * 64
          const tone = 216 + Math.round((rng() - 0.5) * 14)
          g.fillStyle = `rgb(${tone},${tone - 5},${tone - 14})`
          g.fillRect(x + 2, y + 2, 124, 60)
          g.fillStyle = 'rgba(255,252,244,0.35)'; g.fillRect(x + 2, y + 2, 124, 2)
        }
      }
    }

    // Horizontal cream stone belt course + window bay with deep reveal, mullion cross & granite sill
    g.fillStyle = '#efe8d8'; g.fillRect(0, 0, w, 26); g.fillRect(0, h - 46, w, 46)
    g.fillStyle = 'rgba(55,35,28,0.28)'; g.fillRect(0, 26, w, 5); g.fillRect(0, h - 49, w, 4)

    for (const wx of [44, 276]) {
      const ww = 192, wy = 72, wh = 312
      // Stone window surround & keystone lintel
      g.fillStyle = '#f4eee2'; g.fillRect(wx - 12, wy - 14, ww + 24, wh + 26)
      g.fillStyle = 'rgba(45,32,26,0.30)'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 10)
      g.fillStyle = '#3b3735'; g.fillRect(wx, wy, ww, wh)
      const bg = g.createLinearGradient(wx, wy + 8, wx, wy + wh - 8)
      bg.addColorStop(0, '#182f4c'); bg.addColorStop(0.45, '#3b668c'); bg.addColorStop(0.82, '#81b2cc'); bg.addColorStop(1, '#2f4e6d')
      g.fillStyle = bg; g.fillRect(wx + 8, wy + 8, ww - 16, wh - 16)
      // Mullions & transoms
      g.fillStyle = '#eae2d2'
      g.fillRect(wx + ww * 0.5 - 4, wy + 4, 8, wh - 8)
      g.fillRect(wx + 4, wy + 96, ww - 8, 9)
      g.fillRect(wx + 4, wy + 206, ww - 8, 7)
      // Projecting granite window sill + drop shadow
      g.fillStyle = '#f7f2e8'; g.fillRect(wx - 18, wy + wh + 6, ww + 36, 16)
      g.fillStyle = 'rgba(30,20,16,0.28)'; g.fillRect(wx - 16, wy + wh + 22, ww + 32, 7)
    }
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}

export function createFacadeMaterials(nt) {
  const mats = [0, 1, 2, 3].map(kind => {
    const tex = buildFacadeTex(kind, nt)
    return nt
      ? new T.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.64 })
      : new T.MeshLambertMaterial({ map: tex })
  })
  const roof = new T.MeshLambertMaterial({ color: nt ? 0x26314a : 0xcbc6bc })
  return { mats, roof }
}

// World-scale UV masonry box: brick & window scale stays physically uniform on every wall regardless of width/depth!
export function masonryBox(parent, sideMat, roofMat, x, y, z, w, h, d, tileW = 4.6, tileH = 4.1) {
  const geo = new T.BoxGeometry(w, h, d)
  const uv = geo.attributes.uv
  const faceW = [d, d, w, w, w, w]
  const faceH = [h, h, d, d, h, h]
  for (let i = 0; i < 24; i++) {
    const side = Math.floor(i / 4)
    const tw = side === 2 || side === 3 ? 6 : tileW
    const th = side === 2 || side === 3 ? 6 : tileH
    uv.setXY(i, (uv.getX(i) * faceW[side]) / tw, (uv.getY(i) * faceH[side]) / th)
  }
  const o = new T.Mesh(geo, [sideMat, sideMat, roofMat, roofMat, sideMat, sideMat])
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}

// === 2. Shared Architectural Craft Helpers ===
function buildStairs(parent, w, zFront, rise, steps, treadA, treadB, railCol, dirZ = 1) {
  const run = 0.44
  for (let j = 0; j < steps; j++) {
    const sh = rise / steps
    const sy = (j + 0.5) * sh
    const sz = zFront + dirZ * run * (steps - j)
    box(parent, j % 2 ? treadB : treadA, 0, sy, sz, w, sh + 0.02, run + 0.04)
  }
  // Flanking sloped stone cheek-walls & end newel posts
  const totalRun = steps * run
  for (const e of [-1, 1]) {
    const rx = e * (w * 0.5 + 0.24)
    for (let j = 0; j <= steps; j += Math.max(1, Math.floor(steps / 3))) {
      const hHere = (rise * j) / steps + 0.72
      box(parent, railCol, rx, hHere * 0.5, zFront + dirZ * (steps - j) * run, 0.42, hHere, 0.42)
    }
    const midZ = zFront + dirZ * totalRun * 0.5
    const midY = rise * 0.5 + 0.58
    const slope = Math.atan2(rise, totalRun) * dirZ
    const rail = box(parent, railCol, rx, midY, midZ, 0.36, 0.16, Math.hypot(totalRun, rise) + 0.4)
    rail.rotation.x = slope
    // Front stone pier cap
    box(parent, treadA, rx, 0.52, zFront + dirZ * (totalRun + 0.22), 0.62, 1.04, 0.62)
    box(parent, railCol, rx, 1.10, zFront + dirZ * (totalRun + 0.22), 0.74, 0.14, 0.74)
  }
}

function buildArchBay(parent, x, y, z, w, h, trimCol, brickCol, darkCol = 0x1e1818) {
  const rx = w * 0.5
  const g = group(parent, x, y, z)
  box(g, darkCol, 0, h * 0.5, -0.18, w, h, 0.16)
  mesh(g, new T.CircleGeometry(rx, 18, 0, PI), darkCol, 0, h, -0.09)
  mesh(g, new T.RingGeometry(rx - 0.08, rx + 0.14, 20, 1, 0, PI), trimCol, 0, h, 0.04)
  mesh(g, new T.RingGeometry(rx + 0.14, rx + 0.36, 20, 1, 0, PI), brickCol, 0, h, 0.07)
  // Keystone crown
  box(g, trimCol, 0, h + rx + 0.22, 0.11, 0.42, 0.52, 0.20)
  // Flanking stone pilasters
  for (const e of [-1, 1]) {
    box(g, trimCol, e * (rx + 0.16), h * 0.5, 0.05, 0.32, h + 0.1, 0.26)
  }
}

function buildHippedRoof(parent, w, d, h, yBase, tileCol, ridgeCol, rx = 0, rz = 0) {
  const rg = group(parent, rx, 0, rz)
  // Rotate geometry BEFORE non-uniform scale so rectangular hipped roof aligns strictly with X/Z axes (zero 45-deg twist!)
  const geo = new T.CylinderGeometry(0.18, 1, h, 4)
  geo.rotateY(PI / 4)
  const roof = new T.Mesh(geo, mat(tileCol))
  roof.scale.set(w * 0.72, 1, d * 0.72)
  roof.position.set(0, yBase + h * 0.5, 0)
  roof.castShadow = roof.receiveShadow = true
  rg.add(roof)
  // Crisp roof eaves fascia + top ridge beam matching flat hipped ridge
  box(rg, ridgeCol, 0, yBase + 0.12, 0, w + 0.9, 0.36, d + 0.9)
  box(rg, ridgeCol, 0, yBase + h + 0.14, 0, Math.max(1.8, w * 0.24), 0.34, Math.max(1.0, d * 0.20))
}

// === 3. Four Handcrafted Iconic BUPT Campus Landmarks ===

// Landmark 1: 北邮西门牌坊 (-242, 46) — 5-bay modern Chinese double-eave grand campus gate
export function buildWestGate(parent, heroBoxes, nt) {
  const navy = nt ? 0x102a6c : 0x0b2d6b
  const tile = nt ? 0x19397c : 0x143b78
  const stone = nt ? 0x3b4866 : 0xe4dfd3
  const plinth = nt ? 0x2a354d : 0xbfb9ac
  const gold = nt ? 0x52f5ff : 0xffd84a
  const accent = nt ? 0x38f2ff : 0xf4efe4
  heroBoxes.push([-242, 46, 8, 36, PI / 2])

  const gate = group(parent, -242, 0, 46, PI / 2)
  // Main inner vehicular arch piers (±11.2m -> 19.6m clear opening >> 11m road!) & outer pedestrian arch piers (±17.2m)
  for (const e of [-1, 1]) {
    // Stepped granite drum plinth & fluted main pillar
    box(gate, plinth, e * 11.2, 0.65, 0, 4.2, 1.3, 4.0)
    box(gate, stone, e * 11.2, 5.2, 0, 3.0, 9.2, 2.8)
    box(gate, accent, e * 11.2, 1.5, 0, 3.4, 0.36, 3.2)
    box(gate, accent, e * 11.2, 7.6, 0, 3.3, 0.36, 3.1)
    for (const s of [-1, 1]) {
      box(gate, navy, e * 11.2 + s * 1.15, 5.1, 0, 0.28, 6.2, 3.0)
    }
    // Pillar capital & lotus finial cap
    box(gate, navy, e * 11.2, 10.1, 0, 3.8, 0.95, 3.6)
    box(gate, gold, e * 11.2, 10.68, 0, 3.4, 0.24, 3.2)
    box(gate, stone, e * 11.2, 11.15, 0, 2.2, 0.72, 2.2)

    // Outer pedestrian wing pillars & lower side roofs
    box(gate, plinth, e * 17.2, 0.55, 0, 2.8, 1.1, 2.8)
    box(gate, stone, e * 17.2, 4.0, 0, 2.0, 7.2, 2.0)
    box(gate, navy, e * 17.2, 7.8, 0, 2.6, 0.7, 2.6)
    // Side wing beam + pitched wing eave roof
    box(gate, navy, e * 14.2, 6.9, 0, 6.2, 1.25, 1.8)
    box(gate, gold, e * 14.2, 6.18, 0, 6.2, 0.16, 1.9)
    buildHippedRoof(gate, 6.8, 3.4, 1.45, 7.55, tile, gold, e * 14.2, 0)
    // Low flanking campus stone wing-walls & flower beds
    box(gate, plinth, e * 21.4, 0.9, 0, 6.6, 1.8, 1.2)
    box(gate, accent, e * 21.4, 1.88, 0, 6.8, 0.22, 1.45)
  }

  // Grand central crossbeam, dougong bracket rhythm, double-tier pitched Chinese eaves & BUPT plaque!
  box(gate, navy, 0, 8.75, 0, 25.4, 2.55, 2.3)
  box(gate, mat(gold, nt), 0, 7.36, 0, 25.8, 0.24, 2.45)
  box(gate, accent, 0, 10.15, 0, 26.2, 0.34, 2.6)
  // Stylized bracket-beam rhythm under the upper eave
  for (let i = -9; i <= 9; i++) {
    box(gate, accent, i * 1.28, 10.48, 0, 0.36, 0.42, 2.85)
  }
  // Lower flared eave skirt + upper grand double-eave roof crown
  const lowerEave = new T.Mesh(new T.BoxGeometry(27.8, 0.55, 4.4), mat(tile))
  lowerEave.position.set(0, 10.95, 0); gate.add(lowerEave)
  box(gate, navy, 0, 11.7, 0, 16.4, 1.15, 2.4)
  buildHippedRoof(gate, 18.8, 4.6, 2.35, 12.2, tile, gold)

  // Illuminated dual-sided BUPT West Gate plaques
  const signBg = nt ? '#061538' : '#0b2d6b', signFg = nt ? '#7cf7ff' : '#ffffff'
  for (const e of [-1, 1]) {
    face(gate, mat(sign('北京邮电大学', signFg, signBg, 640, 128), nt), 0, 8.85, e * 1.22, 16.5, 2.15, e > 0 ? 0 : PI)
  }
  if (nt) {
    // Subtle warm-gold & cyan arch accent strips
    box(gate, mat(0xffdf7a, true), 0, 12.22, 0, 16.8, 0.14, 2.55)
  }
}

// Landmark 2: 教一楼 (-9, -39) — BUPT Classic Heritage Red-Brick Main Teaching Building
export function buildJiaoYi(parent, facMats, roofMat, heroBoxes, nt) {
  const x = -9, z = -39, w = 84, d = 28, h = 26
  const stone = nt ? 0x3b4866 : 0xf0eadc
  const cream = nt ? 0x4b5878 : 0xf7f2e6
  const plinth = nt ? 0x263147 : 0xbfb8aa
  const brick = nt ? 0x452630 : 0x873228
  const roofCol = nt ? 0x1e2c48 : 0x5c2b26
  const gold = nt ? 0x52f5ff : 0xf4c944
  heroBoxes.push([x, z, w + 4, d + 10, 0])

  const g = group(parent, x, 0, z, 0)
  // Raised granite plinth base & world-scale heritage crimson brickwork body
  box(g, plinth, 0, 1.1, 0, w + 2.2, 2.2, d + 2.2)
  masonryBox(g, facMats[3], roofMat, 0, 2.2 + (h - 2.2) * 0.5, 0, w, h - 2.2, d, 4.4, 4.1)

  // Projecting left/right end-wing pavilions for authentic classical symmetry
  for (const e of [-1, 1]) {
    const wx = e * (w * 0.5 - 7.5)
    masonryBox(g, facMats[3], roofMat, wx, 2.2 + (h - 1.2) * 0.5, 0.9, 15, h - 1.2, d + 1.8, 4.4, 4.1)
    buildHippedRoof(g, 16.4, d + 3.2, 3.6, h + 1.1, roofCol, cream, wx, 0.9)
  }

  // Three crisp horizontal stone stringcourses + cornice + vertical wall pilasters
  for (const yBand of [2.3, 10.6, 18.8, h + 0.25]) {
    box(g, cream, 0, yBand, 0, w + 1.4, yBand > h ? 0.85 : 0.48, d + 1.4)
  }
  for (let px = -30; px <= 30; px += 6) {
    if (Math.abs(px) < 12) continue
    for (const e of [-1, 1]) box(g, stone, px, h * 0.52, e * (d * 0.5 + 0.22), 0.78, h - 2.4, 0.55)
  }

  // Monumental central portico: 7-step granite staircase + 5-bay arched brick/stone colonnade!
  const porticoZ = d * 0.5
  box(g, plinth, 0, 1.1, porticoZ + 2.2, 26, 2.2, 4.4)
  buildStairs(g, 20.5, porticoZ + 4.4, 2.2, 7, stone, plinth, cream, 1)
  // Portico 5 semicircular arches + 6 classical columns with bases & capitals
  for (let i = -2; i <= 2; i++) {
    buildArchBay(g, i * 4.4, 2.2, porticoZ + 0.18, 3.2, 5.4, cream, brick)
  }
  for (let i = -3; i <= 3; i++) {
    const cx = i * 3.85
    box(g, cream, cx, 2.6, porticoZ + 3.6, 1.25, 0.85, 1.25)
    cyl(g, stone, cx, 7.2, porticoZ + 3.6, 0.48, 8.6)
    box(g, cream, cx, 11.7, porticoZ + 3.6, 1.32, 0.56, 1.32)
  }
  // Portico entablature & triangular classical pediment
  box(g, cream, 0, 12.35, porticoZ + 2.1, 26.8, 1.25, 4.6)
  box(g, brick, 0, 13.35, porticoZ + 2.1, 25.4, 0.9, 4.2)
  box(g, cream, 0, 14.0, porticoZ + 2.1, 27.4, 0.45, 4.8)

  // Grand central hipped roof + stepped heritage clock-pavilion crown + golden spire!
  buildHippedRoof(g, w - 28, d + 1.8, 4.2, h + 0.65, roofCol, cream)
  masonryBox(g, facMats[3], roofMat, 0, h + 3.6, 0, 22, 5.6, 15, 4.4, 4.0)
  box(g, cream, 0, h + 6.55, 0, 23.4, 0.65, 16.4)
  buildHippedRoof(g, 23.6, 16.6, 3.8, h + 6.85, roofCol, gold)
  cyl(g, gold, 0, h + 13.0, 0, 0.24, 5.2)
  orb(g, mat(gold, nt), 0, h + 15.8, 0, 0.56)

  // Illuminated / engraved BUPT Main Teaching Building plaque
  const signBg = nt ? '#08163a' : '#0b2d6b', signFg = nt ? '#52f5ff' : '#ffdf28'
  face(g, mat(sign('北京邮电大学  教一楼', signFg, signBg, 768, 128), nt), 0, 12.55, porticoZ + 4.48, 16.8, 2.35, 0)
  if (nt) {
    box(g, mat(0xffdf7a, true), 0, 14.28, porticoZ + 4.45, 25.6, 0.16, 0.16)
    box(g, mat(0x52f5ff, true), 0, h + 6.95, 0, 23.6, 0.18, 16.6)
  }
}

// Landmark 3: 沙河图书馆 (172, -240) — Modern Cantilevered Glass & Louver Academic Library
export function buildShaheLibrary(parent, facMats, roofMat, heroBoxes, nt) {
  const x = 172, z = -240, w = 78, d = 66, h = 30, yaw = 0.12
  const navy = nt ? 0x102c6c : 0x0b2d6b
  const stone = nt ? 0x3a4866 : 0xece6d9
  const warmStone = nt ? 0x4a597a : 0xf4efe3
  const plinth = nt ? 0x26324a : 0xc2bcb0
  const accent = nt ? 0x38f2ff : 0x1b4f8c
  heroBoxes.push([x, z, w + 8, d + 12, yaw])

  const g = group(parent, x, 0, z, yaw)
  // Wide elevated granite library terrace & monumental south grand staircase facing QR Plaza!
  box(g, plinth, 0, 1.3, 1.5, w + 8, 2.6, d + 7)
  buildStairs(g, 34, d * 0.5 + 5.0, 2.6, 8, warmStone, plinth, stone, 1)

  // Main stepped modern body with world-scale curtainwall
  masonryBox(g, facMats[1], roofMat, 0, 2.6 + (h - 2.6) * 0.5, 0, w, h - 2.6, d, 4.8, 4.2)

  // Four solid architectural stone corner anchor piers framing the recessed glass facades
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(g, stone, sx * (w * 0.5 - 3.6), 2.6 + (h - 2.0) * 0.5, sz * (d * 0.5 - 3.2), 7.8, h - 2.0, 7.0)
      box(g, warmStone, sx * (w * 0.5 - 3.6), h + 0.9, sz * (d * 0.5 - 3.2), 8.2, 0.65, 7.4)
    }
  }

  // Deep-set double-height South & North reading-hall glass atrium + rhythmic vertical stone sun-louvers!
  const atriumTex = texture(512, 256, (ctx, tw, th) => {
    const gr = ctx.createLinearGradient(0, 0, 0, th)
    if (nt) {
      gr.addColorStop(0, '#0f2448'); gr.addColorStop(0.5, '#2b4768'); gr.addColorStop(1, '#1a2f4e')
    } else {
      gr.addColorStop(0, '#1e4a7c'); gr.addColorStop(0.45, '#5992be'); gr.addColorStop(1, '#c89b6d')
    }
    ctx.fillStyle = gr; ctx.fillRect(0, 0, tw, th)
    // Interior reading floor slabs & warm bookshelf bays visible through glass!
    for (let fl = 0; fl < 4; fl++) {
      const fy = 26 + fl * 58
      ctx.fillStyle = nt ? 'rgba(255,214,122,0.52)' : 'rgba(255,244,218,0.22)'
      ctx.fillRect(14, fy + 10, tw - 28, 34)
      ctx.fillStyle = nt ? '#101d36' : '#264362'
      ctx.fillRect(0, fy, tw, 8)
    }
    ctx.fillStyle = 'rgba(220,236,250,0.42)'
    for (let gx = 0; gx < tw; gx += 32) ctx.fillRect(gx, 0, 3, th)
  })
  const atriumMat = nt
    ? new T.MeshLambertMaterial({ map: atriumTex, emissive: 0xffffff, emissiveMap: atriumTex, emissiveIntensity: 0.58 })
    : new T.MeshLambertMaterial({ map: atriumTex })

  for (const e of [-1, 1]) {
    face(g, atriumMat, 0, 15.6, e * (d * 0.5 + 0.35), 58, 22, e > 0 ? 0 : PI)
    // Vertical architectural sun-shading fins
    for (let i = -6; i <= 6; i++) {
      box(g, warmStone, i * 4.6, 15.8, e * (d * 0.5 + 1.05), 0.72, 24.4, 1.35)
    }
  }

  // Dramatic cantilevered South entrance sky-canopy & slender support columns anchored solidly on granite terrace
  box(g, navy, 0, 8.8, d * 0.5 + 4.4, 34, 1.15, 7.6)
  box(g, mat(nt ? 0x52f5ff : 0xf4efe3, nt), 0, 8.15, d * 0.5 + 4.4, 34.4, 0.22, 7.9)
  for (const cx of [-13.5, -5.2, 5.2, 13.5]) {
    cyl(g, warmStone, cx, 5.5, d * 0.5 + 4.5, 0.36, 5.8)
  }

  // Floating cantilevered "Open Book" upper roof crown + luminous rooftop glass skylight clerestory!
  box(g, warmStone, 0, h + 1.2, 0, w + 4.2, 1.7, d + 4.2)
  box(g, navy, 0, h + 2.35, 0, w + 5.0, 0.9, d + 5.0)
  box(g, stone, 0, h + 4.2, 0, 48, 3.2, 36)
  const skyLight = mat(nt ? 0x58e8ff : 0x8cc8e8, nt)
  box(g, skyLight, 0, h + 4.4, 0, 44, 2.2, 37.2)
  box(g, warmStone, 0, h + 6.1, 0, 50, 0.75, 38)
  if (nt) box(g, mat(0x52f5ff, true), 0, h + 2.86, 0, w + 5.2, 0.2, d + 5.2)

  // Prominent dual-sided Shahe Library rooftop signage
  const signBg = nt ? '#061538' : '#0b2d6b', signFg = nt ? '#52f5ff' : '#ffdf28'
  face(g, mat(sign('北京邮电大学  沙河图书馆', signFg, signBg, 768, 128), nt), 0, h + 1.2, d * 0.5 + 2.32, 26, 2.8, 0)
  face(g, mat(sign('北京邮电大学  沙河图书馆', signFg, signBg, 768, 128), nt), 0, h + 1.2, -(d * 0.5 + 2.32), 26, 2.8, PI)
}

// Landmark 4: 甲子钟亭 (-185, -74) — Octagonal Double-Eave BUPT 60th Anniversary Bronze Bell Pavilion
export function buildJiaziBell(parent, heroBoxes, nt) {
  const x = -185, z = -74, yaw = 0.35
  const stone = nt ? 0x3b4866 : 0xe7e1d4
  const plinth = nt ? 0x263148 : 0xc7c0b2
  const crimson = nt ? 0x6b2028 : 0x992b24
  const tile = nt ? 0x163472 : 0x113a78
  const gold = nt ? 0x58f2ff : 0xffd244
  const bronze = nt ? 0x765c32 : 0x9b7635
  heroBoxes.push([x, z, 17, 17, yaw])

  const g = group(parent, x, 0, z, yaw)

  // 2-tier octagonal granite terrace + 4-way entrance stone steps
  const t1 = new T.Mesh(new T.CylinderGeometry(8.2, 8.6, 0.7, 8), mat(plinth))
  t1.position.y = 0.35; t1.rotation.y = PI / 8; t1.castShadow = t1.receiveShadow = true; g.add(t1)
  const t2 = new T.Mesh(new T.CylinderGeometry(6.8, 7.1, 0.75, 8), mat(stone))
  t2.position.y = 1.08; t2.rotation.y = PI / 8; t2.castShadow = t2.receiveShadow = true; g.add(t2)

  for (let s = 0; s < 4; s++) {
    const sg = group(g, 0, 0, 0, s * PI * 0.5)
    for (let j = 0; j < 4; j++) {
      box(sg, j % 2 ? plinth : stone, 0, 0.18 + j * 0.34, 7.2 + (3 - j) * 0.45, 3.0, 0.34, 0.48)
    }
  }

  // Octagonal carved white-stone balustrade with corner lotus-cap posts (open at 4 stair entries)
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + PI / 8
    const px = cos(a) * 6.45, pz = sin(a) * 6.45
    box(g, stone, px, 2.0, pz, 0.36, 1.15, 0.36)
    orb(g, stone, px, 2.66, pz, 0.22)
    if (i % 2 === 1) {
      const aNext = ((i + 1) * tau) / 8 + PI / 8
      const nx = cos(aNext) * 6.45, nz = sin(aNext) * 6.45
      const mx = (px + nx) * 0.5, mz = (pz + nz) * 0.5
      const rLen = Math.hypot(nx - px, nz - pz)
      const yawChord = Math.atan2(-(nz - pz), nx - px)
      const rail = box(g, stone, mx, 2.18, mz, rLen, 0.16, 0.22)
      rail.rotation.y = yawChord
      const panel = box(g, plinth, mx, 1.76, mz, rLen - 0.3, 0.52, 0.14)
      panel.rotation.y = yawChord
    }
  }

  // 8 crimson lacquered pavilion columns on stone drum plinths + ornamental upper tie beams
  const colR = 4.6
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + PI / 8
    const cx = cos(a) * colR, cz = sin(a) * colR
    cyl(g, plinth, cx, 1.68, cz, 0.46, 0.46)
    cyl(g, crimson, cx, 5.25, cz, 0.28, 6.9)
    // Bracket collar at column head
    box(g, gold, cx, 8.55, cz, 0.72, 0.28, 0.72)
    // Upper ring lintel beam connecting adjacent columns
    const aN = ((i + 1) * tau) / 8 + PI / 8
    const nx = cos(aN) * colR, nz = sin(aN) * colR
    const bx = (cx + nx) * 0.5, bz = (cz + nz) * 0.5
    const bLen = Math.hypot(nx - cx, nz - cz)
    const yawBeam = Math.atan2(-(nz - cz), nx - cx)
    const beam = box(g, crimson, bx, 8.35, bz, bLen, 0.58, 0.36)
    beam.rotation.y = yawBeam
    const trim = box(g, gold, bx, 8.02, bz, bLen, 0.14, 0.40)
    trim.rotation.y = yawBeam
  }

  // Double-tier octagonal Chinese blue-glazed pavilion roofs + 8 ridge ribs + gilded finial spire!
  const lowerRoof = new T.Mesh(new T.ConeGeometry(7.2, 2.45, 8), mat(tile))
  lowerRoof.position.y = 9.95; lowerRoof.rotation.y = PI / 8; lowerRoof.castShadow = true; g.add(lowerRoof)
  const collar = new T.Mesh(new T.CylinderGeometry(3.45, 3.65, 1.35, 8), mat(crimson))
  collar.position.y = 11.45; collar.rotation.y = PI / 8; g.add(collar)
  const upperRoof = new T.Mesh(new T.ConeGeometry(5.1, 3.05, 8), mat(tile))
  upperRoof.position.y = 13.45; upperRoof.rotation.y = PI / 8; upperRoof.castShadow = true; g.add(upperRoof)
  // 8 golden ridge ribs radiating down both tiers
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8 + PI / 8
    const rib1 = box(g, gold, cos(a) * 3.55, 9.95, sin(a) * 3.55, 7.2, 0.16, 0.16)
    rib1.rotation.set(0, -a, -0.33, 'YXZ')
    const rib2 = box(g, gold, cos(a) * 2.5, 13.45, sin(a) * 2.5, 5.2, 0.16, 0.16)
    rib2.rotation.set(0, -a, -0.54, 'YXZ')
  }
  // Gilded roof treasure finial
  cyl(g, gold, 0, 15.25, 0, 0.42, 0.55)
  orb(g, mat(gold, nt), 0, 15.85, 0, 0.48)
  cyl(g, gold, 0, 16.55, 0, 0.12, 1.1)

  // Sculpted LatheGeometry Cast-Bronze Jiazi Bell (true curved Chinese bell silhouette + dragon crown + striker beam!)
  const bellProfile = [
    new T.Vector2(1.58, 0.00), new T.Vector2(1.52, 0.25), new T.Vector2(1.30, 0.72),
    new T.Vector2(1.16, 1.48), new T.Vector2(1.06, 2.25), new T.Vector2(0.84, 2.75),
    new T.Vector2(0.42, 2.96), new T.Vector2(0.01, 3.02)
  ]
  const bellGeo = new T.LatheGeometry(bellProfile, 24)
  const bellMat = new T.MeshPhongMaterial({
    color: bronze, specular: 0xffdf88, shininess: 48,
    emissive: nt ? 0x422a08 : 0x000000, emissiveIntensity: nt ? 0.85 : 0
  })
  const bellMesh = new T.Mesh(bellGeo, bellMat)
  bellMesh.position.y = 3.55; bellMesh.castShadow = true; g.add(bellMesh)
  // Golden decorative inscription bands & suspension dragon loop
  for (const [ry, rr] of [[3.88, 1.48], [4.95, 1.19], [5.85, 1.07]]) {
    const ring = new T.Mesh(new T.TorusGeometry(rr, 0.06, 8, 24), mat(gold, nt))
    ring.rotation.x = PI * 0.5; ring.position.y = ry; g.add(ring)
  }
  const hook = new T.Mesh(new T.TorusGeometry(0.42, 0.12, 8, 16, PI), bellMat)
  hook.position.set(0, 6.52, 0); g.add(hook)
  box(g, crimson, 0, 7.15, 0, 9.0, 0.48, 0.44) // Overhead bell-hanging crossbeam
  cyl(g, gold, 0, 6.9, 0, 0.14, 0.8)
  // Suspended wooden bell striker ram on the side
  const ram = cyl(g, 0x6b3a22, 0, 4.15, 2.65, 0.16, 2.6)
  ram.rotation.x = PI * 0.5
  // Pavilion plaque
  const signBg = nt ? '#061538' : '#0b2d6b', signFg = nt ? '#52f5ff' : '#ffdf28'
  face(g, mat(sign('甲  子  钟', signFg, signBg, 384, 96), nt), 0, 8.45, 4.82, 4.6, 1.02, 0)
  if (nt) {
    // Warm golden uplight positioned outside bell skirt so outward-facing bronze walls & crimson columns glow richly!
    const bellLight = new T.PointLight(0xffcf6a, 36, 24, 1.5)
    bellLight.position.set(0, 3.6, 3.2)
    g.add(bellLight)
  }
  return { bellMesh, ram }
}

// Landmark 5: 毛主席像中心花园广场 (-107, 63) — West Gate central axis ceremonial landmark (v1.4)
export function buildMaoPlaza(parent, heroBoxes, nt) {
  const x = -107, z = 63
  const stone = nt ? 0x3b4866 : 0xe9e3d6
  const cream = nt ? 0x4b5878 : 0xf6f2e8
  const plinth = nt ? 0x263148 : 0xc5bfb2
  const crimson = nt ? 0x6c1d22 : 0xa82520
  const gold = nt ? 0x52f5ff : 0xf5cc3c
  const marble = nt ? 0xcad8ee : 0xfaf8f2
  heroBoxes.push([x, z, 28, 20, 0])

  floor(parent, nt ? 0x263147 : 0xdcd6c8, x, 0.03, z, 32, 22)
  const g = group(parent, x, 0, z, PI)

  // Ceremonial crimson carpet approach & stepped 2-tier marble terrace
  box(g, crimson, 0, 0.07, 6.2, 5.2, 0.06, 8.6)
  box(g, plinth, 0, 0.35, 0, 12.6, 0.70, 11.4)
  box(g, stone, 0, 0.88, 0, 9.6, 0.42, 8.8)
  // Front 4 ceremonial granite steps
  for (let j = 0; j < 4; j++) {
    box(g, j % 2 ? plinth : cream, 0, 0.14 + j * 0.24, 5.8 + (3 - j) * 0.42, 5.8, 0.24, 0.44)
  }
  // Low carved balustrade posts framing the monument terrace
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(g, cream, sx * 5.8, 1.02, sz * 5.2, 0.48, 1.05, 0.48)
      orb(g, gold, sx * 5.8, 1.62, sz * 5.2, 0.20)
    }
    // Symmetrical floral parterre beds with clipped evergreen hedge & autumn gold blossoms
    const fx = sx * 9.8
    box(g, plinth, fx, 0.36, 0, 5.8, 0.72, 12.4)
    box(g, nt ? 0x16422c : 0x2f7d3a, fx, 0.82, 0, 4.8, 0.44, 11.2)
    for (let k = -3; k <= 3; k += 2) {
      orb(g, nt ? 0x42f5ff : 0xf8c828, fx, 1.12, k * 1.4, 0.48, 0.24, 0.48)
    }
  }

  // Grand crimson granite pedestal with relief stone bands & golden plaque
  box(g, crimson, 0, 2.75, 0, 4.4, 3.4, 4.4)
  box(g, cream, 0, 1.24, 0, 5.0, 0.36, 5.0)
  box(g, cream, 0, 4.55, 0, 4.9, 0.38, 4.9)
  box(g, mat(gold, nt), 0, 4.22, 0, 4.55, 0.14, 4.55)

  // Sculpted white-marble full-figure statue silhouette (long overcoat, shoulders, raised greeting arm, sculpted head)
  const coatGeo = new T.CylinderGeometry(0.62, 0.96, 3.25, 12)
  const coat = new T.Mesh(coatGeo, mat(marble))
  coat.position.set(0, 6.38, 0); coat.castShadow = true; g.add(coat)
  box(g, marble, 0, 7.65, 0, 1.56, 0.86, 0.92, 0.24)
  // Raised right greeting arm & composed left arm holding coat lapel
  const armR = cyl(g, marble, 0.88, 8.28, 0.28, 0.22, 1.38)
  armR.rotation.set(-0.36, 0, -0.42)
  orb(g, marble, 1.15, 8.92, 0.50, 0.22)
  const armL = cyl(g, marble, -0.76, 7.25, 0.16, 0.22, 1.12)
  armL.rotation.set(0.22, 0, 0.18)
  cyl(g, marble, 0, 8.25, 0, 0.28, 0.45)
  orb(g, marble, 0, 8.88, 0.04, 0.56, 0.64, 0.58)

  face(g, mat(sign('毛主席像广场', nt ? '#52f5ff' : '#ffdf28', nt ? '#0c183a' : '#8c1e1a', 384, 96), nt), 0, 2.85, 2.24, 3.85, 0.96, 0)
  if (nt) {
    const uplight = new T.PointLight(0xffe096, 26, 22, 1.5)
    uplight.position.set(0, 4.8, 3.4)
    g.add(uplight)
  }
}

// Landmark 6: 沙河校区南门 (264, 214) — 5-Bay Modern Chinese Ceremonial Campus South Gate (v1.4)
export function buildShaheSouthGate(parent, heroBoxes, nt) {
  const x = 264, z = 214, yaw = 0.32
  const navy = nt ? 0x102a6c : 0x0b2d6b
  const tile = nt ? 0x18397a : 0x143d7d
  const stone = nt ? 0x3b4866 : 0xe8e2d5
  const plinth = nt ? 0x263148 : 0xc0b9ac
  const gold = nt ? 0x52f5ff : 0xffdf28
  heroBoxes.push([x, z, 42, 8, yaw])

  const g = group(parent, x, 0, z, yaw)
  for (const e of [-1, 1]) {
    // Primary monumental fluted piers (±14.5m) & flanking pedestrian piers (±20.5m)
    box(g, plinth, e * 14.5, 0.7, 0, 4.6, 1.4, 4.0)
    box(g, stone, e * 14.5, 5.8, 0, 3.4, 9.6, 3.0)
    box(g, navy, e * 14.5, 11.1, 0, 4.2, 1.0, 3.8)
    box(g, mat(gold, nt), e * 14.5, 11.72, 0, 3.8, 0.24, 3.4)
    for (const s of [-1, 1]) box(g, navy, e * 14.5 + s * 1.3, 5.8, 0, 0.32, 7.6, 3.2)

    box(g, plinth, e * 20.4, 0.55, 0, 3.0, 1.1, 2.8)
    box(g, stone, e * 20.4, 4.2, 0, 2.2, 7.2, 2.2)
    box(g, navy, e * 17.5, 7.4, 0, 6.4, 1.3, 2.0)
    buildHippedRoof(g, 7.2, 3.6, 1.45, 8.05, tile, gold, e * 17.5, 0)
  }

  // Grand central crossbeam, bracket rhythm & tiered modern Chinese eave crown
  box(g, navy, 0, 9.8, 0, 32.8, 2.9, 2.6)
  box(g, mat(gold, nt), 0, 8.22, 0, 33.2, 0.26, 2.75)
  box(g, stone, 0, 11.4, 0, 33.8, 0.36, 2.9)
  for (let i = -11; i <= 11; i++) box(g, stone, i * 1.36, 11.76, 0, 0.38, 0.42, 3.1)
  buildHippedRoof(g, 24.5, 4.8, 2.6, 12.0, tile, gold)

  const signBg = nt ? '#061538' : '#0b2d6b', signFg = nt ? '#7cf7ff' : '#ffffff'
  for (const e of [-1, 1]) {
    face(g, mat(sign('北京邮电大学 沙河校区', signFg, signBg, 768, 128), nt), 0, 9.9, e * 1.38, 23.8, 2.25, e > 0 ? 0 : PI)
  }
}

// Landmark 7: 教三楼 (-139, 134) — Iconic Jiao-3 Heritage Brick Teaching Building along Ginkgo Avenue (v1.6)
export function buildJiaoSan(parent, facMats, roofMat, heroBoxes, nt) {
  const x = -139, z = 134, w = 110, d = 36, h = 24
  const stone = nt ? 0x3b4866 : 0xf0eadc
  const cream = nt ? 0x4b5878 : 0xf7f2e6
  const plinth = nt ? 0x263148 : 0xc1bbb0
  const roofCol = nt ? 0x1e2c48 : 0x6c3229
  heroBoxes.push([x, z, w + 2, d + 4, 0])

  const g = group(parent, x, 0, z, 0)
  box(g, plinth, 0, 0.9, 0, w + 1.8, 1.8, d + 1.8)
  masonryBox(g, facMats[0], roofMat, 0, 1.8 + (h - 1.8) * 0.5, 0, w, h - 1.8, d, 4.6, 4.1)

  // Symmetrical projecting East/West wings with pitched hipped roofs
  for (const e of [-1, 1]) {
    const wx = e * (w * 0.5 - 9)
    masonryBox(g, facMats[0], roofMat, wx, 1.8 + (h - 1.0) * 0.5, -0.5, 18, h - 1.0, d + 1.4, 4.6, 4.1)
    buildHippedRoof(g, 19.2, d + 2.6, 3.4, h + 0.9, roofCol, cream, wx, -0.5)
  }
  for (const yBand of [2.0, 10.0, 17.6, h + 0.2]) box(g, cream, 0, yBand, 0, w + 1.2, yBand > h ? 0.78 : 0.44, d + 1.2)
  for (let px = -42; px <= 42; px += 7) {
    if (Math.abs(px) < 13) continue
    for (const e of [-1, 1]) box(g, stone, px, h * 0.52, e * (d * 0.5 + 0.2), 0.72, h - 2.2, 0.48)
  }

  // Grand North Colonnade Portico facing Jiao-3 Ginkgo Avenue (-Z) — strictly within local z >= -21.0!
  const pZ = -d * 0.5
  box(g, plinth, 0, 0.9, pZ - 1.4, 25, 1.8, 2.8)
  for (let j = 0; j < 4; j++) box(g, j % 2 ? plinth : cream, 0, 0.22 + j * 0.4, pZ - 2.6 + j * 0.32, 21, 0.4, 0.36)
  for (let i = -3; i <= 3; i++) {
    const cx = i * 3.55
    box(g, cream, cx, 2.2, pZ - 2.0, 1.1, 0.7, 1.1)
    cyl(g, stone, cx, 6.4, pZ - 2.0, 0.44, 7.8)
    box(g, cream, cx, 10.5, pZ - 2.0, 1.18, 0.48, 1.18)
  }
  box(g, cream, 0, 11.1, pZ - 1.3, 25.4, 1.1, 3.0)
  buildHippedRoof(g, w - 34, d + 1.6, 3.8, h + 0.5, roofCol, cream)
  const signBg = nt ? '#061538' : '#0b2d6b', signFg = nt ? '#52f5ff' : '#ffefaa'
  face(g, mat(sign('北京邮电大学  教 三 楼', signFg, signBg, 640, 112), nt), 0, 11.2, pZ - 2.86, 15.2, 2.2, PI)
  if (nt) box(g, mat(0xffdf7a, true), 0, h + 0.62, 0, w + 1.4, 0.16, d + 1.4)
}

// Landmark 8: 未来学习大楼 / 原老图书馆 (25, 34) — Modern Finned Glass Academic Tower (v1.6)
export function buildFutureLibrary(parent, facMats, roofMat, heroBoxes, nt) {
  const x = 25, z = 34, w = 46, d = 60, h = 26
  const navy = nt ? 0x102b6c : 0x0b2d6b
  const stone = nt ? 0x3b4866 : 0xede7da
  const cream = nt ? 0x4b5878 : 0xf6f1e6
  const plinth = nt ? 0x263148 : 0xc0bab0
  heroBoxes.push([x, z, w + 2, d + 2, 0])

  const g = group(parent, x, 0, z, 0)
  box(g, plinth, 0, 1.0, 0, w + 2.0, 2.0, d + 2.0)
  masonryBox(g, facMats[1], roofMat, 0, 2.0 + (h - 2.0) * 0.5, 0, w, h - 2.0, d, 4.6, 4.1)

  // Architectural stone corner piers + full-height rhythmic vertical sun-shading fins
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(g, stone, sx * (w * 0.5 - 2.2), h * 0.5 + 1, sz * (d * 0.5 - 2.2), 4.8, h - 1.5, 4.8)
  }
  for (let i = -3; i <= 3; i++) {
    box(g, cream, i * 5.4, h * 0.5 + 0.8, d * 0.5 + 0.55, 0.82, h - 2.4, 1.1)
    box(g, cream, i * 5.4, h * 0.5 + 0.8, -(d * 0.5 + 0.55), 0.82, h - 2.4, 1.1)
  }
  for (let i = -4; i <= 4; i++) {
    box(g, cream, -(w * 0.5 + 0.55), h * 0.5 + 0.8, i * 5.6, 1.1, h - 2.4, 0.82)
  }
  // West fountain-facing glass entrance sky-canopy
  box(g, navy, -(w * 0.5 + 1.4), 7.8, 0, 3.0, 0.85, 22)
  // Cantilevered upper cornice + glass clerestory skylight crown
  box(g, cream, 0, h + 0.6, 0, w + 2.4, 1.2, d + 2.4)
  box(g, navy, 0, h + 1.5, 0, w + 2.8, 0.75, d + 2.8)
  box(g, stone, 0, h + 3.4, 0, 32, 3.2, 42)
  box(g, mat(nt ? 0x52f5ff : 0x8cc8e8, nt), 0, h + 3.5, 0, 33.2, 2.1, 38)
  box(g, cream, 0, h + 5.2, 0, 34, 0.65, 44)

  const signBg = nt ? '#061538' : '#0b2d6b', signFg = nt ? '#52f5ff' : '#ffdf28'
  face(g, mat(sign('未来学习大楼 / 图书馆', signFg, signBg, 640, 120), nt), 0, 12.2, d * 0.5 + 1.25, 17.5, 2.4, 0)
  face(g, mat(sign('未来学习大楼 / 图书馆', signFg, signBg, 640, 120), nt), -(w * 0.5 + 1.25), 12.2, 0, 17.5, 2.4, -PI / 2)
  if (nt) box(g, mat(0x52f5ff, true), 0, h + 1.95, 0, w + 3.0, 0.18, d + 3.0)
}

// Landmark 9: 北邮体育馆 (158, -40) — Multi-Ribbed Arched Steel Barrel-Vault Arena (v1.6)
export function buildBuptGym(parent, facMats, roofMat, heroBoxes, nt) {
  const x = 158, z = -40, w = 88, d = 58, h = 16
  const navy = nt ? 0x102b6c : 0x0b2d6b
  const steel = nt ? 0x3a547a : 0xd6e1ed
  const ribCol = nt ? 0x52f5ff : 0xf2f6fa
  const plinth = nt ? 0x263148 : 0xbcb8ae
  heroBoxes.push([x, z, w + 2, d + 2, 0])

  const g = group(parent, x, 0, z, 0)
  box(g, plinth, 0, 0.8, 0, w + 2.4, 1.6, d + 2.4)
  masonryBox(g, facMats[1], roofMat, 0, 1.6 + (h - 1.6) * 0.5, 0, w, h - 1.6, d, 4.8, 4.2)
  box(g, navy, 0, h + 0.35, 0, w + 1.6, 0.75, d + 1.6)

  // True semi-cylindrical vaulted arena roof shell
  const vaultGeo = new T.CylinderGeometry(d * 0.5, d * 0.5, w, 24, 1, false, 0, PI)
  vaultGeo.rotateZ(PI / 2)
  const vault = new T.Mesh(vaultGeo, new T.MeshPhongMaterial({ color: steel, specular: 0x88aacc, shininess: 55 }))
  vault.scale.set(1, 0.44, 1)
  vault.position.set(0, h + 0.5, 0)
  vault.castShadow = vault.receiveShadow = true
  g.add(vault)

  // 9 exterior raised architectural steel arch ribs spanning across the arena roof!
  const ribGeo = new T.TorusGeometry(d * 0.506, 0.42, 8, 28, PI)
  ribGeo.rotateY(PI / 2)
  const ribMat = nt ? mat(ribCol, true) : new T.MeshPhongMaterial({ color: ribCol, specular: 0xffffff, shininess: 70 })
  for (let i = -4; i <= 4; i++) {
    const rib = new T.Mesh(ribGeo, ribMat)
    rib.scale.set(1, 0.44, 1)
    rib.position.set(i * 10.2, h + 0.55, 0)
    g.add(rib)
  }
  // West entrance canopy & glowing stadium signage
  box(g, navy, -(w * 0.5 + 1.4), 6.2, 0, 2.8, 0.9, 20)
  const signBg = nt ? '#061538' : '#0b2d6b', signFg = nt ? '#52f5ff' : '#ffffff'
  face(g, mat(sign('北京邮电大学  体育馆', signFg, signBg, 640, 112), nt), -(w * 0.5 + 0.65), 11.4, 0, 18.5, 2.9, -PI / 2)
}
