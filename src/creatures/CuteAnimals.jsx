// Adorable garden animals bringing every slice and walkway to life:
//   - Little songbirds (bluebirds, robins, canaries, blush finches) fluttering in soft arcs
//   - Baby deer / fawns strolling gracefully around the outer ring walkway
//   - Fluffy squirrels with curled bushy tails scampering along radial walkways
//   - Tiny kittens lounging & trotting softly around the central plaza
// All geometries & materials are shared for ultra-smooth 60fps performance.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng, heightAt, HEX_R, PLAZA, SECTOR, SLICE_COUNT, hexRadiusAt } from '../world/terrain'
import { live } from '../store'

const SPH = new THREE.SphereGeometry(1, 10, 8)
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6)
const CONE = new THREE.ConeGeometry(1, 1, 6)
const EYE_MAT = new THREE.MeshStandardMaterial({ color: '#140f0c', roughness: 0.15, metalness: 0.1 })
const WHITE_MAT = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 })
const PINK_NOSE_MAT = new THREE.MeshStandardMaterial({ color: '#eb8898', roughness: 0.55 })

/* ---------------------------------------------------------------- Songbirds */
const BIRD_COLORS = [
  { body: '#4a98f0', belly: '#f4f8ff', beak: '#e8a828' }, // bluebird
  { body: '#6e5240', belly: '#e86842', beak: '#e8b832' }, // robin
  { body: '#f7d83a', belly: '#fff6b8', beak: '#e08a24' }, // canary
  { body: '#f290b2', belly: '#ffeaf2', beak: '#e8a832' }, // blush finch
]
const BIRD_MATS = BIRD_COLORS.map((c) => ({
  body: new THREE.MeshStandardMaterial({ color: c.body, roughness: 0.78 }),
  belly: new THREE.MeshStandardMaterial({ color: c.belly, roughness: 0.85 }),
  beak: new THREE.MeshStandardMaterial({ color: c.beak, roughness: 0.5 }),
}))

function Songbird({ seed, count }) {
  const root = useRef(), lw = useRef(), rw = useRef()
  const st = useMemo(() => {
    const R = rng(seed * 53 + 7)
    return {
      ang: (seed / count) * Math.PI * 2,
      rad: 6 + R() * 20,
      speed: 0.11 + R() * 0.12,
      dir: R() < 0.5 ? 1 : -1,
      h: 2.2 + R() * 3.8,
      phase: R() * 10,
      scale: 1.05 + R() * 0.3,
    }
  }, [seed, count])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time
    st.ang += st.dir * st.speed * dt
    const rr = st.rad + Math.sin(t * 0.38 + st.phase) * 3.5
    const x = Math.cos(st.ang) * rr, z = Math.sin(st.ang) * rr
    const y = heightAt(x, z) + st.h + Math.sin(t * 1.1 + st.phase) * 0.45
    root.current.position.set(x, y, z)
    root.current.rotation.y = Math.atan2(-Math.sin(st.ang) * st.dir, Math.cos(st.ang) * st.dir)
    const flap = Math.sin(t * 15 + st.phase) * 0.85
    lw.current.rotation.z = 0.25 + flap
    rw.current.rotation.z = -0.25 - flap
  })

  const M = BIRD_MATS[seed % BIRD_MATS.length]
  return (
    <group ref={root} scale={st.scale}>
      <mesh geometry={SPH} material={M.body} scale={[0.11, 0.1, 0.16]} />
      <mesh geometry={SPH} material={M.belly} position={[0, -0.025, 0.025]} scale={[0.09, 0.08, 0.12]} />
      <mesh geometry={SPH} material={M.body} position={[0, 0.08, 0.13]} scale={0.075} />
      <mesh geometry={CONE} material={M.beak} position={[0, 0.075, 0.22]} rotation={[Math.PI / 2, 0, 0]} scale={[0.024, 0.065, 0.024]} />
      <mesh geometry={SPH} material={M.body} position={[0, 0.04, -0.19]} rotation={[-0.25, 0, 0]} scale={[0.055, 0.022, 0.11]} />
      <mesh geometry={SPH} material={EYE_MAT} position={[0.045, 0.095, 0.175]} scale={0.014} />
      <mesh geometry={SPH} material={EYE_MAT} position={[-0.045, 0.095, 0.175]} scale={0.014} />
      <group ref={lw} position={[0.07, 0.03, 0]}>
        <mesh geometry={SPH} material={M.body} position={[0.12, 0, -0.02]} scale={[0.14, 0.018, 0.085]} />
      </group>
      <group ref={rw} position={[-0.07, 0.03, 0]}>
        <mesh geometry={SPH} material={M.body} position={[-0.12, 0, -0.02]} scale={[0.14, 0.018, 0.085]} />
      </group>
    </group>
  )
}

