// Architectural separators for the 12-slice endless flower wheel centered at (0, 0):
//   - Central limestone plaza right beneath the floating glittery sky heart
//   - 12 straight stone radial walkways radiating out 270m+ (endless from Top View)
//   - 12-sided ring walkway at HEX_R connecting every slice neatly
//   - Stepping stones, low trimmed boxwood hedges & 12 painted slice signposts
import { useMemo, useEffect } from 'react'
import * as THREE from 'three'
import { heightAt, rng, SLICE_COUNT, PLAZA, SECTOR, HEX_R, RAY_HALF, RING_HALF, GARDEN_LIST } from './terrain'

function makeSignTexture(label, subtitle, accentHex) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 192
  const g = c.getContext('2d')

  const bg = g.createLinearGradient(0, 0, 0, 192)
  bg.addColorStop(0, '#fcf8ef')
  bg.addColorStop(1, '#ede1ca')
  g.fillStyle = bg
  g.fillRect(0, 0, 512, 192)

  g.strokeStyle = 'rgba(92, 68, 44, 0.36)'
  g.lineWidth = 4
  g.strokeRect(12, 12, 488, 168)

  g.fillStyle = accentHex === '#f8f5e8' ? '#cfc4ae' : accentHex
  g.fillRect(156, 32, 200, 7)
  g.fillRect(186, 152, 140, 4)

  g.fillStyle = '#2a2017'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '600 50px Georgia, "Times New Roman", serif'
  g.fillText(label, 256, 86)

  g.fillStyle = '#5f4d3b'
  g.font = 'italic 22px Georgia, "Times New Roman", serif'
  g.fillText(subtitle, 256, 128)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export default function GardenBorders() {
  const { pavers, hedges, rays, ringMesh, signs, plazaGeo, plazaMat, pathMat } = useMemo(() => {
    const R = rng(31415)
    const dummy = new THREE.Object3D()

    const pathMat = new THREE.MeshStandardMaterial({ color: '#e4d7be', roughness: 0.96, metalness: 0 })

    // --- 1. Twelve endless radial stone walkways ---
    const rayLen = 270
    const rayGeo = new THREE.BoxGeometry(rayLen, 0.045, RAY_HALF * 2)
    const rayMesh = new THREE.InstancedMesh(rayGeo, pathMat, SLICE_COUNT)
    for (let i = 0; i < SLICE_COUNT; i++) {
      const a = i * SECTOR
      const midR = PLAZA.r * 0.8 + rayLen * 0.5
      dummy.position.set(Math.cos(a) * midR, 0.02, Math.sin(a) * midR)
      dummy.rotation.set(0, -a, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      rayMesh.setMatrixAt(i, dummy.matrix)
    }
    rayMesh.receiveShadow = true
    rayMesh.instanceMatrix.needsUpdate = true

    // --- 2. 12-sided ring walkway at HEX_R ---
    const edgeLen = 2 * HEX_R * Math.sin(SECTOR * 0.5) + 0.95
    const edgeGeo = new THREE.BoxGeometry(edgeLen, 0.048, RING_HALF * 2)
    const rMesh = new THREE.InstancedMesh(edgeGeo, pathMat, SLICE_COUNT)
    const apothem = HEX_R * Math.cos(SECTOR * 0.5)
    for (let i = 0; i < SLICE_COUNT; i++) {
      const mid = (i + 0.5) * SECTOR
      dummy.position.set(Math.cos(mid) * apothem, 0.022, Math.sin(mid) * apothem)
      dummy.rotation.set(0, -(mid + Math.PI / 2), 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      rMesh.setMatrixAt(i, dummy.matrix)
    }
    rMesh.receiveShadow = true
    rMesh.instanceMatrix.needsUpdate = true

    // --- 3. Stepping stones along the plaza rim & radial rays ---
    const paverSpots = []
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2
      paverSpots.push({ x: Math.cos(a) * (PLAZA.r - 0.95), z: Math.sin(a) * (PLAZA.r - 0.95), sx: 0.72, sz: 0.5, ry: -a + Math.PI / 2 })
    }
    for (let i = 0; i < SLICE_COUNT; i++) {
      const a = i * SECTOR
      const ca = Math.cos(a), sa = Math.sin(a)
      for (let rad = PLAZA.r + 1.3; rad <= 54; rad += 2.6) {
        paverSpots.push({ x: ca * rad, z: sa * rad, sx: 0.65 + R() * 0.14, sz: 0.52 + R() * 0.12, ry: -a + (R() - 0.5) * 0.12 })
      }
    }
    const pGeo = new THREE.CylinderGeometry(0.45, 0.49, 0.08, 7)
    const pMat = new THREE.MeshStandardMaterial({ color: '#efe5d3', roughness: 0.9, metalness: 0 })
    const pMesh = new THREE.InstancedMesh(pGeo, pMat, paverSpots.length)
    paverSpots.forEach((p, i) => {
      dummy.position.set(p.x, heightAt(p.x, p.z) + 0.02, p.z)
      dummy.rotation.set(0, p.ry, 0)
      dummy.scale.set(p.sx, 1, p.sz)
      dummy.updateMatrix()
      pMesh.setMatrixAt(i, dummy.matrix)
    })
    pMesh.receiveShadow = true
    pMesh.instanceMatrix.needsUpdate = true

    // --- 4. Crisp low trimmed boxwood hedges lining every radial ray ---
    const hedgeSpots = []
    for (let i = 0; i < SLICE_COUNT; i++) {
      const a = i * SECTOR
      const ca = Math.cos(a), sa = Math.sin(a)
      const nx = -sa, nz = ca
      for (const side of [-1, 1]) {
        const off = side * (RAY_HALF + 0.2)
        for (let rad = PLAZA.r + 1.6; rad <= 46; rad += 1.65) {
          if (Math.abs(rad - HEX_R) < 1.65) continue
          hedgeSpots.push({ x: ca * rad + nx * off, z: sa * rad + nz * off, ry: -a, s: 0.8 + R() * 0.15 })
        }
      }
    }
    const hGeo = new THREE.IcosahedronGeometry(0.24, 1)
    hGeo.scale(1.45, 0.72, 0.85)
    const hMat = new THREE.MeshStandardMaterial({ color: '#2b5821', roughness: 0.92, metalness: 0 })
    const hMesh = new THREE.InstancedMesh(hGeo, hMat, hedgeSpots.length)
    const hCol = new THREE.Color()
    hedgeSpots.forEach((h, i) => {
      dummy.position.set(h.x, heightAt(h.x, h.z) + 0.12 * h.s, h.z)
      dummy.rotation.set(0, h.ry, 0)
      dummy.scale.setScalar(h.s)
      dummy.updateMatrix()
      hMesh.setMatrixAt(i, dummy.matrix)
      hCol.setRGB(0.15 + R() * 0.05, 0.34 + R() * 0.08, 0.11 + R() * 0.03)
      hMesh.setColorAt(i, hCol)
    })
    hMesh.receiveShadow = true
    hMesh.instanceMatrix.needsUpdate = true
    if (hMesh.instanceColor) hMesh.instanceColor.needsUpdate = true

    const plazaGeo = new THREE.CircleGeometry(PLAZA.r, 48)
    plazaGeo.rotateX(-Math.PI / 2)
    const plazaMat = new THREE.MeshStandardMaterial({ color: '#ebe0cc', roughness: 0.95, metalness: 0 })

    const signs = GARDEN_LIST.map((g) => ({
      ...g,
      y: heightAt(g.sign.x, g.sign.z),
      tex: makeSignTexture(g.label, g.subtitle, g.color),
    }))

    return { pavers: pMesh, hedges: hMesh, rays: rayMesh, ringMesh: rMesh, signs, plazaGeo, plazaMat, pathMat }
  }, [])

  useEffect(() => () => {
    signs.forEach((s) => s.tex.dispose())
    plazaGeo.dispose()
    plazaMat.dispose()
    pathMat.dispose()
    ;[pavers, hedges, rays, ringMesh].forEach((m) => m.geometry.dispose())
    pavers.material.dispose()
    hedges.material.dispose()
  }, [signs, plazaGeo, plazaMat, pathMat, pavers, hedges, rays, ringMesh])

  return (
    <group>
      <primitive object={rays} />
      <primitive object={ringMesh} />
      <primitive object={pavers} />
      <primitive object={hedges} />

      <mesh geometry={plazaGeo} material={plazaMat} position={[0, 0.03, 0]} receiveShadow />
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.65, 1.95, 12]} />
        <meshStandardMaterial color="#cbb999" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[PLAZA.r - 0.35, PLAZA.r, 48]} />
        <meshStandardMaterial color="#d2c3a8" roughness={0.92} />
      </mesh>

      {/* Center pedestal beneath the glittery floating sky heart */}
      <group position={[0, 0.03, 0]}>
        <mesh position={[0, 0.14, 0]} receiveShadow>
          <cylinderGeometry args={[1.0, 1.22, 0.28, 12]} />
          <meshStandardMaterial color="#ede5d4" roughness={0.88} />
        </mesh>
        <mesh position={[0, 0.58, 0]}>
          <cylinderGeometry args={[0.25, 0.35, 0.64, 12]} />
          <meshStandardMaterial color="#f2eadb" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.98, 0]}>
          <cylinderGeometry args={[0.62, 0.3, 0.24, 16]} />
          <meshStandardMaterial color="#f5eee0" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.28, 0]}>
          <sphereGeometry args={[0.18, 14, 12]} />
          <meshStandardMaterial color="#ffe4ef" emissive="#ff6fa8" emissiveIntensity={0.62} roughness={0.25} />
        </mesh>
      </group>

      {/* 12 Garden entrance signposts */}
      {signs.map((s) => (
        <group key={s.id} position={[s.sign.x, s.y, s.sign.z]} rotation={[0, s.sign.yaw, 0]}>
          <mesh position={[-0.36, 0.54, 0]}>
            <cylinderGeometry args={[0.036, 0.044, 1.1, 6]} />
            <meshStandardMaterial color="#6e4e34" roughness={0.9} />
          </mesh>
          <mesh position={[0.36, 0.54, 0]}>
            <cylinderGeometry args={[0.036, 0.044, 1.1, 6]} />
            <meshStandardMaterial color="#6e4e34" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.92, 0]}>
            <boxGeometry args={[1.18, 0.44, 0.06]} />
            <meshStandardMaterial color="#7e5b3d" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.92, 0.032]}>
            <planeGeometry args={[1.12, 0.4]} />
            <meshStandardMaterial map={s.tex} roughness={0.66} />
          </mesh>
          <mesh position={[0, 0.92, -0.032]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.12, 0.4]} />
            <meshStandardMaterial map={s.tex} roughness={0.66} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
