// The garden's ground and 12-slice endless polygon layout centered at (0, 0).
// Every slice is STRICTLY ONE flower species with ALL of its colour shades grouped together
// and ZERO other flowers mixed in.
//
// The 12 pure endless 30° slices:
//   0: roses       — Roses       (ALL red, crimson, pink, blush & ivory roses)
//   1: sunflowers  — Sunflowers  (ALL golden, amber & lemon sunflowers)
//   2: lilies      — Lilies      (ALL white, pearl, pink, stargazer & coral lilies)
//   3: tulips      — Tulips      (ALL red, pink, yellow, white & violet tulips)
//   4: lavender    — Lavender    (ALL lilac, royal purple & violet-blue lavender)
//   5: poppies     — Poppies     (ALL scarlet, crimson, coral & peach poppies)
//   6: cosmos      — Cosmos      (ALL pink, magenta, white & soft lavender cosmos)
//   7: marigolds   — Marigolds   (ALL tangerine, saffron orange & golden marigolds)
//   8: daisies     — Daisies     (ALL crisp white & sunny golden-centered daisies)
//   9: cornflowers — Cornflowers (ALL royal blue, sky blue & indigo cornflowers)
//  10: iris        — Irises      (ALL deep violet, lavender-purple & gold irises)
//  11: meadow      — Meadow      (ALL tiny pastel meadow wildflowers)
import * as THREE from 'three'

export function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hash2(x, y) {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return h - Math.floor(h)
}
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y)
  const xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
export function fbm(x, y, oct = 3) {
  let s = 0, a = 0.5, f = 1
  for (let i = 0; i < oct; i++) {
    s += a * noise2(x * f, y * f)
    f *= 2.03
    a *= 0.5
  }
  return s
}

/** central plaza & 12-slice endless polygon geometry */
export const SLICE_COUNT = 12
export const PLAZA = { x: 0, z: 0, r: 6.4 }
export const SECTOR = (Math.PI * 2) / SLICE_COUNT // 30° per pure flower field
export const HEX_R = 29 // vertex radius of the inner 12-sided ring walkway
export const RAY_HALF = 0.85 // half-width of each radial stone walkway
export const RING_HALF = 0.95 // half-width of the inner ring walkway
export const DETAIL_BAND = 33 // radius filled with dense real 3D flowers
export const NEAR = { z0: -34, z1: 34 }

