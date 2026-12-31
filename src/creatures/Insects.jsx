// Garden insects: shimmering iridescent dragonflies darting over the flowers & cute red-spotted
// ladybugs crawling slowly along the central plaza and radial stone walkways.
// All geometries and materials are shared for ultra-smooth FPS.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng, heightAt, PLAZA, SECTOR, SLICE_COUNT } from '../world/terrain'
import { live } from '../store'

const DRAGON_COLORS = ['#22d4e8', '#30e8a8', '#f5a828', '#e86ab8', '#4888f8']
const DRAGON_BODY_GEO = new THREE.CapsuleGeometry(0.016, 0.28, 3, 6)
const DRAGON_HEAD_GEO = new THREE.SphereGeometry(0.028, 6, 5)
const DRAGON_WING_GEO = new THREE.PlaneGeometry(0.24, 0.048)
const DRAGON_WING_MAT = new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false })
const DRAGON_MATS = DRAGON_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.45 }))

function Dragonfly({ seed, count }) {
  const root = useRef(), w1 = useRef(), w2 = useRef()
  const st = useMemo(() => {
    const R = rng(seed * 29 + 11)
    const ang = (seed / count) * Math.PI * 2
    const rad = 7 + R() * 19
    return {
      R, ang, rad, speed: 0.14 + R() * 0.16, dir: R() < 0.5 ? 1 : -1,
      hBase: 1.55 + R() * 1.4, phase: R() * 10, wobble: 1.2 + R() * 1.6,
    }
  }, [seed, count])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time
    // alternate between graceful darting and hovering
    const dart = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.7 + st.phase), 2)
    st.ang += st.dir * st.speed * dart * dt
    const rr = st.rad + Math.sin(t * 0.55 + st.phase) * 2.4
    const x = Math.cos(st.ang) * rr, z = Math.sin(st.ang) * rr
    const y = heightAt(x, z) + st.hBase + Math.sin(t * st.wobble + st.phase) * 0.28
    root.current.position.set(x, y, z)
    root.current.rotation.y = Math.atan2(-Math.sin(st.ang) * st.dir, Math.cos(st.ang) * st.dir)
    const flap = Math.sin(t * 95 + st.phase) * 0.42
    w1.current.rotation.z = flap
    w2.current.rotation.z = -flap
  })

  const mat = DRAGON_MATS[seed % DRAGON_MATS.length]
  return (
    <group ref={root} scale={1.25}>
      <mesh geometry={DRAGON_BODY_GEO} material={mat} rotation-x={Math.PI / 2} />
      <mesh geometry={DRAGON_HEAD_GEO} material={mat} position={[0, 0.008, 0.155]} />
      <group ref={w1} position={[0, 0.02, 0.05]}>
        <mesh geometry={DRAGON_WING_GEO} material={DRAGON_WING_MAT} position={[0.12, 0, 0]} rotation-x={-Math.PI / 2} />
        <mesh geometry={DRAGON_WING_GEO} material={DRAGON_WING_MAT} position={[-0.12, 0, 0]} rotation-x={-Math.PI / 2} />
      </group>
      <group ref={w2} position={[0, 0.016, 0.0]}>
        <mesh geometry={DRAGON_WING_GEO} material={DRAGON_WING_MAT} position={[0.11, 0, 0]} rotation={[-Math.PI / 2, 0, -0.15]} />
        <mesh geometry={DRAGON_WING_GEO} material={DRAGON_WING_MAT} position={[-0.11, 0, 0]} rotation={[-Math.PI / 2, 0, 0.15]} />
      </group>
    </group>
  )
}

const LADY_SHELL_GEO = new THREE.SphereGeometry(0.068, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55)
const LADY_SPOT_GEO = new THREE.SphereGeometry(0.013, 5, 4)
const LADY_HEAD_GEO = new THREE.SphereGeometry(0.028, 6, 5)
const LADY_RED_MAT = new THREE.MeshStandardMaterial({ color: '#df1d26', roughness: 0.25, metalness: 0.1 })
const LADY_YELLOW_MAT = new THREE.MeshStandardMaterial({ color: '#f2b81c', roughness: 0.28, metalness: 0.1 })
const LADY_BLACK_MAT = new THREE.MeshStandardMaterial({ color: '#141111', roughness: 0.4 })

function Ladybug({ seed }) {
  const root = useRef()
  const st = useMemo(() => {
    const R = rng(seed * 41 + 9)
    const onRay = R() < 0.55
    const ray = Math.floor(R() * SLICE_COUNT) * SECTOR
    const baseR = onRay ? PLAZA.r + 1 + R() * 18 : 2.1 + R() * (PLAZA.r - 2.6)
    const ang = onRay ? ray : R() * Math.PI * 2
    return {
      onRay, ray, ang, r: baseR, dir: R() < 0.5 ? 1 : -1,
      speed: 0.22 + R() * 0.22, phase: R() * 10, golden: R() < 0.22,
    }
  }, [seed])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time
    let x, z, yaw
    if (st.onRay) {
      st.r += st.dir * st.speed * dt
      if (st.r > 26 || st.r < PLAZA.r + 0.5) st.dir *= -1
      const sway = Math.sin(t * 0.9 + st.phase) * 0.35
      x = Math.cos(st.ray) * st.r - Math.sin(st.ray) * sway
      z = Math.sin(st.ray) * st.r + Math.cos(st.ray) * sway
      yaw = Math.atan2(Math.cos(st.ray) * st.dir, Math.sin(st.ray) * st.dir)
    } else {
      st.ang += st.dir * (st.speed / Math.max(st.r, 1)) * dt
      x = Math.cos(st.ang) * st.r
      z = Math.sin(st.ang) * st.r
      yaw = Math.atan2(-Math.sin(st.ang) * st.dir, Math.cos(st.ang) * st.dir)
    }
    root.current.position.set(x, heightAt(x, z) + 0.055, z)
    root.current.rotation.y = yaw
  })

  return (
    <group ref={root} scale={1.15}>
      <mesh geometry={LADY_SHELL_GEO} material={st.golden ? LADY_YELLOW_MAT : LADY_RED_MAT} />
      <mesh geometry={LADY_HEAD_GEO} material={LADY_BLACK_MAT} position={[0, 0.015, 0.068]} />
      {[[0.025, 0.052, 0.02], [-0.025, 0.052, 0.02], [0.028, 0.048, -0.022], [-0.028, 0.048, -0.022], [0, 0.062, -0.005]].map(([sx, sy, sz], i) => (
        <mesh key={i} geometry={LADY_SPOT_GEO} material={LADY_BLACK_MAT} position={[sx, sy, sz]} />
      ))}
    </group>
  )
}

export default function Insects({ dragonflies = 14, ladybugs = 16 }) {
  return (
    <group>
      {Array.from({ length: dragonflies }, (_, i) => <Dragonfly key={`d${i}`} seed={i + 1} count={dragonflies} />)}
      {Array.from({ length: ladybugs }, (_, i) => <Ladybug key={`l${i}`} seed={i + 1} />)}
    </group>
  )
}
