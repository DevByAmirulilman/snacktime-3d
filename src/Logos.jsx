import * as THREE from 'three'
import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import { M } from './Machine.jsx'

// Jebat Studio logo, traced from the brand artwork (public/logo/*.svg, all in one coordinate frame).
// kind: 'tube' = neon glass tube along the outline, 'flat' = small text, glowing face
const PARTS = [
  ['powered', 'navy', 'flat'], ['emblem_navy', 'navy', 'tube'], ['emblem_gold', 'gold', 'tube'],
  ['jebat', 'navy', 'tube'], ['studio', 'gold', 'flat'],
]
const URLS = PARTS.map(([n]) => `./logo/${n}.svg`)

// SVG shapes, flipped to y-up, scaled so the whole logo is `height` metres tall and centred on 0,0
function useLogoShapes(height) {
  const data = useLoader(SVGLoader, URLS)
  return useMemo(() => {
    const parts = data.map((d) => d.paths.flatMap((p) => SVGLoader.createShapes(p)))
    const box = new THREE.Box2()
    parts.flat().forEach((s) => s.getPoints().forEach((p) => box.expandByPoint(p)))
    const c = box.getCenter(new THREE.Vector2()), k = height / (box.max.y - box.min.y)
    const map = (p) => new THREE.Vector2((p.x - c.x) * k, -(p.y - c.y) * k)
    return parts.map((shapes) => shapes.map((s) => {
      const out = new THREE.Shape(s.getPoints(8).map(map))
      out.holes = s.holes.map((h) => new THREE.Path(h.getPoints(8).map(map)))
      return out
    }))
  }, [data, height])
}

// ---- Neon sign: tubes on black acrylic with chrome standoffs ----
const NEON = {
  navy: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#1c3cff', emissiveIntensity: 3.2, toneMapped: false }),
  gold: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffa800', emissiveIntensity: 2.6, toneMapped: false }),
}
const NEON_FLAT = {
  navy: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#1c3cff', emissiveIntensity: 1.8, toneMapped: false }),
  gold: new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffa800', emissiveIntensity: 1.6, toneMapped: false }),
}
const acrylic = new THREE.MeshPhysicalMaterial({ color: '#050506', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05 })

function outlineTubes(shapes, radius) {
  const loops = shapes.flatMap((s) => [s.getPoints(), ...s.holes.map((h) => h.getPoints())])
  return loops.map((pts) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, 'centripetal')
    return new THREE.TubeGeometry(curve, Math.max(40, pts.length * 3), radius, 8, true)
  })
}

export function NeonSign(props) {
  const H = 1.1
  const shapes = useLogoShapes(H)
  const parts = useMemo(() => PARTS.map(([name, color, kind], i) => ({
    name, color, kind,
    geoms: kind === 'tube'
      ? outlineTubes(shapes[i], name.startsWith('emblem') ? 0.007 : 0.005)
      : [new THREE.ExtrudeGeometry(shapes[i], { depth: 0.004, bevelEnabled: false })],
  })), [shapes])
  const bw = 0.964, bh = 1.26
  return (
    <group {...props}>
      <RoundedBox args={[bw, bh, 0.01]} radius={0.03} smoothness={4} position={[0, 0, 0.03]} material={acrylic} castShadow receiveShadow />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sy) => (
        <mesh key={`${sx}${sy}`} position={[sx * (bw / 2 - 0.05), sy * (bh / 2 - 0.05), 0.035]} rotation-x={Math.PI / 2} material={M.chrome}>
          <cylinderGeometry args={[0.012, 0.012, 0.05, 20]} />
        </mesh>
      )))}
      <group position-z={0.048}>
        {parts.flatMap((p) => p.geoms.map((g, i) => (
          <mesh key={`${p.name}${i}`} geometry={g} material={(p.kind === 'tube' ? NEON : NEON_FLAT)[p.color]} />
        )))}
      </group>
      {/* soft coloured spill of the neon onto the wall */}
      <pointLight position={[-0.1, 0.15, 0.7]} color="#3050ff" intensity={0.7} distance={2.4} decay={1.6} />
      <pointLight position={[0.2, -0.05, 0.7]} color="#ffa000" intensity={0.4} distance={1.8} decay={1.6} />
    </group>
  )
}

// ---- White box with the solid logo in true navy and gold, raised 12 mm ----
const SOLID = {
  navy: new THREE.MeshPhysicalMaterial({ color: '#0f1c32', roughness: 0.45, clearcoat: 0.15 }),
  gold: new THREE.MeshPhysicalMaterial({ color: '#f2b50f', roughness: 0.45, clearcoat: 0.15 }),
}
export function LogoBox({ scale = 1, ...props }) {
  const BW = 0.5, BD = 0.2, BH = 0.66, LOGO_H = 0.5
  const shapes = useLogoShapes(LOGO_H)
  const geoms = useMemo(() => PARTS.map(([, color], i) => ({
    color,
    geom: new THREE.ExtrudeGeometry(shapes[i], {
      depth: 0.0105, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 8,
    }),
  })), [shapes])
  return (
    <group scale={scale} {...props}>
      <RoundedBox args={[BW, BH, BD]} radius={0.015} smoothness={4} position={[0, BH / 2, 0]} material={M.white} castShadow receiveShadow />
      <group position={[0, BH / 2, BD / 2]}>
        {geoms.map((g, i) => <mesh key={i} geometry={g.geom} material={SOLID[g.color]} castShadow />)}
      </group>
    </group>
  )
}
