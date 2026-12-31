import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { tod, MOON, NIGHT_TINT } from '../night/tod'
import { heightAt, groundColor, rng, edgeMargin, zoneAt, PLAZA } from './terrain'
import { windUniforms, windGLSL } from '../shaders/wind'

// golden hour: a low sun ahead and to the left of the walk, so flowers are backlit like the reference photos
export const SUN = new THREE.Vector3(-0.5, 0.2, -0.84).normalize()
export const FOG = { color: new THREE.Color('#ecd0aa'), near: 42, far: 340 }
const fogNear = FOG.near.toFixed(1), fogFar = FOG.far.toFixed(1)

/** pixels per world unit at distance 1 — keeps sprite sizes physically correct on any screen */
export const spriteUniforms = { uScale: { value: 600 }, uFog: { value: FOG.color } }
export function SpriteScale() {
  const { size, camera, viewport } = useThree()
  useFrame(() => {
    spriteUniforms.uScale.value = (size.height * viewport.dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360))
  })
  return null
}

/* ---------------------------------------------------------------- ground */
export function Terrain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(820, 820, 176, 176)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color()
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), h = heightAt(x, z)
      p.setY(i, h)
      groundColor(x, z, h, c).toArray(col, i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} metalness={0} />
    </mesh>
  )
}

/* ---------------------------------------------------------------- grass between the flowers */
const grassVert = /* glsl */ `
  ${windGLSL}
  attribute vec4 aOffset;
  attribute vec3 aShape;
  varying float vK; varying float vSeed; varying float vFog; varying float vLight; varying float vBack;
  uniform vec3 uSun;
  void main() {
    float k = position.y;
    vec3 p = vec3(position.x * aShape.y * (1.0 - k * 0.85), k * aShape.x, 0.0);
    float c = cos(aOffset.w), s = sin(aOffset.w);
    p = vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
    vec3 wp = aOffset.xyz + p;
    float flex = 0.5 * aShape.x;
    vec2 off = windAt(aOffset.xz, k, flex, uTime) + pointerPush(aOffset.xz, k, flex * 1.8);
    wp.xz += off;
    wp.y -= dot(off, off) * 0.5;
    vK = k; vSeed = aShape.z;
    vec3 n = normalize(vec3(-s, 0.35, c));
    vLight = 0.55 + 0.45 * abs(dot(n, uSun));
    vBack = pow(max(dot(normalize(wp - cameraPosition), uSun), 0.0), 5.0) * k;
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    vFog = smoothstep(${fogNear}, ${fogFar}, -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`
const grassFrag = /* glsl */ `
  varying float vK; varying float vSeed; varying float vFog; varying float vLight; varying float vBack;
  uniform vec3 uFog;
  void main() {
    vec3 base = mix(vec3(0.06, 0.2, 0.04), vec3(0.14, 0.34, 0.07), vSeed);
    vec3 tip = mix(vec3(0.42, 0.68, 0.2), vec3(0.64, 0.76, 0.3), vSeed * vSeed);
    vec3 col = pow(mix(base, tip, pow(max(vK, 0.0), 0.9)), vec3(2.2)) * vLight;
    col += vec3(0.75, 0.62, 0.22) * vBack * 0.9; // sunlight through the blades
    gl_FragColor = vec4(mix(col, uFog, vFog), 1.0);
  }
`
export function Grass({ count = 75000 }) {
  const mesh = useMemo(() => {
    const blade = new THREE.BufferGeometry()
    const segs = 2, pos = [], idx = []
    for (let i = 0; i <= segs; i++) {
      const k = i / segs
      pos.push(-0.5, k, 0, 0.5, k, 0)
      if (i < segs) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    }
    pos.push(0, 1.05, 0)
    idx.push(segs * 2, segs * 2 + 1, segs * 2 + 2)
    blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    blade.setIndex(idx)
    const g = new THREE.InstancedBufferGeometry().copy(blade)
    const R = rng(31)
    const off = new Float32Array(count * 4), shp = new Float32Array(count * 3)
    let n = 0
    for (let tries = 0; n < count && tries < count * 3; tries++) {
      const ang = R() * Math.PI * 2
      const rad = 5.4 + Math.pow(R(), 0.72) * 38
      const x = Math.cos(ang) * rad
      const z = Math.sin(ang) * rad
      // keep the central plaza, 6 radial walkways, and hexagonal ring crystal clear
      if (edgeMargin(x, z) < 0.14) continue
      off.set([x, heightAt(x, z) - 0.02, z, R() * Math.PI], n * 4)
      shp.set([0.13 + R() * 0.22, 0.03 + R() * 0.022, R()], n * 3)
      n++
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 4))
    g.setAttribute('aShape', new THREE.InstancedBufferAttribute(shp, 3))
    g.instanceCount = n
    const mat = new THREE.ShaderMaterial({
      vertexShader: grassVert, fragmentShader: grassFrag, side: THREE.DoubleSide,
      uniforms: { ...windUniforms, uSun: { value: SUN }, uFog: { value: FOG.color } },
    })
    const m = new THREE.Mesh(g, mat)
    m.frustumCulled = false
    return m
  }, [count])
  return <primitive object={mesh} />
}

