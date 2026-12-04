import * as THREE from 'three'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { P, colX, shelfTop, rowOf, ITEM_ROWS, VEND_TURN } from './coords.js'
import { PRODUCTS, LAYOUT } from './catalog.js'
import { useVend } from './store.js'
import { getTextures } from './textures.js'

const ROWS = ITEM_ROWS                                  // three items per coil, front to back
const HEIGHT = { bag: 0.145, tube: 0.17, box: 0.14 }
const DEPTH = { bag: 0.05, box: 0.05 }

// ---- Geometry ----
// A pillow-shaped snack packet: front and back panels that puff out and meet at sealed edges
function bagGeometry(w, h, d) {
  const panel = (back) => {
    const g = new THREE.PlaneGeometry(w, h, 24, 32)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const bx = Math.max(0, 1 - Math.abs((2 * p.getX(i)) / w) ** 6)
      const by = Math.max(0, 1 - Math.abs((2 * p.getY(i)) / h) ** 2.5)
      p.setZ(i, (d / 2) * Math.sqrt(bx) * by ** 0.6)
    }
    if (back) g.rotateY(Math.PI)
    return g
  }
  const g = mergeGeometries([panel(false), panel(true)])
  g.computeVertexNormals()
  return g
}

// A can: the photo is the can seen from the front, so it is projected onto the front half
// (u follows the x position), the back half is plain, plus a lid and a metal base.
function tubeGeometry(r, h) {
  const front = new THREE.CylinderGeometry(r, r, h, 32, 1, true, -Math.PI / 2, Math.PI)
  const uv = front.attributes.uv, pos = front.attributes.position
  for (let i = 0; i < uv.count; i++) uv.setX(i, (pos.getX(i) / r + 1) / 2)
  const back = new THREE.CylinderGeometry(r, r, h, 32, 1, true, Math.PI / 2, Math.PI)
  const lid = new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.008, 32).translate(0, h / 2 + 0.003, 0)
  const base = new THREE.CylinderGeometry(r * 0.98, r * 0.98, 0.004, 32).translate(0, -h / 2 + 0.001, 0)
  return mergeGeometries([front, back, lid, base], true)        // groups: label, side, lid, base
}

// ---- Materials ----
const T = getTextures()
const loader = new THREE.TextureLoader()
const lidMat = new THREE.MeshPhysicalMaterial({ color: '#f4f4f2', roughness: 0.35, clearcoat: 0.5 })
const baseMat = new THREE.MeshStandardMaterial({ color: '#c9c9cc', roughness: 0.25, metalness: 1 })

function makeProduct(pr) {
  const map = loader.load(`./products/${pr.file}`)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const h = HEIGHT[pr.type]
  if (pr.type === 'bag') {
    const material = new THREE.MeshPhysicalMaterial({
      map, roughness: 0.32, metalness: 0.12, clearcoat: 0.7, clearcoatRoughness: 0.12,
      normalMap: T.crinkle, normalScale: new THREE.Vector2(0.3, 0.3),
    })
    return { h, geometry: bagGeometry(h * pr.aspect, h, DEPTH.bag), material }
  }
  if (pr.type === 'tube') {
    const label = new THREE.MeshPhysicalMaterial({ map, roughness: 0.3, clearcoat: 0.6 })
    const side = new THREE.MeshPhysicalMaterial({ color: pr.side, roughness: 0.3, clearcoat: 0.6 })
    return { h, geometry: tubeGeometry((h * pr.aspect) / 2, h), material: [label, side, lidMat, baseMat] }
  }
  // box: photo on the front face, plain card on the others (order: +x, -x, +y, -y, +z front, -z back)
  const card = new THREE.MeshStandardMaterial({ color: pr.side, roughness: 0.55 })
  const front = new THREE.MeshStandardMaterial({ map, roughness: 0.5 })
  return { h, geometry: new THREE.BoxGeometry(h * pr.aspect, h, DEPTH.box), material: [card, card, card, card, front, card] }
}
export const MODELS = Object.fromEntries(Object.entries(PRODUCTS).map(([k, pr]) => [k, makeProduct(pr)]))

// items: { p: Blender position, r: three.js rotation }
function Inst({ geometry, material, items }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1)
    items.forEach((it, i) => {
      q.setFromEuler(e.set(...it.r))
      ref.current.setMatrixAt(i, m.compose(new THREE.Vector3(...P(...it.p)), q, one))
    })
    ref.current.instanceMatrix.needsUpdate = true
  }, [items])
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow receiveShadow />
}

const ease = (t) => t * t * (3 - 2 * t)

// A slot that is vending: the coil turns once, the front item is pushed off the edge and drops,
// the items behind it move up one place. Tells the store when the item has dropped.
function VendingSlot({ code, shelf, col, count }) {
  const model = MODELS[LAYOUT[code[0]][col]]
  const refs = useRef([]), t = useRef(0), done = useRef(false)
  const x = colX(col), base = shelfTop(shelf) + model.h / 2 + 0.002
  const fallTime = Math.sqrt((2 * (base - 0.55)) / 9.8)
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05)
    const e = ease(Math.min(t.current / VEND_TURN, 1)), fall = t.current - VEND_TURN
    refs.current.forEach((m, k) => {
      if (!m) return
      let y = ROWS[k] + (k > 0 ? (ROWS[k - 1] - ROWS[k]) * e : 0), z = base, tip = 0
      if (k === 0) {
        y = ROWS[0] + (-0.455 - ROWS[0]) * e        // pushed to the front edge of the tray
        tip = 0.2 * e
        if (fall > 0) { z = base - 4.9 * fall * fall; tip += fall * 4 }
        m.visible = z > 0.6
      }
      m.position.set(...P(x, y, z))
      m.rotation.set(tip, 0, 0)
    })
    if (!done.current && fall > fallTime) { done.current = true; useVend.getState().vendDone() }
  })
  return (
    <group>
      {Array.from({ length: count }, (_, k) => (
        <mesh key={k} ref={(m) => (refs.current[k] = m)} geometry={model.geometry} material={model.material} castShadow receiveShadow />
      ))}
    </group>
  )
}

// The products standing on one shelf (0 = bottom = row F). Each slot shows as many items as it has in stock.
export default function Snacks({ shelf }) {
  const row = rowOf(shelf)
  const stock = useVend((s) => LAYOUT[row].map((_, j) => s.stock[`${row}${j + 1}`]).join(','))
  const vend = useVend((s) => (s.vend && s.vend.code[0] === row ? s.vend : null))
  const groups = useMemo(() => {
    const left = stock.split(',').map(Number), byKey = {}
    LAYOUT[row].forEach((key, j) => {
      if (vend && vend.code === `${row}${j + 1}`) return          // drawn by VendingSlot instead
      const { h } = MODELS[key]
      for (let k = 0; k < left[j]; k++) {
        const tilt = Math.sin(j * 12.9898 + k * 78.233 + shelf) * 0.05   // tiny natural wobble
        ;(byKey[key] ||= []).push({ p: [colX(j), ROWS[k], shelfTop(shelf) + h / 2 + 0.002], r: [0, tilt, 0] })
      }
    })
    return Object.entries(byKey)
  }, [row, shelf, stock, vend])
  const vendCol = vend ? +vend.code.slice(1) - 1 : -1
  return (
    <group>
      {groups.map(([key, items]) => (
        <Inst key={`${key}-${items.length}`} geometry={MODELS[key].geometry} material={MODELS[key].material} items={items} />
      ))}
      {vend && <VendingSlot key={vend.id} code={vend.code} shelf={shelf} col={vendCol} count={+stock.split(',')[vendCol]} />}
    </group>
  )
}