/** ordered list of the 12 pure single-species endless flower fields */
export const GARDEN_DEFS = [
  {
    id: 'roses',
    label: 'Roses',
    short: 'Roses',
    subtitle: 'All red, pink & ivory roses',
    color: '#d91c46',
    ground: '#262818',
    horizon: '#d12c56',
    species: 'rose',
    tints: ['#7a0b1d', '#a8122b', '#cf1838', '#e63a64', '#f278a4', '#ffbad2', '#fff0f4'],
  },
  {
    id: 'sunflowers',
    label: 'Sunflowers',
    short: 'Sunflowers',
    subtitle: 'Golden sunflowers only',
    color: '#f5b81d',
    ground: '#344716',
    horizon: '#f0b618',
    species: 'sunflower',
    tints: ['#ffc21a', '#ffae00', '#ffd84d', '#f2a400', '#ffe169'],
  },
  {
    id: 'lilies',
    label: 'Lilies',
    short: 'Lilies',
    subtitle: 'White, pink & coral lilies',
    color: '#f38ec0',
    ground: '#1f4228',
    horizon: '#f0a6cb',
    species: 'lily',
    tints: ['#ffffff', '#fcf9f2', '#f7b2d0', '#e6639e', '#ffbedb', '#ffbc9a', '#fff1c4'],
  },
  {
    id: 'tulips',
    label: 'Tulips',
    short: 'Tulips',
    subtitle: 'All colour tulips only',
    color: '#f05a7a',
    ground: '#24451b',
    horizon: '#e85b84',
    species: 'tulip',
    tints: ['#e02e4b', '#ff6488', '#ff9ec0', '#ffd83a', '#fff6e0', '#b87ce8'],
  },
  {
    id: 'lavender',
    label: 'Lavender',
    short: 'Lavender',
    subtitle: 'Lilac & royal purple only',
    color: '#8f6ad8',
    ground: '#283622',
    horizon: '#8a68d6',
    species: 'lavender',
    tints: ['#8a66d8', '#a182e6', '#724ec4', '#bfa8f2', '#6a48b8'],
  },
  {
    id: 'poppies',
    label: 'Poppies',
    short: 'Poppies',
    subtitle: 'Crimson, coral & peach poppies',
    color: '#e63e22',
    ground: '#2b3b18',
    horizon: '#df4126',
    species: 'poppy',
    tints: ['#d62818', '#eb4a28', '#f57c58', '#f8a882', '#b5141c'],
  },
  {
    id: 'cosmos',
    label: 'Cosmos',
    short: 'Cosmos',
    subtitle: 'Pink, white & magenta cosmos',
    color: '#e66eb8',
    ground: '#234219',
    horizon: '#e37bb8',
    species: 'cosmos',
    tints: ['#f59ac4', '#c81c68', '#f8f2ee', '#c792e0', '#ffbedb'],
  },
  {
    id: 'marigolds',
    label: 'Marigolds',
    short: 'Marigolds',
    subtitle: 'Tangerine & saffron only',
    color: '#f58c1a',
    ground: '#333b14',
    horizon: '#f08a18',
    species: 'marigold',
    tints: ['#f27a10', '#f7981c', '#ffb628', '#e66208', '#ffc942'],
  },
  {
    id: 'daisies',
    label: 'Daisies',
    short: 'Daisies',
    subtitle: 'White & golden daisies only',
    color: '#f8f5e8',
    ground: '#254a1c',
    horizon: '#ebe6d6',
    species: 'daisy',
    tints: ['#ffffff', '#fcfbf4', '#fff9e6', '#f5f2e8'],
  },
  {
    id: 'cornflowers',
    label: 'Cornflowers',
    short: 'Cornflowers',
    subtitle: 'Royal & sky blue only',
    color: '#4674eb',
    ground: '#203824',
    horizon: '#4a76e8',
    species: 'cornflower',
    tints: ['#315ae0', '#4f7ef2', '#7ba2ff', '#2744b8', '#9ec0ff'],
  },
  {
    id: 'iris',
    label: 'Irises',
    short: 'Irises',
    subtitle: 'Deep violet & gold irises',
    color: '#6e42cc',
    ground: '#243a20',
    horizon: '#6f48c8',
    species: 'iris',
    tints: ['#5e34b8', '#7c50de', '#9c78eb', '#4c269e', '#c2a4ff'],
  },
  {
    id: 'meadow',
    label: 'Meadow',
    short: 'Meadow',
    subtitle: 'Pastel wildflowers only',
    color: '#ffce48',
    ground: '#264a1a',
    horizon: '#f2ca58',
    species: 'meadow',
    tints: ['#ffe14a', '#ff9ec8', '#ffffff', '#9fc4ff', '#c79cff', '#ffb36a'],
  },
]

// Compute signpost coordinates and camera presets along each slice's centerline
export const GARDENS = {}
export const GARDEN_LIST = GARDEN_DEFS.map((g, i) => {
  const mid = (i + 0.5) * SECTOR
  const dirX = Math.cos(mid), dirZ = Math.sin(mid)
  const signR = PLAZA.r + 2.5
  const item = {
    ...g,
    index: i,
    midAngle: mid,
    dirX,
    dirZ,
    sign: {
      x: dirX * signR,
      z: dirZ * signR,
      yaw: Math.atan2(-dirX, -dirZ),
    },
    cam: {
      pos: [dirX * 21, g.species === 'sunflower' ? 3.2 : 2.6, dirZ * 21],
      look: [dirX * 11, g.species === 'sunflower' ? 1.3 : 0.8, dirZ * 11],
    },
  }
  GARDENS[g.id] = item
  return item
})

export const WALK_X = RAY_HALF
export const WALK_Z = RAY_HALF

/** kept for Reel.jsx compatibility */
export const PATH_POINTS = [
  [0, 36], [0, 24], [0, 12], [0, 0], [0, -12], [0, -24], [0, -36],
].map(([x, z]) => new THREE.Vector3(x, 0, z))
export const PATH = new THREE.CatmullRomCurve3(PATH_POINTS, false, 'catmullrom', 0.5)

/** exact radius of the 12-sided ring edge at polar angle ang */
export function hexRadiusAt(ang) {
  let a = ang % SECTOR
  if (a < 0) a += SECTOR
  const midOff = Math.abs(a - SECTOR * 0.5)
  return (HEX_R * Math.cos(SECTOR * 0.5)) / Math.cos(midOff)
}

/** O(1) slice metadata & distances to walkways */
export function hexInfo(x, z) {
  const r = Math.hypot(x, z)
  let ang = Math.atan2(z, x)
  if (ang < 0) ang += Math.PI * 2
  const idx = Math.floor(ang / SECTOR) % SLICE_COUNT
  const local = ang - idx * SECTOR
  const dRay = r * Math.sin(Math.min(local, SECTOR - local))
  const dHex = Math.abs(r - hexRadiusAt(ang))
  const dPlaza = r - PLAZA.r
  return { r, ang, idx, local, dRay, dHex, dPlaza }
}

