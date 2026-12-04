import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg'
import Snacks, { MODELS } from './Snacks.jsx'
import { useScreenUI } from './ScreenUI.jsx'
import { useVend } from './store.js'
import { productAt } from './catalog.js'
import Spirals from './Spirals.jsx'
import { getTextures } from './textures.js'


import { P, SHELF_COUNT, shelfZ } from './coords.js'
const boxFrom = (mn, mx) => ({
  pos: P((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2),
  size: [mx[0] - mn[0], mx[2] - mn[2], mx[1] - mn[1]],
})

// Dimensions copied from the Blender model (metres)
const W = 1.45, D = 0.9, H = 1.95
const x0 = -W / 2, x1 = W / 2, yf = -D / 2, yb = D / 2
const zb = 0.08, xs = 0.27
export const SCREEN = { x0: 0.304, x1: 0.704, z0: 1.075, z1: 1.786 }

const T = getTextures()
// in the showcase film the glass is drawn as a clear reflective sheet (refraction is very slow to render without a GPU)
const FILM_GLASS = typeof location !== 'undefined' && location.search.includes('film')
export const M = {
  // satin powder coat with fine orange-peel texture
  white: new THREE.MeshPhysicalMaterial({
    color: '#eceeec', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.25,
    normalMap: T.peel, normalScale: new THREE.Vector2(0.12, 0.12),
  }),
  // brushed aluminium
  alu: new THREE.MeshPhysicalMaterial({ color: '#cfd2d6', metalness: 1, roughness: 0.28, anisotropy: 0.7 }),
  inner: new THREE.MeshStandardMaterial({ color: '#e4e4e4', roughness: 0.35 }),
  dark: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 }),
  bin: new THREE.MeshStandardMaterial({ color: '#2b2c2e', roughness: 0.6 }),
  // smoked plastic push flap of the pickup tray
  flap: new THREE.MeshPhysicalMaterial({ color: '#1d1e20', roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.1 }),
  seam: new THREE.MeshStandardMaterial({ color: '#b9bbb9', roughness: 0.6 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#ececec', metalness: 1, roughness: 0.12 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#0b0b0b', roughness: 0.8 }),
  led: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e6', emissiveIntensity: 4, toneMapped: false }),
  // real glass: refracts and reflects
  glass: FILM_GLASS
    ? new THREE.MeshPhysicalMaterial({ color: '#f2fbf9', transparent: true, opacity: 0.12, roughness: 0, clearcoat: 1, envMapIntensity: 1.4, depthWrite: false })
    : new THREE.MeshPhysicalMaterial({
      color: '#f2fbf9', transmission: 1, thickness: 0.006, ior: 1.52, roughness: 0, metalness: 0,
      envMapIntensity: 1.4, specularIntensity: 1,
    }),
}

function geo(size, r) {
  return r ? new RoundedBoxGeometry(size[0], size[1], size[2], 3, r) : new THREE.BoxGeometry(...size)
}
function brush(mn, mx, mat, r = 0) {
  const { pos, size } = boxFrom(mn, mx)
  const b = new Brush(geo(size, r), mat)
  b.position.set(...pos)
  b.updateMatrixWorld()
  return b
}
function carve(base, cutters) {
  const ev = new Evaluator()
  ev.useGroups = true
  let out = base
  for (const c of cutters) out = ev.evaluate(out, c, SUBTRACTION)
  out.castShadow = out.receiveShadow = true
  return out
}

function Box({ mn, mx, mat, r = 0, ...rest }) {
  const { pos, size } = boxFrom(mn, mx)
  const g = useMemo(() => geo(size, r), [size.join(), r])
  return <mesh geometry={g} material={mat} position={pos} castShadow receiveShadow {...rest} />
}
function Cyl({ at, r, h, axis = 'z', mat, seg = 32 }) {
  // axis in Blender terms: 'y' = pointing out of the front, 'x' = sideways, 'z' = up
  const rot = axis === 'y' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, Math.PI / 2] : [0, 0, 0]
  return (
    <mesh position={P(...at)} rotation={rot} material={mat} castShadow receiveShadow>
      <cylinderGeometry args={[r, r, h, seg]} />
    </mesh>
  )
}