/* ---------------------------------------------------------------- Baby Deer / Fawns */
const FAWN_FUR_MAT = new THREE.MeshStandardMaterial({ color: '#c88f5a', roughness: 0.9 })
const FAWN_LIGHT_MAT = new THREE.MeshStandardMaterial({ color: '#f2e0c4', roughness: 0.92 })

function Fawn({ seed, count }) {
  const root = useRef(), head = useRef(), legs = useRef([])
  const st = useMemo(() => {
    const R = rng(seed * 71 + 3)
    return {
      ang: (seed / count) * Math.PI * 2,
      speed: 0.045 + R() * 0.02,
      dir: seed % 2 === 0 ? 1 : -1,
      phase: R() * 10,
      scale: 0.92 + R() * 0.18,
    }
  }, [seed, count])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time
    const walking = 0.5 + 0.5 * Math.sin(t * 0.35 + st.phase) > 0.25
    if (walking) st.ang += st.dir * st.speed * dt
    const rr = hexRadiusAt(st.ang)
    const x = Math.cos(st.ang) * rr, z = Math.sin(st.ang) * rr
    root.current.position.set(x, heightAt(x, z), z)
    root.current.rotation.y = Math.atan2(-Math.sin(st.ang) * st.dir, Math.cos(st.ang) * st.dir)
    const stride = walking ? Math.sin(t * 4.5 + st.phase) * 0.32 : 0
    legs.current.forEach((l, i) => { if (l) l.rotation.x = i % 2 === 0 ? stride : -stride })
    head.current.rotation.x = walking ? -0.05 + Math.sin(t * 4.5 + st.phase) * 0.04 : 0.35 + Math.sin(t * 1.4 + st.phase) * 0.1
    head.current.rotation.y = Math.sin(t * 0.9 + st.phase) * 0.25
  })

  return (
    <group ref={root} scale={st.scale}>
      {/* body */}
      <mesh geometry={SPH} material={FAWN_FUR_MAT} position={[0, 0.62, 0]} scale={[0.22, 0.21, 0.4]} />
      <mesh geometry={SPH} material={FAWN_LIGHT_MAT} position={[0, 0.54, 0]} scale={[0.17, 0.14, 0.32]} />
      {/* cute white spots */}
      {[[0.12, 0.76, 0.08], [-0.12, 0.75, -0.05], [0.1, 0.74, -0.18], [-0.08, 0.77, 0.16]].map(([sx, sy, sz], i) => (
        <mesh key={i} geometry={SPH} material={FAWN_LIGHT_MAT} position={[sx, sy, sz]} scale={[0.04, 0.028, 0.045]} />
      ))}
      {/* fluffy white tail */}
      <mesh geometry={SPH} material={WHITE_MAT} position={[0, 0.68, -0.4]} scale={[0.075, 0.095, 0.08]} />
      {/* 4 slender legs */}
      {[[0.12, 0.25], [-0.12, 0.25], [0.12, -0.25], [-0.12, -0.25]].map(([lx, lz], i) => (
        <group key={i} ref={(el) => (legs.current[i] = el)} position={[lx, 0.48, lz]}>
          <mesh geometry={CYL} material={FAWN_FUR_MAT} position={[0, -0.24, 0]} scale={[0.04, 0.48, 0.04]} />
          <mesh geometry={CYL} material={EYE_MAT} position={[0, -0.47, 0]} scale={[0.036, 0.05, 0.036]} />
        </group>
      ))}
      {/* neck & head */}
      <group ref={head} position={[0, 0.78, 0.28]}>
        <mesh geometry={CYL} material={FAWN_FUR_MAT} position={[0, 0.16, 0.08]} rotation={[0.45, 0, 0]} scale={[0.095, 0.36, 0.095]} />
        <mesh geometry={SPH} material={FAWN_FUR_MAT} position={[0, 0.32, 0.2]} scale={[0.13, 0.12, 0.18]} />
        <mesh geometry={SPH} material={FAWN_LIGHT_MAT} position={[0, 0.28, 0.32]} scale={[0.075, 0.065, 0.09]} />
        <mesh geometry={SPH} material={EYE_MAT} position={[0, 0.295, 0.4]} scale={0.028} />
        <mesh geometry={SPH} material={EYE_MAT} position={[0.09, 0.35, 0.28]} scale={0.024} />
        <mesh geometry={SPH} material={EYE_MAT} position={[-0.09, 0.35, 0.28]} scale={0.024} />
        {/* big cute ears */}
        <mesh geometry={SPH} material={FAWN_FUR_MAT} position={[0.11, 0.44, 0.12]} rotation={[0.1, 0, -0.48]} scale={[0.042, 0.12, 0.024]} />
        <mesh geometry={SPH} material={FAWN_FUR_MAT} position={[-0.11, 0.44, 0.12]} rotation={[0.1, 0, 0.48]} scale={[0.042, 0.12, 0.024]} />
      </group>
    </group>
  )
}