/* ---------------------------------------------------------------- point-sprite flowers in a 3D volume */
// Every sprite is drawn as a real flower in the fragment shader: n petals of its own shape,
// a contrasting centre, shading from base to tip. They float at stem height (0.25–1.4 m), so the
// garden has depth: near sprites tower beside you, far ones knit into a colourful carpet.
const spriteFlowerVert = /* glsl */ `
  ${windGLSL}
  uniform float uScale;
  attribute vec3 aCol, aCentre;
  attribute vec4 aShape; // size (m), petals, roundness, rotation
  attribute float aStem;
  varying vec3 vCol, vCentre; varying vec3 vShape; varying float vFog; varying float vGlow;
  void main() {
    vec3 p = position;
    vec2 root = p.xz;
    float k = clamp(aStem / 1.2, 0.2, 1.2);
    vec2 off = windAt(root, k, 0.16 * aStem, uTime) + pointerPush(root, k, 0.35 * aStem);
    p.xz += off;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float d = -mv.z;
    gl_PointSize = clamp(aShape.x * uScale / d, 0.0, 108.0);
    if (gl_PointSize < 1.3) gl_PointSize = d > 280.0 ? 0.0 : 1.3;
    vFog = smoothstep(${fogNear}, ${fogFar}, d);
    vGlow = uPointerOn * smoothstep(2.4, 0.0, length(root - uPointer.xz));
    vCol = aCol; vCentre = aCentre; vShape = aShape.yzw;
    gl_Position = projectionMatrix * mv;
  }
`
const spriteFlowerFrag = /* glsl */ `
  uniform vec3 uFog;
  varying vec3 vCol, vCentre; varying vec3 vShape; varying float vFog; varying float vGlow;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    q.y = -q.y;
    float r = length(q);
    float a = atan(q.y, q.x) + vShape.z;
    float n = vShape.x;
    // petal outline: lobes around the centre, roundness controls pointed vs rounded petals
    float lobe = pow(abs(cos(a * n * 0.5)), vShape.y);
    float edge = 0.32 + 0.68 * lobe;
    if (r > edge) discard;
    float centreR = 0.26;
    vec3 c;
    if (r < centreR) {
      c = vCentre * (0.75 + 0.5 * (1.0 - r / centreR)) ;
    } else {
      float t = (r - centreR) / (edge - centreR);
      c = vCol * (0.62 + 0.5 * t) * (0.85 + 0.15 * lobe);
      c *= 1.0 - 0.25 * smoothstep(0.85, 1.0, r / edge);
    }
    c *= 1.0 + vGlow * 0.4;
    gl_FragColor = vec4(mix(c, uFog, vFog), 1.0);
  }
`
const SPRITE_SPECIES = [
  // petal colour(s), centre, petals, roundness, size range, stem range
  { cols: ['#d62818', '#eb4a28', '#f57c58', '#f8a882', '#b5141c'], centre: '#24121a', n: 4, round: 0.6, size: [0.16, 0.26], stem: [0.6, 1.0] },     // 0: poppy
  { cols: ['#7a0b1d', '#a8122b', '#cf1838', '#e63a64', '#f278a4', '#ffbad2', '#fff0f4'], centre: '#6e0c24', n: 10, round: 0.85, size: [0.19, 0.3], stem: [0.55, 0.9] }, // 1: ALL roses (red, pink & blush)
  { cols: ['#ffffff', '#fcfbf4', '#fff9e6', '#f5f2e8'], centre: '#f2c21b', n: 16, round: 2.5, size: [0.12, 0.18], stem: [0.35, 0.7] },                 // 2: daisy
  { cols: ['#ffc21a', '#ffae00', '#ffd84d', '#f2a400', '#ffe169'], centre: '#3a2210', n: 18, round: 2.8, size: [0.28, 0.44], stem: [1.05, 1.5] },        // 3: sunflower
  { cols: ['#8a66d8', '#a182e6', '#724ec4', '#bfa8f2', '#6a48b8'], centre: '#5a3ca8', n: 8, round: 4, size: [0.1, 0.15], stem: [0.5, 1.0] },             // 4: lavender
  { cols: ['#315ae0', '#4f7ef2', '#7ba2ff', '#2744b8', '#9ec0ff'], centre: '#26246a', n: 9, round: 1.8, size: [0.11, 0.16], stem: [0.45, 0.8] },         // 5: cornflower
  { cols: ['#f59ac4', '#c81c68', '#f8f2ee', '#c792e0', '#ffbedb'], centre: '#f2b81c', n: 8, round: 0.8, size: [0.14, 0.22], stem: [0.7, 1.2] },          // 6: cosmos
  { cols: ['#f27a10', '#f7981c', '#ffb628', '#e66208', '#ffc942'], centre: '#c95a08', n: 14, round: 0.7, size: [0.12, 0.18], stem: [0.35, 0.65] },       // 7: marigold
  { cols: ['#ffffff', '#fcf9f2', '#f7b2d0', '#e6639e', '#ffbedb', '#ffbc9a', '#fff1c4'], centre: '#d97828', n: 6, round: 1.35, size: [0.2, 0.32], stem: [0.65, 1.0] }, // 8: ALL lilies (white, pink & coral)
  { cols: ['#5e34b8', '#7c50de', '#9c78eb', '#4c269e', '#c2a4ff'], centre: '#f2c23a', n: 6, round: 1.0, size: [0.14, 0.2], stem: [0.6, 0.95] },          // 9: iris
  { cols: ['#ffe14a', '#ff9ec8', '#9fc4ff', '#c79cff', '#ffffff', '#ffb36a'], centre: '#f0b020', n: 5, round: 0.8, size: [0.09, 0.13], stem: [0.25, 0.5] }, // 10: meadow
  { cols: ['#e02e4b', '#ff6488', '#ff9ec0', '#ffd83a', '#fff6e0', '#b87ce8'], centre: '#e0c050', n: 6, round: 0.72, size: [0.13, 0.2], stem: [0.5, 0.82] }, // 11: tulips
]
const ZONE_TO_SPECIES = {
  roses: 1,
  sunflowers: 3,
  lilies: 8,
  tulips: 11,
  lavender: 4,
  poppies: 0,
  cosmos: 6,
  marigolds: 7,
  daisies: 2,
  cornflowers: 5,
  iris: 9,
  meadow: 10,
}
export function SpriteFlowers({ count = 180000 }) {
  const pts = useMemo(() => {
    const R = rng(55)
    const cols = SPRITE_SPECIES.map((s) => s.cols.map((h) => new THREE.Color(h)))
    const centres = SPRITE_SPECIES.map((s) => new THREE.Color(s.centre))
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), cen = new Float32Array(count * 3)
    const shape = new Float32Array(count * 4), stem = new Float32Array(count)
    let n = 0
    for (let tries = 0; n < count && tries < count * 3; tries++) {
      // endless 12-slice flower wheel stretching from the plaza rim to the horizon
      const ang = R() * Math.PI * 2
      const rad = PLAZA.r + 0.65 + Math.pow(R(), 1.35) * 265
      const x = Math.cos(ang) * rad
      const z = Math.sin(ang) * rad
      if (edgeMargin(x, z) < 0.42) continue
      if (rad < 31 && R() < 0.68) continue

      const zone = zoneAt(x, z)
      const si = ZONE_TO_SPECIES[zone]
      if (si === undefined) continue

      const sp = SPRITE_SPECIES[si]
      const pal = cols[si]
      const c = pal[Math.floor(R() * pal.length)]
      const shade = 0.88 + R() * 0.22
      const ce = centres[si]
      const st = (sp.stem[0] + R() * (sp.stem[1] - sp.stem[0])) * (si === 10 ? 1 : 1.1)
      pos.set([x, heightAt(x, z) + st, z], n * 3)
      col.set([c.r * shade, c.g * shade, c.b * shade], n * 3)
      cen.set([ce.r, ce.g, ce.b], n * 3)
      shape.set([(sp.size[0] + R() * (sp.size[1] - sp.size[0])) * 1.65, sp.n, sp.round, R() * 6.28], n * 4)
      stem[n] = st
      n++
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, n * 3), 3))
    g.setAttribute('aCol', new THREE.BufferAttribute(col.slice(0, n * 3), 3))
    g.setAttribute('aCentre', new THREE.BufferAttribute(cen.slice(0, n * 3), 3))
    g.setAttribute('aShape', new THREE.BufferAttribute(shape.slice(0, n * 4), 4))
    g.setAttribute('aStem', new THREE.BufferAttribute(stem.slice(0, n), 1))
    const mat = new THREE.ShaderMaterial({ vertexShader: spriteFlowerVert, fragmentShader: spriteFlowerFrag, uniforms: { ...windUniforms, ...spriteUniforms } })
    const p = new THREE.Points(g, mat)
    p.frustumCulled = false
    console.info('[garden] sprite flowers:', n)
    return p
  }, [count])
  return <primitive object={pts} />
}