// The interactive touchscreen: the UI is drawn on a canvas (ScreenUI.jsx); clicks are mapped
// from the point hit on the screen (uv) to its buttons.
const pointer = (on) => { document.body.style.cursor = on ? 'pointer' : 'auto' }
function Screen() {
  const { texture, find } = useScreenUI()
  const mat = useMemo(
    () => new THREE.MeshPhysicalMaterial({
      color: '#000', emissive: '#fff', emissiveMap: texture, emissiveIntensity: 0.95,
      roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, toneMapped: false,
    }), [texture])
  const w = SCREEN.x1 - SCREEN.x0, h = SCREEN.z1 - SCREEN.z0
  return (
    <group>
      <Box mn={[SCREEN.x0, yf - 0.045, SCREEN.z0]} mx={[SCREEN.x1, yf - 0.04, SCREEN.z1]} mat={M.dark} />
      <mesh position={P((SCREEN.x0 + SCREEN.x1) / 2, yf - 0.0465, (SCREEN.z0 + SCREEN.z1) / 2)} material={mat}
        onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); find(e.uv)?.run() }}
        onPointerMove={(e) => pointer(!!find(e.uv))} onPointerOut={() => pointer(false)}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  )
}

// ---- Pickup tray at the bottom (behind the lower panel) ----
const OPEN = { x0: -0.56, x1: 0.13, z0: 0.23, z1: 0.45 }                        // opening in the lower panel
const BIN = { mn: [-0.6, yf - 0.1, 0.2], mx: [0.17, yf + 0.33, 0.47] }          // tray cavity in the cabinet
const BIN_HINGE = P((OPEN.x0 + OPEN.x1) / 2, yf - 0.022, OPEN.z1 - 0.002)

function pushLabel() {
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 64 })
  const g = c.getContext('2d')
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = 'bold 40px Arial, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PUSH', 128, 34)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })
}

// The push flap swings in when snacks are waiting; the snacks lie in the tray. Click either to collect.
function PickupTray() {
  const flap = useRef(), angle = useRef(0)
  const phase = useVend((s) => s.phase)
  const delivered = useVend((s) => s.delivered)
  const label = useMemo(pushLabel, [])
  useFrame((_, dt) => {
    angle.current = THREE.MathUtils.damp(angle.current, phase === 'collect' ? 1.35 : 0, 5, Math.min(dt, 0.05))
    if (flap.current) flap.current.rotation.x = angle.current          // bottom edge swings into the machine
  })
  const collect = (e) => { e.stopPropagation(); useVend.getState().collect() }
  const waiting = phase === 'collect'
  return (
    <group onClick={collect} onPointerOver={() => pointer(waiting)} onPointerOut={() => pointer(false)}>
      <group ref={flap} position={BIN_HINGE}>
        <group position={BIN_HINGE.map((v) => -v)}>
          <Box mn={[OPEN.x0 + 0.004, yf - 0.028, OPEN.z0 + 0.004]} mx={[OPEN.x1 - 0.004, yf - 0.016, OPEN.z1 - 0.004]} mat={M.flap} r={0.004} />
          <mesh position={P((OPEN.x0 + OPEN.x1) / 2, yf - 0.0295, OPEN.z0 + 0.06)} material={label}>
            <planeGeometry args={[0.12, 0.03]} />
          </mesh>
        </group>
      </group>
      {waiting && delivered.slice(0, 6).map((code, i) => {
        const m = MODELS[productAt(code)]
        const x = OPEN.x0 + 0.1 + (i % 6) * 0.1, y = yf + 0.08 + (i % 2) * 0.06
        return (
          <mesh key={i} geometry={m.geometry} material={m.material} castShadow
            position={P(x, y, BIN.mn[2] + 0.03)} rotation={[-Math.PI / 2 + 0.08, 0, ((i * 37) % 7 - 3) * 0.12]} />
        )
      })}
    </group>
  )
}

