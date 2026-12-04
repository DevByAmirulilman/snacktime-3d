import * as THREE from 'three'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useVend } from './store.js'
import { P, COLS, colX, shelfTop, shelfZ, slotCode, rowOf, VEND_TURN } from './coords.js'

// Wire spiral coils, drive motors and price tags (labelled A1-F5, like the touchscreen).
const Y0 = -0.415, Y1 = 0.2                 // coil runs from the front of the tray to the motor
const COIL_R = 0.068, PITCH = 0.19 / 1.2    // one turn per item, three items deep

class Helix extends THREE.Curve {
  constructor(r, pitch) { super(); this.r = r; this.turns = (Y1 - Y0) / pitch }
  getPoint(t, target = new THREE.Vector3()) {
    const a = 2 * Math.PI * t * this.turns
    return target.set(...P(this.r * Math.sin(a), Y0 + (Y1 - Y0) * t, this.r * Math.cos(a)))
  }
}
const coilGeometry = new THREE.TubeGeometry(new Helix(COIL_R, PITCH), Math.round(((Y1 - Y0) / PITCH) * 28), 0.0022, 6, false)

const wire = new THREE.MeshStandardMaterial({ color: '#c4c6ca', metalness: 1, roughness: 0.25 })
const motor = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5 })
const unitBox = new THREE.BoxGeometry(1, 1, 1)
const tagGeometry = new THREE.PlaneGeometry(0.05, 0.018)

// Yellow price-tag label with the slot code, drawn on a small canvas
const tagCache = {}
function tagMaterial(code) {
  if (tagCache[code]) return tagCache[code]
  const c = document.createElement('canvas')
  c.width = 128; c.height = 48
  const g = c.getContext('2d')
  g.fillStyle = '#f4c614'; g.fillRect(0, 0, 128, 48)
  g.fillStyle = '#2a1606'; g.font = 'bold 34px Arial, sans-serif'
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(code, 64, 26)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return (tagCache[code] = new THREE.MeshStandardMaterial({ map, roughness: 0.45 }))
}

function Instances({ geometry, material, items }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion()
    items.forEach(({ p, s = [1, 1, 1] }, i) =>
      ref.current.setMatrixAt(i, m.compose(new THREE.Vector3(...p), q, new THREE.Vector3(...s))))
    ref.current.instanceMatrix.needsUpdate = true
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow receiveShadow />
}

// The coil of a slot that is vending: one full turn
function TurningCoil({ x, cz }) {
  const ref = useRef(), t = useRef(0)
  useFrame((_, dt) => {
    t.current = Math.min(t.current + Math.min(dt, 0.05) / VEND_TURN, 1)
    if (ref.current) ref.current.rotation.z = -Math.PI * 2 * t.current * t.current * (3 - 2 * t.current)
  })
  return <mesh ref={ref} geometry={coilGeometry} material={wire} position={[x, cz, 0]} castShadow />
}

// The coils, motors and price tags of one shelf (0 = bottom = row F)
export default function Spirals({ shelf }) {
  const row = rowOf(shelf)
  const vend = useVend((s) => (s.vend && s.vend.code[0] === row ? s.vend : null))
  const vendCol = vend ? +vend.code.slice(1) - 1 : -1
  const { coils, motors, tags, cz } = useMemo(() => {
    const cz = shelfTop(shelf) + COIL_R
    const xs = Array.from({ length: COLS }, (_, j) => colX(j))
    return {
      cz,
      coils: xs.map((x, j) => ({ p: [x, cz, 0], j })).filter((c) => c.j !== vendCol),
      motors: xs.map((x) => ({ p: P(x, Y1 + 0.03, cz), s: [0.05, 0.05, 0.03] })),
      tags: xs.map((x, j) => ({ code: slotCode(shelf, j), p: P(x, -0.4445, shelfZ(shelf) + 0.015) })),
    }
  }, [shelf, vendCol])
  return (
    <group>
      {vend && <TurningCoil key={vend.id} x={colX(vendCol)} cz={cz} />}
      <Instances key={coils.length} geometry={coilGeometry} material={wire} items={coils} />
      <Instances geometry={unitBox} material={motor} items={motors} />
      {tags.map((t) => <mesh key={t.code} geometry={tagGeometry} material={tagMaterial(t.code)} position={t.p} />)}
    </group>
  )
}