/* ---------------------------------------------------------------- leaf sprites: foliage filling the volume */
const leafVert = /* glsl */ `
  ${windGLSL}
  uniform float uScale;
  attribute vec4 aLeaf; // size, rotation, shade, height
  varying float vRot; varying float vShade; varying float vFog;
  void main() {
    vec3 p = position;
    float k = clamp(aLeaf.w / 0.8, 0.1, 1.0);
    p.xz += windAt(p.xz, k, 0.12, uTime) + pointerPush(p.xz, k, 0.25);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float d = -mv.z;
    gl_PointSize = d > 110.0 ? 0.0 : clamp(aLeaf.x * uScale / d, 0.0, 96.0);
    vRot = aLeaf.y + sin(uTime * 2.0 + p.x * 3.0) * 0.12; // leaves flutter
    vShade = aLeaf.z;
    vFog = smoothstep(${fogNear}, ${fogFar}, d);
    gl_Position = projectionMatrix * mv;
  }
`
const leafFrag = /* glsl */ `
  uniform vec3 uFog;
  varying float vRot; varying float vShade; varying float vFog;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float c = cos(vRot), s = sin(vRot);
    q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    // pointed oval leaf with a midrib
    float w = 0.42 * (1.0 - q.y * q.y);
    if (abs(q.x) > w || abs(q.y) > 0.98) discard;
    vec3 dark = vec3(0.025, 0.12, 0.03), light = vec3(0.17, 0.42, 0.1);
    vec3 col = mix(dark, light, vShade) * (0.75 + 0.35 * (q.y * 0.5 + 0.5));
    col *= 1.0 - 0.35 * smoothstep(0.03, 0.0, abs(q.x));
    col *= 0.85 + 0.15 * (1.0 - abs(q.x) / w);
    gl_FragColor = vec4(mix(col, uFog, vFog), 1.0);
  }
`
export function LeafSprites({ count = 72000 }) {
  const pts = useMemo(() => {
    const R = rng(77)
    const pos = new Float32Array(count * 3), leaf = new Float32Array(count * 4)
    let n = 0
    for (let tries = 0; n < count && tries < count * 3; tries++) {
      const ang = R() * Math.PI * 2, rad = PLAZA.r + 0.5 + Math.pow(R(), 1.35) * 95
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad
      if (edgeMargin(x, z) < 0.35) continue
      const h = 0.05 + Math.pow(R(), 1.4) * 0.58
      pos.set([x, heightAt(x, z) + h, z], n * 3)
      leaf.set([0.08 + R() * 0.14, R() * 6.28, R() * (0.4 + 0.6 * h), h], n * 4)
      n++
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, n * 3), 3))
    g.setAttribute('aLeaf', new THREE.BufferAttribute(leaf.slice(0, n * 4), 4))
    const mat = new THREE.ShaderMaterial({ vertexShader: leafVert, fragmentShader: leafFrag, uniforms: { ...windUniforms, ...spriteUniforms } })
    const p = new THREE.Points(g, mat)
    p.frustumCulled = false
    return p
  }, [count])
  return <primitive object={pts} />
}

