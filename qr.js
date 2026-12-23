// Zero-dependency ISO/IEC 18004 QR Code Version 3-L (29x29) encoder for Shahe Scannable QR Plaza!
// Supports up to 53 UTF-8 bytes in Byte Mode with standard GF(256) Reed-Solomon (15 EC codewords).

const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]
}

function gfMul(a, b) {
  return a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0
}

function rsGenerator(deg) {
  let poly = [1]
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0)
    const root = GF_EXP[i]
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j]
      next[j + 1] ^= gfMul(poly[j], root)
    }
    poly = next
  }
  return poly
}

function rsEncode(data, ecCount) {
  const gen = rsGenerator(ecCount)
  const rem = new Uint8Array(ecCount)
  for (const b of data) {
    const factor = b ^ rem[0]
    for (let i = 0; i < ecCount - 1; i++) rem[i] = rem[i + 1]
    rem[ecCount - 1] = 0
    if (factor) {
      for (let i = 0; i < ecCount; i++) rem[i] ^= gfMul(gen[i + 1], factor)
    }
  }
  return rem
}

// BCH(15,5) format bits for EC level L (01) and mask 0..7, XORed with 0x5412
function formatBits(mask) {
  const data = (1 << 3) | (mask & 7) // Level L = 01
  let d = data << 10
  const g = 0x537
  for (let i = 14; i >= 10; i--) {
    if (d & (1 << i)) d ^= g << (i - 10)
  }
  return ((data << 10) | d) ^ 0x5412
}

export function encodeQr(text) {
  const bytes = Array.from(new TextEncoder().encode(String(text))).slice(0, 53)
  const size = 29 // Version 3
  const dataCap = 55 // Version 3-L data codewords
  const ecCount = 15 // Version 3-L EC codewords (1 block)

  // Bitstream: Mode 0100 (Byte) + 8-bit length + bytes + terminator + pad to byte + 0xEC/0x11
  const bits = []
  const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >> i) & 1) }
  push(0b0100, 4)
  push(bytes.length, 8)
  for (const b of bytes) push(b, 8)
  const maxBits = dataCap * 8
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0)
  while (bits.length % 8) bits.push(0)

  const codewords = []
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]
    codewords.push(v)
  }
  for (let p = 0; codewords.length < dataCap; p++) codewords.push(p % 2 ? 0x11 : 0xec)
  const ec = rsEncode(codewords, ecCount)
  const all = [...codewords, ...ec]

  // Build function-pattern skeleton (0 = free, 1 = reserved light, 2 = reserved dark)
  const grid = Array.from({ length: size }, () => new Int8Array(size))
  const setRes = (r, c, dark) => { if (r >= 0 && r < size && c >= 0 && c < size) grid[r][c] = dark ? 2 : 1 }

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const dark = inBox && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
        setRes(r0 + dr, c0 + dc, dark)
      }
    }
  }
  drawFinder(0, 0)
  drawFinder(0, size - 7)
  drawFinder(size - 7, 0)

  // Version 3 single alignment pattern centered at (22, 22)
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1
      setRes(22 + dr, 22 + dc, dark)
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setRes(6, i, i % 2 === 0)
    setRes(i, 6, i % 2 === 0)
  }
  // Reserve format info strips + fixed dark module at (size - 8, 8)
  for (let i = 0; i < 9; i++) {
    if (grid[8][i] === 0) setRes(8, i, false)
    if (grid[i][8] === 0) setRes(i, 8, false)
  }
  for (let i = 0; i < 8; i++) {
    setRes(8, size - 1 - i, false)
    setRes(size - 1 - i, 8, false)
  }
  setRes(size - 8, 8, true)

  // Place data + EC bits in standard upward/downward 2-column zigzag
  const mask = 0 // Mask 0: (r + c) % 2 === 0
  const mod = Array.from({ length: size }, (_, r) => Uint8Array.from(grid[r], v => (v === 2 ? 1 : 0)))
  let bitIdx = 0
  const totalBits = all.length * 8
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col--
    const upward = ((size - 1 - col) >> 1) % 2 === 0
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx
        if (grid[r][c] !== 0) continue
        const bit = bitIdx < totalBits ? (all[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1 : 0
        bitIdx++
        mod[r][c] = bit ^ (((r + c) & 1) === 0 ? 1 : 0)
      }
    }
  }

  // Write format info bits around both finder regions
  const fmt = formatBits(mask)
  const fb = i => (fmt >> i) & 1
  const c1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]
  const c2 = [[size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8], [size - 5, 8], [size - 6, 8], [size - 7, 8], [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1]]
  for (let i = 0; i < 15; i++) {
    const bit = fb(14 - i)
    mod[c1[i][0]][c1[i][1]] = bit
    mod[c2[i][0]][c2[i][1]] = bit
  }

  return { size, modules: mod }
}
