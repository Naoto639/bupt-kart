import { T, PI, tau, cos, sin, hypot, group, box, cyl, orb, face, mat, sign, random as R } from '../core/engine'

// === Living BUPT Campus Props, Cheering Spectators & Stadium Runners (v1.4) ===
// Uses shared InstancedMesh batches so adding rich campus life costs only a handful of draw calls
// and strictly respects the track clearance corridor (zero road obstructions!).
export function buildCampusLife(parent, course, add, inLake, nt) {
  const { at, width: W, length: L, campus, pts } = course
  const sh = campus === 1

  const clearOfRoad = (x, z, pad = 2.8) =>
    !inLake(x, z) && !pts.some((pt, k) => k % 4 === 0 && hypot(pt.x - x, pt.z - z) < W + pad)

  // 1. Iconic China Post / BUPT Mailboxes near key campus hubs (red/green classic postal pillar boxes!)
  const mailSpots = !sh
    ? [[-228, 34], [-118, 52], [-44, -26], [-28, 28], [-64, -100]]
    : [[-174, -64], [148, -220], [22, -194], [250, 198]]
  for (const [mx, mz] of mailSpots) {
    if (!clearOfRoad(mx, mz, 2.4)) continue
    add('pole', nt ? 0x165e3a : 0x127842, mx, 0.72, mz, 0.30, 1.44, 0.30)
    add('box', nt ? 0x26b868 : 0x1a9652, mx, 1.48, mz, 0.68, 0.16, 0.68)
    add('box', 0xffdf28, mx, 1.06, mz, 0.62, 0.12, 0.62, 0, 0, 0, !nt)
  }

  // 2. Shared Campus Bike Parking Bays (Qingju cyan, Meituan yellow, Hello blue racks near canteens/dorms!)
  const bikeBays = !sh
    ? [[-62, -96, 0], [-42, -212, 0.2], [68, -252, 0], [-128, 110, 0]]
    : [[-168, -88, 0.3], [145, -214, 0.12], [62, -62, 0.3], [16, -224, 0.32]]
  const bikeCols = [0x14b8d4, 0xffd100, 0x1e78ff]
  for (const [bx, bz, ba] of bikeBays) {
    if (!clearOfRoad(bx, bz, 3.2)) continue
    for (let i = 0; i < 6; i++) {
      const ox = (i - 2.5) * 1.15
      const px = bx + cos(ba) * ox, pz = bz - sin(ba) * ox
      if (!clearOfRoad(px, pz, 2.2)) continue
      const col = bikeCols[i % 3]
      add('box', col, px, 0.56, pz, 0.22, 0.52, 1.35, ba)
      add('box', 0x222834, px, 0.28, pz, 0.16, 0.44, 1.48, ba)
    }
  }

  // 3. Campus Club Fair Tents ("百团大战" colorful peaked gazebos in open squares!)
  const tentSpots = !sh
    ? [[-96, 74, 0x1254c4], [-118, 74, 0xe83b44], [-38, 52, 0xf2b718]]
    : [[-12, -212, 0x1254c4], [26, -206, 0xf2b718], [156, -204, 0x0ea6a6]]
  for (const [tx, tz, tCol] of tentSpots) {
    if (!clearOfRoad(tx, tz, 3.6)) continue
    for (const sx of [-1.4, 1.4]) for (const sz of [-1.4, 1.4]) {
      add('pole', 0xd8e0ea, tx + sx, 1.25, tz + sz, 0.06, 2.5, 0.06)
    }
    add('box', tCol, tx, 2.58, tz, 3.2, 0.36, 3.2, 0, 0, 0, !nt)
    add('leaf', tCol, tx, 3.25, tz, 2.35, 1.05, 2.35, PI / 4, 0, 0, !nt)
  }

  // 4. Cheering Campus Spectators (InstancedMesh with lively wave/hop animation!)
  const specSpots = []
  // Start/Finish gate cheering crowd on both flanks
  for (let s = -14; s <= 18; s += 3.2) {
    for (const side of [-1, 1]) {
      const v = at(s, side * (W + 3.2 + (Math.abs(s) % 2) * 0.6))
      if (clearOfRoad(v.x, v.z, 2.5)) specSpots.push({ x: v.x, y: v.y, z: v.z, yaw: v.angle + (side > 0 ? -PI / 2 : PI / 2), ph: R() * tau })
    }
  }
  // Key landmark crowds (Mao Plaza / Jiao-1 / Shahe Library / Jiazi Bell)
  const clusterZones = !sh
    ? [[118, 142, 1], [218, 244, -1], [1005, 1030, 1], [1295, 1325, -1]]
    : [[24, 52, -1], [248, 276, 1], [520, 550, -1], [1148, 1176, 1]]
  for (const [s0, s1, side] of clusterZones) {
    for (let s = s0; s <= s1; s += 4.2) {
      const v = at(s, side * (W + 3.4))
      if (clearOfRoad(v.x, v.z, 2.6)) specSpots.push({ x: v.x, y: v.y, z: v.z, yaw: v.angle + (side > 0 ? -PI / 2 : PI / 2), ph: R() * tau })
    }
  }

  const jacketCols = [0x1254c4, 0xffd128, 0xe83b4e, 0x26c4b0, 0xf2f6ff, 0xff7b28]
  const bodyGeo = new T.BoxGeometry(0.46, 0.84, 0.28)
  const headGeo = new T.SphereGeometry(0.21, 8, 6)
  const flagGeo = new T.BoxGeometry(0.10, 0.56, 0.34)
  const specMat = new T.MeshLambertMaterial({ color: 0xffffff })
  const headMat = new T.MeshLambertMaterial({ color: 0xffd6b8 })
  const flagMat = nt ? new T.MeshBasicMaterial({ color: 0x38f2ff }) : new T.MeshLambertMaterial({ color: 0xffdf28 })

  const count = specSpots.length
  const bodies = count ? new T.InstancedMesh(bodyGeo, specMat, count) : null
  const heads = count ? new T.InstancedMesh(headGeo, headMat, count) : null
  const flags = count ? new T.InstancedMesh(flagGeo, flagMat, count) : null
  if (count) {
    for (let i = 0; i < count; i++) {
      bodies.setColorAt(i, new T.Color(jacketCols[i % jacketCols.length]))
    }
    bodies.instanceColor.needsUpdate = true
    parent.add(bodies, heads, flags)
  }

  // 5. Animated Stadium Track Runners (tiny live joggers on the red athletics oval!)
  const runnerCount = 8
  const runners = new T.InstancedMesh(new T.CylinderGeometry(0.22, 0.24, 1.35, 6), specMat, runnerCount)
  for (let i = 0; i < runnerCount; i++) {
    runners.setColorAt(i, new T.Color(jacketCols[(i + 2) % jacketCols.length]))
  }
  runners.instanceColor.needsUpdate = true
  parent.add(runners)

  const oval = !sh
    ? { cx: 174, cz: 107, rx: 32, rz: 62, rot: 0 }
    : { cx: -311, cz: -163, rx: 40, rz: 74, rot: 0.34 }

  const dummy = new T.Object3D()

  function update(t) {
    if (count) {
      for (let i = 0; i < count; i++) {
        const sp = specSpots[i]
        const hop = Math.max(0, sin(t * 5.2 + sp.ph)) * 0.24
        dummy.position.set(sp.x, sp.y + 0.68 + hop, sp.z)
        dummy.rotation.set(0, sp.yaw, 0)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        bodies.setMatrixAt(i, dummy.matrix)

        dummy.position.set(sp.x, sp.y + 1.32 + hop, sp.z)
        dummy.updateMatrix()
        heads.setMatrixAt(i, dummy.matrix)

        const wave = sin(t * 8.5 + sp.ph) * 0.45
        dummy.position.set(sp.x + cos(sp.yaw) * 0.32, sp.y + 1.24 + hop, sp.z - sin(sp.yaw) * 0.32)
        dummy.rotation.set(0, sp.yaw, wave)
        dummy.updateMatrix()
        flags.setMatrixAt(i, dummy.matrix)
      }
      bodies.instanceMatrix.needsUpdate = true
      heads.instanceMatrix.needsUpdate = true
      flags.instanceMatrix.needsUpdate = true
    }

    const cr = cos(oval.rot), sr = sin(oval.rot)
    for (let i = 0; i < runnerCount; i++) {
      const a = t * (0.28 + (i % 3) * 0.05) + (i * tau) / runnerCount
      const lx = cos(a) * (oval.rx - (i % 3) * 1.4)
      const lz = sin(a) * (oval.rz - (i % 3) * 1.4)
      const wx = oval.cx + lx * cr - lz * sr
      const wz = oval.cz + lx * sr + lz * cr
      dummy.position.set(wx, 0.72 + Math.abs(sin(t * 9 + i)) * 0.14, wz)
      dummy.rotation.set(0, -a - oval.rot, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      runners.setMatrixAt(i, dummy.matrix)
    }
    runners.instanceMatrix.needsUpdate = true
  }

  update(0)
  return { count, update }
}