// Glass door hinge: left edge of the window frame, at its front face (three.js coords)
const HINGE = [x0 + 0.02, 0, -(yf - 0.045)]
const DOOR_OPEN = 1.85          // radians, about 106 degrees
const TRAY_OUT = 0.34           // metres each shelf slides forward

// Door swings open first, then shelves slide out top to bottom; closing runs in reverse.
function useServiceAnimation(open) {
  const door = useRef(), trays = useRef([])
  const angle = useRef(0), out = useRef(Array(SHELF_COUNT).fill(0))
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05)
    const shelvesIn = out.current.every((o) => o < 0.01)
    const doorTarget = open ? DOOR_OPEN : shelvesIn ? 0 : angle.current
    angle.current = THREE.MathUtils.damp(angle.current, doorTarget, 4, d)
    if (door.current) door.current.rotation.y = -angle.current
    for (let i = 0; i < SHELF_COUNT; i++) {
      // top shelf first when opening, bottom first when closing
      const order = SHELF_COUNT - 1 - i
      const ready = angle.current > 1.2 + order * 0.08
      const target = open && ready ? TRAY_OUT : 0
      out.current[i] = THREE.MathUtils.damp(out.current[i], target, open ? 5 : 7, d)
      if (trays.current[i]) trays.current[i].position.z = out.current[i]
    }
  })
  return { door, trays }
}

