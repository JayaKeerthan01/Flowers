// A breathtaking, warm, glittery 3D heart floating gently above the center of the 12-slice garden.
// Combines:
//   - A plump, beveled rose-crystal 3D heart jewel that catches sunlight and glows softly
//   - A delicate golden-rose ribbon halo outlining the heart
//   - A crisp twinkling glitter contour & swirling champagne-gold stardust ribbons
//   - Tiny drifting glowing micro-hearts floating softly outward
//   - A soft radiant aura halo + horizontal sparkle crown so it looks magical from BOTH ground and Top View
//   - A gentle, realistic double-beat ("lub-dub") romantic heartbeat pulse
import { useMemo, useRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rng } from './terrain'
import { windUniforms } from '../shaders/wind'

function heartPoint(t) {
  const x = 16 * Math.sin(t) ** 3
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
  return [x / 16, y / 16]
}

function makeHeartShape(scale) {
  const shape = new THREE.Shape()
  const steps = 96
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2
    const [hx, hy] = heartPoint(t)
    const x = hx * scale
    const y = (hy + 0.14) * scale // center visually
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  return shape
}

function makeAuraTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')
  const grd = g.createRadialGradient(128, 128, 6, 128, 128, 128)
  grd.addColorStop(0, 'rgba(255, 224, 238, 0.95)')
  grd.addColorStop(0.24, 'rgba(255, 118, 172, 0.65)')
  grd.addColorStop(0.52, 'rgba(255, 168, 198, 0.24)')
  grd.addColorStop(0.78, 'rgba(255, 214, 170, 0.08)')
  grd.addColorStop(1, 'rgba(255, 180, 200, 0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** soft realistic double-beat ("lub-dub") heartbeat curve in [0..1] */
function heartbeat(t) {
  const phase = (t * 0.95) % 1.0
  const b1 = Math.exp(-Math.pow((phase - 0.14) / 0.065, 2))
  const b2 = Math.exp(-Math.pow((phase - 0.30) / 0.085, 2)) * 0.68
  return b1 + b2
}

export default function SkyHeart({ height = 10.6, scale = 2.05 }) {
  const group = useRef()
  const coreRef = useRef()
  const haloRingRef = useRef()
  const auraRef = useRef()

  const assets = useMemo(() => {
    const R = rng(202607)

    // 1. Plump, softly beveled 3D crystal heart jewel
    const shape = makeHeartShape(scale * 0.88)
    const coreGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.22 * scale,
      bevelEnabled: true,
      bevelSegments: 7,
      steps: 1,
      bevelSize: 0.18 * scale,
      bevelThickness: 0.22 * scale,
      curveSegments: 48,
    })
    coreGeo.center()
    coreGeo.computeVertexNormals()

    const coreMat = new THREE.MeshPhysicalMaterial({
      color: '#ff4280',
      emissive: '#ff2b74',
      emissiveIntensity: 0.55,
      roughness: 0.14,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      sheen: 0.8,
      sheenColor: new THREE.Color('#ffd0e4'),
      transparent: true,
      opacity: 0.92,
    })

    // 2. Delicate outer rose-gold ribbon tube outlining the heart
    const ribbonPts = []
    for (let i = 0; i < 80; i++) {
      const t = (i / 80) * Math.PI * 2
      const [hx, hy] = heartPoint(t)
      ribbonPts.push(new THREE.Vector3(hx * scale * 1.15, (hy + 0.14) * scale * 1.15, Math.sin(t * 2) * 0.08))
    }
    const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPts, true)
    const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 96, 0.026 * scale * 0.5, 8, true)
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: '#ffd89a',
      emissive: '#ff96b8',
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.85,
    })

    // 3. Soft glowing aura sprite
    const auraTex = makeAuraTexture()

    // 4. Layered glitter, swirling stardust ribbons & overhead crown sparkle ring
    const glitterCount = 1320
    const pos = new Float32Array(glitterCount * 3)
    const seed = new Float32Array(glitterCount * 4) // phase, speed, size, palette(0=rose,0.5=white,1=gold)
    let i = 0

    // (a) Tight diamond-glitter contour hugging the heart silhouette
    for (; i < 420; i++) {
      const t = (i / 420) * Math.PI * 2 + (R() - 0.5) * 0.03
      const [hx, hy] = heartPoint(t)
      const spread = 1.03 + R() * 0.18
      const z = (R() - 0.5) * 0.62 * scale
      pos.set([hx * scale * spread, (hy + 0.14) * scale * spread, z], i * 3)
      seed.set([R() * 6.28, 2.6 + R() * 4.2, 0.85 + R() * 1.15, R() < 0.35 ? 1.0 : R() < 0.6 ? 0.5 : 0.0], i * 4)
    }

    // (b) Subtle glittering dusting right across the front & back faces of the crystal heart
    for (; i < 760; i++) {
      const t = R() * Math.PI * 2
      const [hx, hy] = heartPoint(t)
      const fill = Math.pow(R(), 0.58) * 0.94
      const side = R() < 0.5 ? 1 : -1
      const z = side * (0.28 + 0.12 * (1 - fill)) * scale
      pos.set([hx * fill * scale, (hy + 0.14) * fill * scale, z], i * 3)
      seed.set([R() * 6.28, 3.2 + R() * 5.0, 0.55 + R() * 0.85, R() < 0.55 ? 0.5 : 1.0], i * 4)
    }

    // (c) Twin swirling golden-blush stardust arcs wrapping around the heart
    for (; i < 1060; i++) {
      const u = (i - 760) / 300
      const arm = i % 2 === 0 ? 0 : Math.PI
      const a = u * Math.PI * 3.2 + arm
      const rad = (1.38 + Math.sin(u * Math.PI) * 0.25 + (R() - 0.5) * 0.16) * scale
      const y = (u - 0.5) * 1.7 * scale + (R() - 0.5) * 0.18
      pos.set([Math.cos(a) * rad, y, Math.sin(a) * rad], i * 3)
      seed.set([R() * 6.28, 2.0 + R() * 3.6, 0.6 + R() * 0.95, R() < 0.68 ? 1.0 : 0.0], i * 4)
    }

    // (d) Flat shimmering crown ring so the heart radiates magic straight from Top View!
    for (; i < glitterCount; i++) {
      const a = ((i - 1060) / (glitterCount - 1060)) * Math.PI * 2
      const rad = (1.6 + (R() - 0.5) * 0.35) * scale
      const y = (R() - 0.5) * 0.22
      pos.set([Math.cos(a) * rad, y, Math.sin(a) * rad], i * 3)
      seed.set([R() * 6.28, 2.4 + R() * 3.5, 0.65 + R() * 0.9, R() < 0.55 ? 1.0 : 0.0], i * 4)
    }

    const gGeo = new THREE.BufferGeometry()
    gGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    gGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))

    const gMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: windUniforms.uTime,
        uPx: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uPx;
        attribute vec4 aSeed;
        varying float vTwinkle;
        varying float vPal;
        void main() {
          vec3 p = position;
          float w = uTime * (0.55 + aSeed.y * 0.1) + aSeed.x;
          p.y += sin(w) * 0.055;
          p.x += cos(w * 0.85) * 0.03;
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
          float twinkle = 0.28 + 0.72 * pow(max(0.0, sin(uTime * aSeed.y + aSeed.x)), 5.0);
          vTwinkle = twinkle;
          vPal = aSeed.w;
          float dist = max(-mv.z, 2.0);
          gl_PointSize = clamp(aSeed.z * uPx * 135.0 / dist * (0.8 + 0.55 * twinkle), 1.8, 22.0 * uPx);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vTwinkle;
        varying float vPal;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float core = smoothstep(0.5, 0.0, d);
          core *= core;
          // crisp 4-point diamond star glint
          float crossA = smoothstep(0.065, 0.0, abs(uv.x)) * smoothstep(0.5, 0.0, abs(uv.y));
          float crossB = smoothstep(0.065, 0.0, abs(uv.y)) * smoothstep(0.5, 0.0, abs(uv.x));
          float glint = max(crossA, crossB) * 0.85;
          vec3 rose = vec3(1.0, 0.32, 0.64);
          vec3 pearl = vec3(1.0, 0.94, 0.97);
          vec3 gold = vec3(1.0, 0.84, 0.48);
          vec3 col = vPal < 0.25 ? rose : (vPal < 0.75 ? pearl : gold);
          col = mix(col, vec3(1.0), smoothstep(0.16, 0.0, d) * 0.65);
          float intensity = (core * 0.95 + glint) * (0.75 + 2.2 * vTwinkle);
          gl_FragColor = vec4(col * intensity, 1.0);
        }
      `,
    })

    // 5. Tiny floating glowing micro-hearts drifting gently around & upward
    const miniCount = 56
    const mPos = new Float32Array(miniCount * 3)
    const mSeed = new Float32Array(miniCount * 4) // phase, speed, size, tint
    for (let j = 0; j < miniCount; j++) {
      const a = R() * Math.PI * 2
      const rad = (1.1 + R() * 1.45) * scale
      mPos.set([Math.cos(a) * rad, (R() - 0.5) * 2.2 * scale, Math.sin(a) * rad], j * 3)
      mSeed.set([R() * 6.28, 0.35 + R() * 0.55, 0.8 + R() * 0.75, R()], j * 4)
    }
    const mGeo = new THREE.BufferGeometry()
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3))
    mGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 4))

    const mMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: windUniforms.uTime,
        uPx: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      },
      vertexShader: /* glsl */ `
        uniform float uTime, uPx;
        attribute vec4 aSeed;
        varying float vAlpha;
        varying float vTint;
        void main() {
          vec3 p = position;
          float cycle = fract(uTime * aSeed.y * 0.22 + aSeed.x / 6.28318);
          p.y += (cycle - 0.5) * 3.8;
          p.x += sin(uTime * 1.1 + aSeed.x) * 0.28;
          p.z += cos(uTime * 0.9 + aSeed.x * 1.3) * 0.28;
          vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0);
          float fade = smoothstep(0.0, 0.18, cycle) * smoothstep(1.0, 0.78, cycle);
          vAlpha = fade * (0.7 + 0.3 * sin(uTime * 3.2 + aSeed.x));
          vTint = aSeed.w;
          float dist = max(-mv.z, 2.0);
          gl_PointSize = clamp(aSeed.z * uPx * 280.0 / dist, 4.0, 28.0 * uPx);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vTint;
        void main() {
          // crisp heart SDF inside each point sprite
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          p.y = -p.y;
          p.y += 0.14;
          p *= 1.38;
          float x2 = p.x * p.x;
          float a = x2 + p.y * p.y - 0.88;
          float f = a * a * a - x2 * p.y * p.y * p.y;
          if (f > 0.0) discard;
          float edge = smoothstep(0.0, -0.09, f);
          vec3 pink = vec3(1.0, 0.36, 0.66);
          vec3 blush = vec3(1.0, 0.72, 0.84);
          vec3 col = mix(pink, blush, vTint);
          gl_FragColor = vec4(col * edge * vAlpha * 1.85, edge * vAlpha);
        }
      `,
    })

    return {
      coreGeo, coreMat,
      ribbonGeo, ribbonMat,
      auraTex,
      glitter: new THREE.Points(gGeo, gMat),
      miniHearts: new THREE.Points(mGeo, mMat),
      gGeo, gMat, mGeo, mMat,
    }
  }, [scale])

  useEffect(() => () => {
    assets.coreGeo.dispose()
    assets.coreMat.dispose()
    assets.ribbonGeo.dispose()
    assets.ribbonMat.dispose()
    assets.auraTex.dispose()
    assets.gGeo.dispose()
    assets.gMat.dispose()
    assets.mGeo.dispose()
    assets.mMat.dispose()
  }, [assets])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const beat = heartbeat(t)

    if (group.current) {
      group.current.position.y = height + Math.sin(t * 0.9) * 0.38
      group.current.rotation.y = t * 0.28
      group.current.rotation.z = Math.sin(t * 0.55) * 0.04
    }
    if (coreRef.current) {
      coreRef.current.scale.setScalar(1 + beat * 0.085)
    }
    assets.coreMat.emissiveIntensity = 0.5 + beat * 0.65
    if (haloRingRef.current) {
      haloRingRef.current.scale.setScalar(1 + beat * 0.05)
      haloRingRef.current.rotation.z = Math.sin(t * 0.45) * 0.08
    }
    if (auraRef.current) {
      const aScale = scale * (4.1 + beat * 0.55)
      auraRef.current.scale.set(aScale, aScale, 1)
      auraRef.current.material.opacity = 0.52 + beat * 0.2
    }
  })

  return (
    <group ref={group} position={[0, height, 0]}>
      {/* Soft glowing romantic aura behind the heart */}
      <sprite ref={auraRef} scale={[scale * 4.2, scale * 4.2, 1]} renderOrder={-1}>
        <spriteMaterial
          map={assets.auraTex}
          transparent
          opacity={0.56}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>

      {/* Beveled rose-crystal 3D heart jewel with realistic double-beat pulse */}
      <mesh ref={coreRef} geometry={assets.coreGeo} material={assets.coreMat} />

      {/* Delicate floating rose-gold ribbon outline */}
      <mesh ref={haloRingRef} geometry={assets.ribbonGeo} material={assets.ribbonMat} />

      {/* Crisp glitter contour, twin stardust ribbons & overhead crown sparkle ring */}
      <primitive object={assets.glitter} />

      {/* Tiny drifting glowing micro-hearts rising gently into the sky */}
      <primitive object={assets.miniHearts} />
    </group>
  )
}