/** O(1) distance from a point to the nearest walkway/plaza edge (>0 strictly inside a pure flower slice) */
export function edgeMargin(x, z) {
  const { dPlaza, dRay, dHex } = hexInfo(x, z)
  return Math.min(dPlaza, dRay - RAY_HALF, dHex - RING_HALF)
}

export function distToPathFast(x, z) {
  const { dPlaza, dRay, dHex } = hexInfo(x, z)
  return Math.max(0, Math.min(dPlaza + PLAZA.r * 0.35, dRay, dHex))
}
export function distToPath(x, z) {
  return distToPathFast(x, z)
}

/** returns 'plaza' | 'path' | one of the 12 pure flower field ids */
export function zoneAt(x, z) {
  const { dPlaza, dRay, dHex, idx } = hexInfo(x, z)
  if (dPlaza < 0) return 'plaza'
  if (dRay < RAY_HALF || dHex < RING_HALF) return 'path'
  return GARDEN_DEFS[idx].id
}

export function sliceIdAt(x, z) {
  let ang = Math.atan2(z, x)
  if (ang < 0) ang += Math.PI * 2
  return GARDEN_DEFS[Math.floor(ang / SECTOR) % SLICE_COUNT].id
}

/** gentle natural roll — nearly flat so all 12 endless slices read ultra-crisp from above */
export function heightAt(x, z) {
  const r = Math.hypot(x, z)
  const flat = THREE.MathUtils.smoothstep(r, 9, 30)
  return ((fbm(x * 0.025, z * 0.025, 2) - 0.5) * 0.5 + (noise2(x * 0.25, z * 0.25) - 0.5) * 0.03) * flat
}

export const ZONE_GROUND = Object.fromEntries(GARDEN_DEFS.map((g) => [g.id, new THREE.Color(g.ground)]))
export const ZONE_HORIZON = Object.fromEntries(GARDEN_DEFS.map((g) => [g.id, new THREE.Color(g.horizon)]))
const PATH_COLOR = new THREE.Color('#e2d6bc')
const PLAZA_COLOR = new THREE.Color('#eee3cc')
const _tmpCol = new THREE.Color()

export const DRIFT_PALETTE = ['#d8321e', '#ee7aa0', '#8a6ad2', '#f3d24a', '#f1eef6', '#5a7fe0', '#e85a8a', '#f2922a'].map((h) => new THREE.Color(h))
export function driftAt(x, z) {
  const amount = THREE.MathUtils.smoothstep(fbm(x * 0.05, z * 0.05 + 4, 2), 0.28, 0.62)
  const cx = Math.floor((x + 5 * noise2(z * 0.07, 5)) / 8), cz = Math.floor((z + 5 * noise2(x * 0.07, 9)) / 8)
  const h = Math.sin(cx * 127.1 + cz * 311.7) * 43758.5453
  return { amount, idx: Math.floor((h - Math.floor(h)) * DRIFT_PALETTE.length) }
}

export function groundColor(x, z, h, out = new THREE.Color()) {
  const n = fbm(x * 0.1 + 7, z * 0.1, 2)
  const { r, idx, dPlaza, dRay, dHex } = hexInfo(x, z)
  if (dPlaza < 0) {
    out.copy(PLAZA_COLOR).multiplyScalar(0.95 + 0.08 * n)
    return out
  }
  if (dRay < RAY_HALF || dHex < RING_HALF) {
    out.copy(PATH_COLOR).multiplyScalar(0.92 + 0.1 * n)
    return out
  }
  const def = GARDEN_DEFS[idx]
  out.copy(ZONE_GROUND[def.id]).multiplyScalar(0.86 + 0.24 * n)

  const margin = Math.min(dPlaza, dRay - RAY_HALF, dHex - RING_HALF)
  const edgeSoft = THREE.MathUtils.smoothstep(margin, 0.0, 1.1)
  const colorStrength = (0.48 + 0.4 * THREE.MathUtils.smoothstep(r, 14, 72)) * edgeSoft
  if (colorStrength > 0) {
    const v = noise2(x * 0.09 + idx * 13, z * 0.09 - idx * 7)
    _tmpCol.copy(ZONE_HORIZON[def.id]).multiplyScalar(0.84 + 0.28 * v)
    out.lerp(_tmpCol, colorStrength)
  }
  return out
}