export default function Machine({ night, open = false }) {
  const { door: doorRef, trays } = useServiceAnimation(open)
  const carved = useMemo(() => {
    const cabinet = carve(brush([x0, yf, zb], [x1, yb, H], M.white, 0.012), [
      brush([-0.66, yf - 0.1, 0.66], [0.22, 0.25, 1.86], M.inner),
      brush(BIN.mn, BIN.mx, M.bin),                       // pickup tray behind the lower panel
    ])
    const frame = carve(brush([x0 + 0.02, yf - 0.045, 0.6], [xs - 0.005, yf + 0.002, 1.925], M.white, 0.012), [
      brush([-0.65, yf - 0.1, 0.665], [0.215, yf + 0.1, 1.855], M.white),
    ])
    const trim = carve(brush([-0.655, yf - 0.05, 0.66], [0.22, yf - 0.02, 1.86], M.alu, 0.003), [
      brush([-0.64, yf - 0.1, 0.675], [0.205, yf + 0.1, 1.845], M.alu),
    ])
    const lower = carve(brush([x0 + 0.02, yf - 0.03, 0.1], [xs - 0.005, yf + 0.002, 0.585], M.white, 0.008), [
      brush([-0.6, yf - 0.1, 0.2], [0.17, yf - 0.024, 0.48], M.white),
      brush([OPEN.x0, yf - 0.1, OPEN.z0], [OPEN.x1, yf + 0.1, OPEN.z1], M.bin),
    ])
    const door = carve(brush([xs + 0.008, yf - 0.05, 0.1], [x1 - 0.005, yf + 0.002, 1.925], M.white, 0.01), [
      brush([SCREEN.x0 - 0.004, yf - 0.1, SCREEN.z0 - 0.004], [SCREEN.x1 + 0.004, yf - 0.04, SCREEN.z1 + 0.004], M.dark),
      brush([0.4, yf - 0.1, 0.8], [0.62, yf - 0.03, 1.0], M.inner),
    ])
    return { fixed: [cabinet, lower, door], glassDoor: [frame, trim] }
  }, [])

  const dots = useMemo(() => {
    const out = []
    for (const gx of [0.38, 0.6]) for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++)
      out.push(P(gx + i * 0.012, yf - 0.051, 1.875 + j * 0.012))
    return out
  }, [])

  M.led.emissiveIntensity = night ? 5 : 4

  return (
    <group>
      {carved.fixed.map((o, i) => <primitive key={i} object={o} />)}

      {/* glass door: frame, aluminium trim and glass, hinged on the left */}
      <group ref={doorRef} position={HINGE}>
        <group position={HINGE.map((v) => -v)}>
          {carved.glassDoor.map((o, i) => <primitive key={i} object={o} />)}
          <Box mn={[-0.645, yf - 0.036, 0.67]} mx={[0.21, yf - 0.03, 1.85]} mat={M.glass} castShadow={false} renderOrder={2} />
        </group>
      </group>

      {/* six shelf trays (rows A-F), each carrying its snacks, coils, motors and price tags */}
      {Array.from({ length: SHELF_COUNT }, (_, i) => {
        const z = shelfZ(i)
        return (
          <group key={i} ref={(g) => (trays.current[i] = g)}>
            <Box mn={[-0.65, -0.44, z - 0.006]} mx={[0.21, 0.22, z + 0.006]} mat={M.inner} />
            <Box mn={[-0.65, -0.4425, z + 0.005]} mx={[0.21, -0.43, z + 0.025]} mat={M.inner} />
            <Snacks shelf={i} />
            <Spirals shelf={i} />
          </group>
        )
      })}
      {/* LED strips: top and both sides of the window */}
      <Box mn={[-0.64, -0.4, 1.845]} mx={[0.2, -0.37, 1.856]} mat={M.led} />
      <Box mn={[-0.652, -0.416, 0.68]} mx={[-0.644, -0.404, 1.84]} mat={M.led} />
      <Box mn={[0.204, -0.416, 0.68]} mx={[0.212, -0.404, 1.84]} mat={M.led} />
      <pointLight position={P(-0.22, -0.3, 1.7)} intensity={night ? 2.2 : 1.2} distance={1.4} decay={1.5} color="#fff3e2" />
      <pointLight position={P(-0.22, -0.3, 1.05)} intensity={night ? 1.6 : 0.8} distance={1.2} decay={1.5} color="#fff3e2" />

      {/* side seam lines */}
      <Box mn={[x0 - 0.0008, yf + 0.05, 1.006]} mx={[x0 + 0.001, yb - 0.05, 1.01]} mat={M.seam} />
      <Box mn={[x1 - 0.001, yf + 0.05, 1.006]} mx={[x1 + 0.0008, yb - 0.05, 1.01]} mat={M.seam} />

      {/* door details */}
      <Screen />
      <Box mn={[0.465, yf - 0.032, 0.85]} mx={[0.555, yf - 0.028, 0.965]} mat={M.dark} />
      <Box mn={[0.475, yf - 0.035, 0.86]} mx={[0.545, yf - 0.025, 0.955]} mat={M.white} r={0.004} />
      <PickupTray />
      <Box mn={[xs + 0.02, yf - 0.055, 0.96]} mx={[xs + 0.05, yf - 0.05, 1.04]} mat={M.chrome} r={0.004} />
      <Cyl at={[xs + 0.035, yf - 0.06, 1.0]} r={0.012} h={0.03} axis="y" mat={M.chrome} />
      {dots.map((p, i) => (
        <mesh key={i} position={p} rotation={[Math.PI / 2, 0, 0]} material={M.dark}>
          <cylinderGeometry args={[0.0035, 0.0035, 0.004, 8]} />
        </mesh>
      ))}

      {/* casters and levelling feet */}
      {[x0 + 0.08, x1 - 0.08].flatMap((cx) => [yf + 0.08, yb - 0.08].map((cy) => (
        <group key={`${cx}${cy}`}>
          <Box mn={[cx - 0.03, cy - 0.03, 0.068]} mx={[cx + 0.03, cy + 0.03, zb]} mat={M.chrome} r={0.003} />
          <Cyl at={[cx, cy, 0.034]} r={0.034} h={0.028} axis="x" mat={M.rubber} />
          <Cyl at={[cx + 0.05 * (cx < 0 ? 1 : -1), cy, 0.03]} r={0.018} h={0.06} mat={M.chrome} />
        </group>
      )))}
    </group>
  )
}