/* ---------------------------------------------------------------- sky and clouds */
export function Sky() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { uSun: { value: SUN }, uMoon: { value: MOON }, uDusk: tod.uDusk, uNight: tod.uNight, uTint: { value: NIGHT_TINT } },
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
        fragmentShader: `uniform vec3 uSun, uMoon, uTint; uniform float uDusk, uNight; varying vec3 vD;
          float hash3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          void main(){
            float h = max(vD.y, -0.05);
            float sd = max(dot(vD, uSun), 0.0);
            vec3 zen = vec3(0.45, 0.58, 0.8), mid = vec3(0.98, 0.8, 0.62), hor = mix(vec3(1.0, 0.8, 0.56), vec3(1.0, 0.68, 0.38), pow(sd, 3.0));
            vec3 c = mix(hor, mid, smoothstep(0.0, 0.12, h));
            c = mix(c, zen, pow(smoothstep(0.08, 0.75, h), 0.9));
            c += vec3(1.0, 0.72, 0.4) * pow(sd, 6.0) * 0.26 + vec3(1.0, 0.85, 0.6) * pow(sd, 60.0) * 0.6 + vec3(1.0, 0.95, 0.8) * pow(sd, 1800.0) * 3.0 * (1.0 - uNight);
            // sunset: the horizon burns orange-red, the sky above turns pink and violet
            vec3 dh = mix(vec3(1.0, 0.5, 0.26), vec3(1.0, 0.36, 0.2), pow(sd, 2.0)), dm = vec3(0.92, 0.46, 0.5), dz = vec3(0.3, 0.27, 0.55);
            vec3 cd = mix(dh, dm, smoothstep(0.0, 0.14, h));
            cd = mix(cd, dz, pow(smoothstep(0.1, 0.7, h), 0.8));
            cd += vec3(1.0, 0.55, 0.25) * pow(sd, 5.0) * 0.4;
            c = mix(c, cd, uDusk);
            vec3 lin = pow(c, vec3(2.2));
            // night: deep blue sky, stars and the moon (written so they come out right after the moonlight grade)
            vec3 nz = vec3(0.012, 0.016, 0.045), nh = vec3(0.05, 0.07, 0.14);
            vec3 nl = mix(nh, nz, pow(smoothstep(0.0, 0.6, h), 0.7)) / uTint;
            vec3 Vn = normalize(vD); vec3 g = Vn * 320.0; vec3 cell = floor(g); float r = hash3(cell);
            float star = step(0.9965, r) * smoothstep(0.5, 0.0, length(fract(g) - 0.5)) * (1.5 + 4.0 * hash3(cell + 7.0)) * smoothstep(0.03, 0.2, h);
            float md = dot(Vn, uMoon);
            float moon = smoothstep(0.99955, 0.99962, md);
            // a few soft grey "seas" on the moon's face
            vec3 mq = Vn - uMoon * md;
            float sea = smoothstep(0.004, 0.012, length(mq * 1.0 - vec3(0.006, 0.004, 0.0))) * 0.25 + smoothstep(0.003, 0.009, length(mq + vec3(0.007, -0.005, 0.003))) * 0.2 + 0.55;
            vec3 moonC = vec3(1.0, 0.97, 0.9) * moon * 3.2 * sea;
            nl += vec3(star) + moonC + (vec3(0.6, 0.65, 0.8) * pow(max(md, 0.0), 2500.0) * 0.35 + vec3(0.3, 0.36, 0.55) * pow(max(md, 0.0), 40.0) * 0.12) / uTint;
            lin = mix(lin, nl, uNight);
            gl_FragColor = vec4(lin, 1.0);
          }`,
      }),
    []
  )
  return <mesh material={mat} scale={900} renderOrder={-10}><sphereGeometry args={[1, 48, 24]} /></mesh>
}

function cloudTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d'), R = rng(3)
  for (let i = 0; i < 26; i++) {
    const x = 90 + R() * 330, y = 120 + (R() - 0.3) * 70, r = 35 + R() * 60
    const grd = g.createRadialGradient(x, y - r * 0.2, 0, x, y, r)
    grd.addColorStop(0, 'rgba(255,255,255,0.95)')
    grd.addColorStop(0.55, 'rgba(250,252,255,0.7)')
    grd.addColorStop(1, 'rgba(235,242,250,0)')
    g.fillStyle = grd
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const CLOUD_DUSK = new THREE.Color('#ff9a8a')
export function Clouds() {
  const tex = useMemo(cloudTexture, [])
  const clouds = useMemo(() => {
    const R = rng(12)
    return Array.from({ length: 18 }, () => {
      const a = R() * Math.PI * 2, d = 300 + R() * 250
      return { x: Math.cos(a) * d, y: 110 + R() * 90, z: Math.sin(a) * d - 40, s: 110 + R() * 120, speed: 0.6 + R() * 0.9, o: 0.7 + R() * 0.25 }
    })
  }, [])
  const refs = useMemo(() => [], [])
  useFrame((_, dt) => {
    clouds.forEach((c, i) => {
      c.x += c.speed * dt
      if (c.x > 560) c.x = -560
      const r = refs[i]
      if (!r) return
      r.position.set(c.x, c.y, c.z)
      // sunset paints the clouds pink, and they thin out after dark so the moon and stars show
      r.material.opacity = c.o * (1 - 0.85 * tod.uNight.value)
      r.material.color.set('#ffd2b0').lerp(CLOUD_DUSK, tod.uDusk.value)
    })
  })
  return clouds.map((c, i) => (
    <sprite key={i} ref={(r) => (refs[i] = r)} position={[c.x, c.y, c.z]} scale={[c.s, c.s * 0.45, 1]} renderOrder={-5}>
      <spriteMaterial map={tex} color="#ffd2b0" transparent opacity={c.o} depthWrite={false} fog={false} />
    </sprite>
  ))
}
