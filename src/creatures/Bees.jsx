import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from '../world/terrain'
import { live } from '../store'
import { windJS } from './Butterflies'

// Shared geometries & materials for all bees (zero per-bee allocations)
const BODY_GEO = new THREE.SphereGeometry(1, 10, 8)
const WING_GEO = new THREE.SphereGeometry(1, 6, 4)
const YELLOW_MAT = new THREE.MeshStandardMaterial({ color: '#f5b81c', roughness: 0.65 })
const DARK_MAT = new THREE.MeshStandardMaterial({ color: '#1b140c', roughness: 0.8 })
const WING_MAT = new THREE.MeshBasicMaterial({ color: '#eef5ff', transparent: true, opacity: 0.5, depthWrite: false })

function Bee({ seed, count }) {
  const root = useRef(), wl = useRef(), wr = useRef()
  const { camera } = useThree()
  const st = useMemo(() => {
    const R = rng(seed * 7 + 3)
    const ang = (seed / count) * Math.PI * 2
    const rad = 7 + R() * 20
    return {
      R,
      pos: new THREE.Vector3(Math.cos(ang) * rad, 1.3, Math.sin(ang) * rad),
      flower: null,
      timer: R() * 2,
      vel: new THREE.Vector3(),
    }
  }, [seed, count])
  const tmp = useMemo(() => new THREE.Vector3(), [])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time, heads = live.flowerHeads
    if (!heads.length) return
    st.timer -= dt
    if (!st.flower || st.timer < 0 || Math.hypot(st.flower.x - camera.position.x, st.flower.z - camera.position.z) > 26) {
      let best = null
      for (let i = 0; i < 60; i++) {
        const h = heads[Math.floor(st.R() * heads.length)]
        if (Math.hypot(h.x, h.z) < 28) { best = h; break }
      }
      if (best) st.flower = best
      st.timer = 1.6 + st.R() * 3.2
    }
    if (!st.flower) return
    const [ox, oz] = windJS(st.flower.x, st.flower.z, 1, 0.16 * st.flower.s, t)
    tmp.set(
      st.flower.x + ox + Math.sin(t * 3 + seed) * 0.1,
      st.flower.y + 0.14 + Math.sin(t * 5 + seed) * 0.06,
      st.flower.z + oz + Math.cos(t * 2.6 + seed) * 0.1,
    )
    tmp.sub(st.pos).multiplyScalar(2.4)
    st.vel.lerp(tmp, 1 - Math.exp(-dt * 4))
    st.pos.addScaledVector(st.vel, dt)
    root.current.position.copy(st.pos)
    root.current.position.x += Math.sin(t * 23 + seed) * 0.008
    root.current.rotation.y = Math.atan2(st.vel.x, st.vel.z)
    const f = Math.sin(t * 140 + seed) * 0.6
    wl.current.rotation.z = 0.4 + f
    wr.current.rotation.z = -0.4 - f
  })

  return (
    <group ref={root} scale={1.15}>
      <mesh geometry={BODY_GEO} material={YELLOW_MAT} scale={[0.045, 0.042, 0.07]} />
      <mesh geometry={BODY_GEO} material={DARK_MAT} position={[0, 0, -0.02]} scale={[0.047, 0.044, 0.013]} />
      <mesh geometry={BODY_GEO} material={DARK_MAT} position={[0, 0, 0.025]} scale={[0.047, 0.044, 0.013]} />
      <mesh geometry={BODY_GEO} material={DARK_MAT} position={[0, 0.005, 0.075]} scale={0.03} />
      <group ref={wl} position={[0, 0.035, 0.01]}>
        <mesh geometry={WING_GEO} material={WING_MAT} position={[0.045, 0, 0]} scale={[0.052, 0.004, 0.026]} />
      </group>
      <group ref={wr} position={[0, 0.035, 0.01]}>
        <mesh geometry={WING_GEO} material={WING_MAT} position={[-0.045, 0, 0]} scale={[0.052, 0.004, 0.026]} />
      </group>
    </group>
  )
}

export default function Bees({ count = 18 }) {
  return Array.from({ length: count }, (_, i) => <Bee key={i} seed={i + 1} count={count} />)
}