/* ---------------------------------------------------------------- Squirrels */
const SQUIRREL_MAT = new THREE.MeshStandardMaterial({ color: '#b56a38', roughness: 0.92 })
const SQUIRREL_BELLY = new THREE.MeshStandardMaterial({ color: '#f0dcc4', roughness: 0.95 })

function Squirrel({ seed }) {
  const root = useRef(), tail = useRef()
  const st = useMemo(() => {
    const R = rng(seed * 61 + 13)
    const ray = Math.floor(R() * SLICE_COUNT) * SECTOR
    return {
      ray, r: PLAZA.r + 2 + R() * 18, dir: R() < 0.5 ? 1 : -1,
      speed: 1.0 + R() * 0.8, phase: R() * 10, scale: 0.9 + R() * 0.22,
    }
  }, [seed])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time
    const scamper = Math.sin(t * 0.9 + st.phase) > -0.15
    if (scamper) {
      st.r += st.dir * st.speed * dt
      if (st.r > HEX_R - 2 || st.r < PLAZA.r + 0.8) st.dir *= -1
    }
    const x = Math.cos(st.ray) * st.r, z = Math.sin(st.ray) * st.r
    const hop = scamper ? Math.abs(Math.sin(t * 11 + st.phase)) * 0.06 : 0
    root.current.position.set(x, heightAt(x, z) + hop + 0.05, z)
    root.current.rotation.y = Math.atan2(Math.cos(st.ray) * st.dir, Math.sin(st.ray) * st.dir)
    tail.current.rotation.x = 0.45 + Math.sin(t * 6 + st.phase) * 0.14
  })

  return (
    <group ref={root} scale={st.scale}>
      <mesh geometry={SPH} material={SQUIRREL_MAT} position={[0, 0.11, 0]} scale={[0.095, 0.09, 0.14]} />
      <mesh geometry={SPH} material={SQUIRREL_BELLY} position={[0, 0.09, 0.03]} scale={[0.068, 0.065, 0.095]} />
      <mesh geometry={SPH} material={SQUIRREL_MAT} position={[0, 0.19, 0.12]} scale={[0.072, 0.068, 0.078]} />
      <mesh geometry={SPH} material={EYE_MAT} position={[0.045, 0.21, 0.17]} scale={0.015} />
      <mesh geometry={SPH} material={EYE_MAT} position={[-0.045, 0.21, 0.17]} scale={0.015} />
      <mesh geometry={SPH} material={SQUIRREL_MAT} position={[0.048, 0.26, 0.1]} scale={[0.02, 0.038, 0.018]} />
      <mesh geometry={SPH} material={SQUIRREL_MAT} position={[-0.048, 0.26, 0.1]} scale={[0.02, 0.038, 0.018]} />
      <group ref={tail} position={[0, 0.14, -0.11]}>
        <mesh geometry={SPH} material={SQUIRREL_MAT} position={[0, 0.14, -0.05]} rotation={[-0.45, 0, 0]} scale={[0.065, 0.18, 0.07]} />
        <mesh geometry={SPH} material={SQUIRREL_MAT} position={[0, 0.27, 0.03]} scale={[0.075, 0.09, 0.075]} />
      </group>
    </group>
  )
}

