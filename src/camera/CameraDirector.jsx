import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { heightAt, GARDENS } from '../world/terrain'
import { useValley, live, moveInput } from '../store'
import { windUniforms } from '../shaders/wind'
import { SPECIES } from '../flowers/geometry'

const damp = THREE.MathUtils.damp

// Named camera presets (spherical orbit around target):
//   pitch = ~1.52 is straight-down TOP VIEW over the entire 6-slice endless hexagon!
const VIEW_PRESETS = {
  top: { target: [0, 0, 0], yaw: 0.2, pitch: 1.51, dist: 78 },
  heart: { target: [0, 9.6, 0], yaw: 0.52, pitch: 0.14, dist: 16 },
  plaza: { target: [0, 1.8, 0], yaw: 0.52, pitch: 0.28, dist: 14 },
}

/**
 * Silky-smooth free-navigation camera for the endless 6-slice hexagonal garden:
 *  - Left-drag: smoothly orbit / tilt (all the way into straight-down Top View!)
 *  - Right-drag / Shift+drag / 2-finger pan: slide left/right/forward/back everywhere
 *  - Scroll wheel: smoothly zoom from close flower petals up to 135m Top View
 *  - WASD / Arrow keys: effortlessly glide forward / back / left / right anywhere
 *  - Q / E (or PageDown / PageUp): glide down / up smoothly
 *  - T: Top View   H: Sky Heart   1-6: jump straight to any of the 6 pure slices
 *  - On-screen directional pad: click/hold to move left, right, forward, back, up, down
 *  - Click any flower: glide in close to inspect it
 */
