import { create } from 'zustand'

// tiny shared state for UI <-> 3D. Per-frame values live in refs/uniforms, never here.
export const useValley = create((set) => ({
  started: false,      // intro flight finished
  scrolled: 0,         // zoom / exploration indicator (coarse, for the UI)
  focus: null,         // { name, latin, position } while exploring a flower
  garden: 'top',       // 'top' | 'heart' | 'roses_red' | 'roses_pink' | 'sunflowers' | 'lilies_white' | 'lilies_pink' | 'other' | 'free'
  sound: false,
  set: (p) => set(p),
}))

// continuous directional movement state driven by keyboard or on-screen move pad (no React re-renders)
export const moveInput = { x: 0, z: 0, y: 0 }

// per-frame shared values (no React re-renders)
export const live = {
  time: 0,
  pointer: { x: 0, y: -100, z: 0, active: 0 },
  flowerHeads: [],     // [{ x, y, z, type, scale }] — butterflies land on these, clicks pick them
  headSets: {},        // flowerHeads is the union of these (3D flowers + photo flowers)
}
export function setHeads(key, list) {
  live.headSets[key] = list
  live.flowerHeads = Object.values(live.headSets).flat()
}