/* ---------------------------------------------------------------- Cute Kittens */
const KITTY_FURS = [
  { fur: '#f29c50', belly: '#fff2df' }, // ginger
  { fur: '#f5f2ed', belly: '#ffffff' }, // snow white
  { fur: '#8f9298', belly: '#dfe2e6' }, // grey tabby
  { fur: '#d4a678', belly: '#fff6ea' }, // cream calico
]
const KITTY_MATS = KITTY_FURS.map((c) => ({
  fur: new THREE.MeshStandardMaterial({ color: c.fur, roughness: 0.92 }),
  belly: new THREE.MeshStandardMaterial({ color: c.belly, roughness: 0.95 }),
}))

function Kitten({ seed, count }) {
  const root = useRef(), tail = useRef(), head = useRef()
  const st = useMemo(() => {
    const R = rng(seed * 83 + 17)
    return {
      ang: (seed / count) * Math.PI * 2 + 0.4,
      r: 2.3 + R() * (PLAZA.r - 3.3),
      speed: 0.14 + R() * 0.1,
      dir: seed % 2 === 0 ? 1 : -1,
      phase: R() * 10,
      scale: 1.05 + R() * 0.15,
    }
  }, [seed, count])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time
    const walking = Math.sin(t * 0.4 + st.phase) > -0.1
    if (walking) st.ang += st.dir * (st.speed / st.r) * dt
    const x = Math.cos(st.ang) * st.r, z = Math.sin(st.ang) * st.r
    const bounce = walking ? Math.abs(Math.sin(t * 6.5 + st.phase)) * 0.025 : 0
    root.current.position.set(x, heightAt(x, z) + 0.04 + bounce, z)
    root.current.rotation.y = Math.atan2(-Math.sin(st.ang) * st.dir, Math.cos(st.ang) * st.dir)
    tail.current.rotation.z = Math.sin(t * 3.4 + st.phase) * 0.35
    head.current.rotation.y = Math.sin(t * 1.3 + st.phase) * 0.28
  })

  const M = KITTY_MATS[seed % KITTY_MATS.length]
  return (
    <group ref={root} scale={st.scale}>
      <mesh geometry={SPH} material={M.fur} position={[0, 0.14, 0]} scale={[0.12, 0.11, 0.18]} />
      <mesh geometry={SPH} material={M.belly} position={[0, 0.12, 0.05]} scale={[0.09, 0.08, 0.11]} />
      {/* paws */}
      {[[0.07, 0.11], [-0.07, 0.11], [0.07, -0.11], [-0.07, -0.11]].map(([px, pz], i) => (
        <mesh key={i} geometry={SPH} material={M.belly} position={[px, 0.045, pz]} scale={[0.036, 0.042, 0.042]} />
      ))}
      <group ref={head} position={[0, 0.24, 0.16]}>
        <mesh geometry={SPH} material={M.fur} scale={[0.105, 0.098, 0.102]} />
        <mesh geometry={SPH} material={PINK_NOSE_MAT} position={[0, -0.015, 0.098]} scale={[0.018, 0.013, 0.012]} />
        <mesh geometry={SPH} material={EYE_MAT} position={[0.045, 0.018, 0.086]} scale={0.019} />
        <mesh geometry={SPH} material={EYE_MAT} position={[-0.045, 0.018, 0.086]} scale={0.019} />
        <mesh geometry={CONE} material={M.fur} position={[0.068, 0.095, 0]} rotation={[0, 0, -0.26]} scale={[0.038, 0.075, 0.03]} />
        <mesh geometry={CONE} material={M.fur} position={[-0.068, 0.095, 0]} rotation={[0, 0, 0.26]} scale={[0.038, 0.075, 0.03]} />
      </group>
      <group ref={tail} position={[0, 0.16, -0.17]}>
        <mesh geometry={CYL} material={M.fur} position={[0, 0.11, -0.04]} rotation={[-0.35, 0, 0]} scale={[0.022, 0.24, 0.022]} />
      </group>
    </group>
  )
}

export default function CuteAnimals({ birds = 10, fawns = 4, squirrels = 6, kittens = 4 }) {
  return (
    <group>
      {Array.from({ length: birds }, (_, i) => <Songbird key={`b${i}`} seed={i + 1} count={birds} />)}
      {Array.from({ length: fawns }, (_, i) => <Fawn key={`f${i}`} seed={i + 1} count={fawns} />)}
      {Array.from({ length: squirrels }, (_, i) => <Squirrel key={`s${i}`} seed={i + 1} />)}
      {Array.from({ length: kittens }, (_, i) => <Kitten key={`k${i}`} seed={i + 1} count={kittens} />)}
    </group>
  )
}
