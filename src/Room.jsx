import * as THREE from 'three'
import { useMemo } from 'react'
import { getTextures } from './textures.js'

// Polished concrete floor and a painted wall with skirting, as in the Blender scene.
export default function Room() {
  const { floor, wall, skirt } = useMemo(() => {
    const t = getTextures()
    return {
      floor: new THREE.MeshPhysicalMaterial({
        map: t.concrete, roughnessMap: t.concreteRough, normalMap: t.concreteNormal,
        normalScale: new THREE.Vector2(0.4, 0.4), roughness: 1, clearcoat: 0.15, clearcoatRoughness: 0.5,
      }),
      wall: new THREE.MeshStandardMaterial({
        color: '#d9d9d4', roughness: 0.88, normalMap: t.wallNormal, normalScale: new THREE.Vector2(0.25, 0.25),
      }),
      skirt: new THREE.MeshStandardMaterial({ map: t.concrete, roughness: 0.6, color: '#bdbdb8' }),
    }
  }, [])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={floor}>
        <planeGeometry args={[14, 14]} />
      </mesh>
      <mesh position={[0, 2, -0.95]} receiveShadow material={wall}>
        <planeGeometry args={[14, 4]} />
      </mesh>
      <mesh position={[0, 0.05, -0.94]} receiveShadow castShadow material={skirt}>
        <boxGeometry args={[14, 0.1, 0.02]} />
      </mesh>
    </group>
  )
}
