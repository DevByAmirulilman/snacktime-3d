import * as THREE from 'three'

// Small procedural textures generated at startup, so the site needs no image downloads.

function rng(seed) {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

// Tileable fractal value noise, returns Float32Array of size*size in 0..1
function fractalNoise(size, baseCells, octaves, seed, ridged = false) {
  const out = new Float32Array(size * size)
  const rand = rng(seed)
  let amp = 1, total = 0
  for (let o = 0; o < octaves; o++) {
    const cells = baseCells << o
    const grid = new Float32Array(cells * cells).map(() => rand())
    const s = (t) => t * t * (3 - 2 * t)
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * cells, y0 = Math.floor(gy), fy = s(gy - y0)
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * cells, x0 = Math.floor(gx), fx = s(gx - x0)
        const a = grid[(y0 % cells) * cells + (x0 % cells)], b = grid[(y0 % cells) * cells + ((x0 + 1) % cells)]
        const c = grid[((y0 + 1) % cells) * cells + (x0 % cells)], d = grid[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)]
        let v = (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy
        if (ridged) v = 1 - Math.abs(v * 2 - 1)
        out[y * size + x] += v * amp
      }
    }
    total += amp
    amp *= 0.5
  }
  for (let i = 0; i < out.length; i++) out[i] /= total
  return out
}

function canvasTexture(size, fill) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  fill(img.data)
  ctx.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

function normalFromHeight(h, size, strength) {
  return canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const i = y * size + x
      const dx = (h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)]) * strength
      const dy = (h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x]) * strength
      const len = Math.hypot(dx, dy, 1)
      d[i * 4] = ((-dx / len) * 0.5 + 0.5) * 255
      d[i * 4 + 1] = ((-dy / len) * 0.5 + 0.5) * 255
      d[i * 4 + 2] = (1 / len * 0.5 + 0.5) * 255
      d[i * 4 + 3] = 255
    }
  })
}

let cache
export function getTextures() {
  if (cache) return cache
  // fine "orange peel" on powder coat
  const peel = normalFromHeight(fractalNoise(256, 16, 3, 7), 256, 6)
  peel.repeat.set(6, 6)
  // crinkled foil for chip bags and wrappers
  const crinkle = normalFromHeight(fractalNoise(256, 6, 4, 11, true), 256, 14)
  crinkle.repeat.set(2, 2)
  // polished concrete: colour + roughness
  const cn = fractalNoise(512, 4, 6, 3)
  const cf = fractalNoise(512, 32, 3, 5)
  const concrete = canvasTexture(512, (d) => {
    for (let i = 0; i < cn.length; i++) {
      const v = 0.5 + (cn[i] - 0.5) * 0.2 + (cf[i] - 0.5) * 0.06
      const c = Math.max(0, Math.min(255, v * 255))
      d[i * 4] = c; d[i * 4 + 1] = c * 0.99; d[i * 4 + 2] = c * 0.96; d[i * 4 + 3] = 255
    }
  })
  concrete.colorSpace = THREE.SRGBColorSpace
  concrete.repeat.set(3, 3)
  const concreteRough = canvasTexture(512, (d) => {
    for (let i = 0; i < cn.length; i++) {
      const c = (0.3 + cf[i] * 0.4) * 255
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = c; d[i * 4 + 3] = 255
    }
  })
  concreteRough.repeat.set(3, 3)
  const concreteNormal = normalFromHeight(cf, 512, 2)
  concreteNormal.repeat.set(3, 3)
  // matte painted wall
  const wn = fractalNoise(256, 8, 4, 21)
  const wallNormal = normalFromHeight(wn, 256, 1.5)
  wallNormal.repeat.set(8, 3)
  cache = { peel, crinkle, concrete, concreteRough, concreteNormal, wallNormal }
  return cache
}
