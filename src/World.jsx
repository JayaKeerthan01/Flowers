import { useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette, DepthOfField } from '@react-three/postprocessing'
import { useRef } from 'react'
import { Terrain, Grass, SpriteFlowers, LeafSprites, SpriteScale, Sky, Clouds, SUN, FOG } from './world/Landscape'
import GardenBorders from './world/GardenBorders'
import SkyHeart from './world/SkyHeart'
import { Pollen, DriftingPetals, LightRays } from './world/Atmosphere'
import Flowers from './flowers/Flowers'
import PhotoFlowers from './garden/PhotoFlowers'
import Butterflies from './creatures/Butterflies'
import Bees from './creatures/Bees'
import Insects from './creatures/Insects'
import Rabbits from './creatures/Rabbits'
import CuteAnimals from './creatures/CuteAnimals'
import CameraDirector from './camera/CameraDirector'
import { windUniforms } from './shaders/wind'
import { live } from './store'
import { REEL, reel, tod } from './night/tod'
import { NightGrade } from './night/NightGrade'
import Fireflies from './night/Fireflies'
import NightFlowers from './night/NightFlowers'
import FireflyHearts from './night/FireflyHearts'
import DayNightFlowers from './night/DayNightFlowers'
import RealGrass from './night/RealGrass'
import { ReelDriver, ReelCamera, updateOverlay } from './night/Reel'
import * as THREE from 'three'

const QUALITY = {
  low: { flowers: 0.55, grass: 28000, sprites: 75000, leaves: 35000, butterflies: 14, bees: 10, dragonflies: 8, ladybugs: 10, rabbits: 8, shadows: 512, dof: false },
  medium: { flowers: 0.85, grass: 44000, sprites: 130000, leaves: 55000, butterflies: 20, bees: 14, dragonflies: 12, ladybugs: 14, rabbits: 10, shadows: 1024, dof: false },
  high: { flowers: 1.05, grass: 60000, sprites: 190000, leaves: 72000, butterflies: 26, bees: 18, dragonflies: 14, ladybugs: 16, rabbits: 12, shadows: 1024, dof: false },
}
const WANT_DOF = new URLSearchParams(window.location.search).get('dof') === '1' // ?dof=1 enables heavy bokeh DoF

function Clock() {
  useFrame((_, dt) => {
    live.time = REEL ? 40 + reel.t : live.time + Math.min(dt, 0.05)   // reel mode: time comes from the frame number
    windUniforms.uTime.value = live.time
    if (REEL) updateOverlay(reel.t)
  }, -10)
  return null
}

const SUNSET_C = new THREE.Color('#ff7a4a'), MOON_C = new THREE.Color('#bcd0ff')
/** warm sun whose shadow frustum follows the camera (rabbits and butterflies cast soft shadows) */
function Sun({ mapSize }) {
  const light = useRef()
  useFrame(({ camera }) => {
    const l = light.current
    if (!l) return
    l.target.position.set(camera.position.x, camera.position.y - 1, camera.position.z - 6)
    l.position.copy(l.target.position).addScaledVector(SUN, 40)
    l.target.updateMatrixWorld()
    const n = tod.uNight.value, d = tod.uDusk.value
    l.intensity = 2.3 * (1 - 0.35 * d) * (1 - 0.25 * n)
    l.color.set('#ffb877').lerp(SUNSET_C, d).lerp(MOON_C, n)
  })
  return (
    <directionalLight
      ref={light} intensity={2.3} color="#ffb877" castShadow
      shadow-mapSize={[mapSize, mapSize]} shadow-bias={-0.0004} shadow-normalBias={0.02}
      shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={90}
    />
  )
}

const FX = new URLSearchParams(window.location.search).get('fx') !== '0' // ?fx=0 turns off post effects (debugging)

export default function World({ quality = 'high' }) {
  const q = QUALITY[quality] || QUALITY.high
  return (
    <>
      <Clock />
      <SpriteScale />
      <fog attach="fog" args={[FOG.color, FOG.near, FOG.far]} />
      <hemisphereLight args={['#ffd9b4', '#4f6a2a', 1.05]} />
      <Sun mapSize={q.shadows} />
      <Sky />
      <Clouds />
      <Terrain />
      <GardenBorders />
      <SkyHeart height={10.2} scale={2.0} />
      <Grass count={REEL ? Math.round(q.grass * 0.45) : q.grass} />
      {REEL && !location.search.includes('nog') && <RealGrass />}
      <LeafSprites count={q.leaves} />
      <SpriteFlowers count={q.sprites} />
      {/* hand-built 3D flowers populate the separated Rose, Sunflower, Lilies & Other Flowers gardens */}
      {!REEL && <Flowers density={q.flowers} />}
      <PhotoFlowers quality={quality} />
      {!REEL && <Rabbits count={q.rabbits} />}
      {!REEL && <CuteAnimals />}
      {!location.search.includes('nob') && <Butterflies count={q.butterflies} />}
      {!REEL && <Bees count={q.bees} />}
      {!REEL && <Insects dragonflies={q.dragonflies} ladybugs={q.ladybugs} />}
      <Pollen />
      <DriftingPetals />
      <LightRays />
      {REEL ? <><ReelDriver /><ReelCamera /></> : <CameraDirector />}
      {REEL && <DayNightFlowers />}
      <NightFlowers />
      <Fireflies />
      {REEL && <FireflyHearts />}
      {FX && <EffectComposer multisampling={0}>
        {WANT_DOF ? <DepthOfField worldFocusDistance={4.5} worldFocusRange={9} bokehScale={2.2} /> : <></>}
        <NightGrade />
        <Bloom mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.28} intensity={0.42} radius={0.6} />
        <Vignette eskil={false} offset={0.36} darkness={0.38} />
      </EffectComposer>}
    </>
  )
}
