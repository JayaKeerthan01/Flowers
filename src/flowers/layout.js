// Where every 3D flower grows: 12 strictly pure endless polygon slices centered at (0, 0).
// Every slice has ONE flower species ONLY, containing ALL of that flower's shades together.
import { SPECIES, SPECIES_KEYS } from './geometry'
import { rng, fbm, noise2, heightAt, zoneAt, edgeMargin, GARDENS, DETAIL_BAND } from '../world/terrain'
import * as THREE from 'three'

export function layoutFlowers(density = 1) {
  const R = rng(7)
  const out = Object.fromEntries(SPECIES_KEYS.map((k) => [k, []]))
  const heads = []
  const step = 0.72 / Math.sqrt(Math.max(0.25, density))

  const slicePalettes = Object.fromEntries(
    Object.values(GARDENS).map((g) => [g.id, g.tints.map((h) => new THREE.Color(h))])
  )
  const tmpCol = new THREE.Color()

  for (let z = -DETAIL_BAND; z <= DETAIL_BAND; z += step) {
    for (let x = -DETAIL_BAND; x <= DETAIL_BAND; x += step) {
      const px = x + (R() - 0.5) * step * 0.92
      const pz = z + (R() - 0.5) * step * 0.92
      const r = Math.hypot(px, pz)
      if (r > DETAIL_BAND) continue

      const zone = zoneAt(px, pz)
      if (zone === 'path' || zone === 'plaza') continue
      const def = GARDENS[zone]
      if (!def) continue

      const margin = edgeMargin(px, pz)
      if (margin < 0.38) continue // crisp clean edge along every radial ray & ring walkway

      const best = def.species
      if (!SPECIES[best]) continue

      // Gentle density variation per species so tall blooms have breathing room
      const skipChance = best === 'sunflower' ? 0.32 : best === 'poppy' || best === 'cosmos' ? 0.25 : 0.1
      if (R() < skipChance) continue

      const pal = slicePalettes[zone]
      const n = noise2(px * 0.15 + def.index * 11.7, pz * 0.15 - def.index * 7.3)
      const idx = Math.min(pal.length - 1, Math.floor((n * 0.68 + R() * 0.36) * pal.length))
      tmpCol.copy(pal[idx]).multiplyScalar(0.9 + R() * 0.18)

      const sp = SPECIES[best]
      const extraScale = best === 'rose' || best === 'lily' ? 0.96 + 0.18 * fbm(px * 0.12, pz * 0.12, 2) : 1
      const s = (sp.scale[0] + R() * (sp.scale[1] - sp.scale[0])) * extraScale
      const rot = best === 'sunflower' ? Math.PI * -0.55 + (R() - 0.5) * 0.55 : R() * Math.PI * 2
      const y = heightAt(px, pz)
      out[best].push({ x: px, y, z: pz, rot, s, tilt: (R() - 0.5) * 0.15, tint: tmpCol.clone() })
      if (r < 28) heads.push({ x: px, y: y + headHeight(best) * s, z: pz, type: best, s })
    }
  }
  return { bySpecies: out, heads }
}

const HEAD_H = {
  poppy: 0.95, rose: 0.88, lily: 1.02, lavender: 1.0, daisy: 0.62,
  cosmos: 1.1, cornflower: 0.78, tulip: 0.75, marigold: 0.56,
  meadow: 0.4, sunflower: 1.48, iris: 0.95,
}
export const headHeight = (k) => HEAD_H[k] || 0.75