export default function CameraDirector() {
  const { camera, gl } = useThree()
  const focus = useValley((s) => s.focus)
  const garden = useValley((s) => s.garden)

  const s = useMemo(() => ({
    // desired target spherical state
    tx: 0, ty: 0, tz: 0, yawT: 0.2, pitchT: 1.51, distT: 78,
    // smoothed current spherical state
    cx: 0, cy: 0, cz: 0, yaw: 0.2, pitch: 1.51, dist: 78,
    // final camera world smoothing
    sPos: new THREE.Vector3(0, 78, 6),
    sLook: new THREE.Vector3(0, 0, 0),
    // flower close-up blend
    f: 0, focusPos: new THREE.Vector3(), focusLook: new THREE.Vector3(),
    // interaction state
    drag: null, moved: 0, pointerT: 0, init: false,
    keys: new Set(),
    tmpPos: new THREE.Vector3(), tmpLook: new THREE.Vector3(),
  }), [])

  const tmp = useMemo(() => ({
    a: new THREE.Vector3(), b: new THREE.Vector3(),
    ray: new THREE.Raycaster(), ndc: new THREE.Vector2(), q: new THREE.Vector3(),
  }), [])
  const fTween = useRef()
  const pTween = useRef()

  // Mark started smoothly right after initial mount so UI pills are immediately usable
  useEffect(() => {
    const id = setTimeout(() => useValley.getState().set({ started: true }), 300)
    return () => clearTimeout(id)
  }, [])

  // Smooth preset flights when clicking Top View / Sky Heart / any of the 6 slices
  useEffect(() => {
    if (garden === 'free') return
    pTween.current?.kill()

    let goal
    if (VIEW_PRESETS[garden]) {
      const p = VIEW_PRESETS[garden]
      goal = { tx: p.target[0], ty: p.target[1], tz: p.target[2], yawT: p.yaw, pitchT: p.pitch, distT: p.dist }
    } else if (GARDENS[garden]) {
      const g = GARDENS[garden]
      // orbit target sits inside the pure slice looking gently across its flowers toward the center & sky heart
      const tr = 15
      goal = {
        tx: g.dirX * tr,
        ty: g.species === 'sunflower' ? 1.15 : 0.75,
        tz: g.dirZ * tr,
        yawT: Math.atan2(g.dirX, g.dirZ),
        pitchT: 0.34,
        distT: 16,
      }
    }
    if (!goal) return

    // shortest-angle wrap for yaw so turning never spins awkwardly
    let dYaw = goal.yawT - s.yawT
    while (dYaw > Math.PI) dYaw -= Math.PI * 2
    while (dYaw < -Math.PI) dYaw += Math.PI * 2
    goal.yawT = s.yawT + dYaw

    pTween.current = gsap.to(s, {
      ...goal,
      duration: 1.55,
      ease: 'power3.inOut',
    })
  }, [garden, s])

  // Smooth focus zoom onto a clicked flower
  useEffect(() => {
    fTween.current?.kill()
    if (focus) {
      const h = focus.position
      const dir = tmp.a.set(camera.position.x - h.x, 0, camera.position.z - h.z)
      if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1)
      dir.normalize()
      s.focusLook.set(h.x, h.y + 0.02, h.z)
      s.focusPos.set(h.x + dir.x * 0.85, h.y + 0.36, h.z + dir.z * 0.85)
      fTween.current = gsap.to(s, { f: 1, duration: 1.25, ease: 'power3.inOut' })
    } else {
      fTween.current = gsap.to(s, { f: 0, duration: 1.1, ease: 'power3.inOut' })
    }
  }, [focus, camera, s, tmp])

  // Input listeners: drag orbit, right/shift-drag pan, wheel zoom, WASD/arrows, Q/E height, shortcuts
  useEffect(() => {
    const el = gl.domElement
    const cancelPreset = () => {
      pTween.current?.kill()
      if (useValley.getState().garden !== 'free') useValley.getState().set({ garden: 'free' })
    }
    const leaveFocus = () => useValley.getState().focus && useValley.getState().set({ focus: null })

    const pointerToRay = (e) => {
      const r = el.getBoundingClientRect()
      tmp.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      tmp.ray.setFromCamera(tmp.ndc, camera)
      return tmp.ray.ray
    }
    const groundHit = (ray) => {
      let prev = 0
      for (let t = 0.6; t < 90; t += t < 18 ? 0.5 : 1.8) {
        ray.at(t, tmp.q)
        if (tmp.q.y < heightAt(tmp.q.x, tmp.q.z) + 0.3) {
          ray.at((t + prev) * 0.5, tmp.q)
          return tmp.q
        }
        prev = t
      }
      return null
    }
    const nearestFlower = (ray) => {
      let best = null, bd = 1e9
      const heads = live.flowerHeads
      for (let i = 0; i < heads.length; i++) {
        const h = heads[i]
        tmp.b.set(h.x - camera.position.x, h.y - camera.position.y, h.z - camera.position.z)
        const along = tmp.b.dot(ray.direction)
        if (along < 0.35 || along > 22) continue
        const perp = Math.sqrt(Math.max(0, tmp.b.lengthSq() - along * along))
        const tol = 0.08 + 0.1 * h.s + along * 0.004
        if (perp < tol && along < bd) { bd = along; best = h }
      }
      return best
    }

    const onContext = (e) => e.preventDefault()
    const onWheel = (e) => {
      e.preventDefault()
      leaveFocus()
      cancelPreset()
      const factor = 1 + e.deltaY * 0.0011
      s.distT = THREE.MathUtils.clamp(s.distT * factor, 2.2, 135)
    }
    const onDown = (e) => {
      const pan = e.button === 2 || e.button === 1 || e.shiftKey
      s.drag = {
        x: e.clientX, y: e.clientY,
        yaw: s.yawT, pitch: s.pitchT,
        tx: s.tx, tz: s.tz,
        pan,
      }
      s.moved = 0
      el.setPointerCapture?.(e.pointerId)
    }
    const onMove = (e) => {
      if (s.drag) {
        const dx = e.clientX - s.drag.x, dy = e.clientY - s.drag.y
        s.moved = Math.max(s.moved, Math.hypot(dx, dy))
        if (s.moved > 3) {
          cancelPreset()
          leaveFocus()
        }
        if (s.drag.pan) {
          // slide parallel to ground relative to current camera yaw
          const panSpeed = Math.max(0.018, s.dist * 0.0017)
          const sinY = Math.sin(s.yaw), cosY = Math.cos(s.yaw)
          // screen-right vector = (cosY, 0, -sinY), screen-forward = (-sinY, 0, -cosY)
          s.tx = THREE.MathUtils.clamp(s.drag.tx - (dx * cosY - dy * sinY) * panSpeed, -220, 220)
          s.tz = THREE.MathUtils.clamp(s.drag.tz - (-dx * sinY - dy * cosY) * panSpeed, -220, 220)
        } else {
          // silky orbit: horizontal = rotate left/right, vertical = tilt from flower-level up to Top View!
          s.yawT = s.drag.yaw - dx * 0.0052
          s.pitchT = THREE.MathUtils.clamp(s.drag.pitch + dy * 0.0046, 0.08, 1.52)
        }
        el.style.cursor = 'grabbing'
        return
      }
      const hit = groundHit(pointerToRay(e))
      if (hit) {
        windUniforms.uPointer.value.copy(hit)
        s.pointerT = live.time
      }
      el.style.cursor = s.dist < 28 && nearestFlower(pointerToRay(e)) ? 'pointer' : 'grab'
    }
    const onUp = (e) => {
      const wasClick = s.drag && !s.drag.pan && s.moved < 6
      s.drag = null
      el.style.cursor = 'grab'
      if (!wasClick) return
      const h = nearestFlower(pointerToRay(e))
      if (h) {
        const sp = SPECIES[h.type]
        if (sp) {
          useValley.getState().set({
            focus: { name: sp.name, latin: sp.latin, position: { x: h.x, y: h.y, z: h.z }, id: Math.random() },
          })
        }
      } else leaveFocus()
    }

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase()
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault()
      s.keys.add(k)
      const st = useValley.getState()
      if (k === 'escape') leaveFocus()
      else if (k === 't') { leaveFocus(); st.set({ garden: 'top' }) }
      else if (k === 'h') { leaveFocus(); st.set({ garden: 'heart' }) }
      else if (k === '1') { leaveFocus(); st.set({ garden: 'roses' }) }
      else if (k === '2') { leaveFocus(); st.set({ garden: 'sunflowers' }) }
      else if (k === '3') { leaveFocus(); st.set({ garden: 'lilies' }) }
      else if (k === '4') { leaveFocus(); st.set({ garden: 'tulips' }) }
      else if (k === '5') { leaveFocus(); st.set({ garden: 'lavender' }) }
      else if (k === '6') { leaveFocus(); st.set({ garden: 'poppies' }) }
      else if (k === '7') { leaveFocus(); st.set({ garden: 'cosmos' }) }
      else if (k === '8') { leaveFocus(); st.set({ garden: 'marigolds' }) }
      else if (k === '9') { leaveFocus(); st.set({ garden: 'daisies' }) }
      else if (k === '0') { leaveFocus(); st.set({ garden: 'cornflowers' }) }
    }
    const onKeyUp = (e) => s.keys.delete(e.key.toLowerCase())

    // Touch pinch zoom + 2-finger pan
    let touchState = null
    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        const [a, b] = e.touches
        touchState = {
          dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
          mx: (a.clientX + b.clientX) * 0.5,
          my: (a.clientY + b.clientY) * 0.5,
        }
      }
    }
    const onTouchMove = (e) => {
      if (e.touches.length === 2 && touchState) {
        const [a, b] = e.touches
        const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        const mx = (a.clientX + b.clientX) * 0.5
        const my = (a.clientY + b.clientY) * 0.5
        cancelPreset()
        s.distT = THREE.MathUtils.clamp(s.distT * (touchState.dist / Math.max(d, 1)), 2.2, 135)
        const panSpeed = Math.max(0.02, s.dist * 0.002)
        const sinY = Math.sin(s.yaw), cosY = Math.cos(s.yaw)
        const dx = mx - touchState.mx, dy = my - touchState.my
        s.tx = THREE.MathUtils.clamp(s.tx - (dx * cosY - dy * sinY) * panSpeed, -220, 220)
        s.tz = THREE.MathUtils.clamp(s.tz - (-dx * sinY - dy * cosY) * panSpeed, -220, 220)
        touchState = { dist: d, mx, my }
      }
    }
    const onTouchEnd = () => { touchState = null }

    el.style.cursor = 'grab'
    el.addEventListener('contextmenu', onContext)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      el.removeEventListener('contextmenu', onContext)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [camera, gl, s, tmp])

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), t = live.time

    // Combine keyboard movement + on-screen directional pad
    let mx = moveInput.x
    let mz = moveInput.z
    let my = moveInput.y
    if (s.keys.has('w') || s.keys.has('arrowup')) mz += 1
    if (s.keys.has('s') || s.keys.has('arrowdown')) mz -= 1
    if (s.keys.has('d') || s.keys.has('arrowright')) mx += 1
    if (s.keys.has('a') || s.keys.has('arrowleft')) mx -= 1
    if (s.keys.has('e') || s.keys.has('pageup') || s.keys.has(' ')) my += 1
    if (s.keys.has('q') || s.keys.has('pagedown')) my -= 1

    if (mx !== 0 || mz !== 0 || my !== 0) {
      pTween.current?.kill()
      if (useValley.getState().garden !== 'free') useValley.getState().set({ garden: 'free' })
      if (useValley.getState().focus) useValley.getState().set({ focus: null })
      const boost = s.keys.has('shift') ? 2.1 : 1.0
      const speed = Math.max(8, s.dist * 0.65) * boost * dt
      const len = Math.hypot(mx, mz) || 1
      const nx = mx / Math.max(1, len), nz = mz / Math.max(1, len)
      const sinY = Math.sin(s.yaw), cosY = Math.cos(s.yaw)
      // move cleanly forward/back/left/right relative to current view orientation
      s.tx = THREE.MathUtils.clamp(s.tx + (-sinY * nz + cosY * nx) * speed, -220, 220)
      s.tz = THREE.MathUtils.clamp(s.tz + (-cosY * nz - sinY * nx) * speed, -220, 220)
      if (my !== 0) {
        s.ty = THREE.MathUtils.clamp(s.ty + my * speed * 0.6, 0, 42)
      }
    }

    // Silky critically-damped interpolation for target, angles & zoom
    const k = 7.2
    s.cx = damp(s.cx, s.tx, k, dt)
    s.cy = damp(s.cy, s.ty, k, dt)
    s.cz = damp(s.cz, s.tz, k, dt)
    s.yaw = damp(s.yaw, s.yawT, 7.5, dt)
    s.pitch = damp(s.pitch, s.pitchT, 7.5, dt)
    s.dist = damp(s.dist, s.distT, 6.5, dt)
    windUniforms.uPointerOn.value = damp(windUniforms.uPointerOn.value, t - s.pointerT < 1.3 ? 1 : 0, 3.5, dt)

    // Convert spherical orbit to world camera position + look target
    const cp = Math.cos(s.pitch), sp = Math.sin(s.pitch)
    const groundY = Math.max(0, heightAt(s.cx, s.cz))
    s.tmpLook.set(s.cx, groundY + s.cy, s.cz)
    s.tmpPos.set(
      s.cx + Math.sin(s.yaw) * cp * s.dist,
      Math.max(heightAt(s.cx + Math.sin(s.yaw) * cp * s.dist, s.cz + Math.cos(s.yaw) * cp * s.dist) + 0.6, s.tmpLook.y + sp * s.dist),
      s.cz + Math.cos(s.yaw) * cp * s.dist,
    )

    // Blend smoothly into a clicked flower close-up
    if (s.f > 0.001) {
      s.tmpPos.lerp(s.focusPos, s.f)
      s.tmpLook.lerp(s.focusLook, s.f)
    }

    if (!s.init) {
      s.sPos.copy(s.tmpPos)
      s.sLook.copy(s.tmpLook)
      s.init = true
    } else {
      const sk = 9.5
      s.sPos.set(
        damp(s.sPos.x, s.tmpPos.x, sk, dt),
        damp(s.sPos.y, s.tmpPos.y, sk, dt),
        damp(s.sPos.z, s.tmpPos.z, sk, dt),
      )
      s.sLook.set(
        damp(s.sLook.x, s.tmpLook.x, sk, dt),
        damp(s.sLook.y, s.tmpLook.y, sk, dt),
        damp(s.sLook.z, s.tmpLook.z, sk, dt),
      )
    }

    camera.position.copy(s.sPos)
    camera.lookAt(s.sLook)
  })

  return null
}
