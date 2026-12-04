import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { useVend } from './store.js'
import { PRODUCTS, productAt, rm, LAYOUT } from './catalog.js'

// The touchscreen: your SnackTime design (public/snacktime_screen.jpg) redrawn on a 1080x1920 canvas
// with live products, prices, stock, cart and total. Positions below are pixels on that image.
const W = 1080, H = 1920
const COL_X = [128, 238, 350, 460, 570], CELL_W = 104
const ROW_Y = [600, 768, 936, 1104, 1278, 1448], CELL_H = 158
const BOX = {
  badge: [955, 530, 75, 75],          // cart count bubble
  basket: [790, 605, 250, 285],       // cart list area
  checkout: [793, 900, 240, 65],      // CHECK OUT button
  total: [800, 1086, 230, 66],        // RM0.00
  promos: [778, 1222, 276, 330],      // PROMOTIONS panel
}
// centre of a slot / the CHECK OUT button as uv on the screen (u right, v up), used by the film's tap ripples
export const slotUV = (code) => {
  const r = 'ABCDEF'.indexOf(code[0]), c = +code.slice(1) - 1
  return [(COL_X[c] + CELL_W / 2) / W, 1 - (ROW_Y[r] + CELL_H / 2) / H]
}
export const CHECKOUT_UV = [(793 + 120) / 1080, 1 - 932 / 1920]
const FONT = 'Fredoka, Arial, sans-serif'
const INK = '#2a1606', TEAL = '#13897a', ORANGE = '#e8742a'

const images = {}
function loadImages(onLoad) {
  const want = { base: './snacktime_screen.jpg', ...Object.fromEntries(Object.entries(PRODUCTS).map(([k, p]) => [k, `./products/${p.file}`])) }
  for (const [k, src] of Object.entries(want)) {
    if (images[k]) continue
    const img = new Image()
    img.onload = () => { images[k] = img; onLoad() }
    img.src = src
  }
}

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) }
function contain(g, img, x, y, w, h) {
  if (!img) return
  const s = Math.min(w / img.width, h / img.height)
  g.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s)
}
function text(g, str, x, y, size, color, align = 'center', weight = 700) {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'
  g.fillText(str, x, y)
}
// colour of the design at a point, used to paint over the static text in a panel
function sample(g, x, y) {
  const d = g.getImageData(x, y, 1, 1).data
  return `rgb(${d[0]},${d[1]},${d[2]})`
}

let hits = []   // clickable areas from the last draw: { x, y, w, h, run }
const hit = (x, y, w, h, run) => hits.push({ x, y, w, h, run })

function draw(g, s) {
  hits = []
  if (!images.base) { g.fillStyle = '#111'; g.fillRect(0, 0, W, H); return }
  g.drawImage(images.base, 0, 0, W, H)
  const panelBg = sample(g, 915, 880), totalBg = sample(g, 870, 1150), promoBg = sample(g, 912, 1520)
  const count = s.cartCount(), browsing = s.phase === 'browse'

  // ---- the 30 slots ----
  Object.keys(LAYOUT).forEach((row, r) => LAYOUT[row].forEach((key, c) => {
    const code = `${row}${c + 1}`, x = COL_X[c], y = ROW_Y[r], p = PRODUCTS[key]
    const inCart = s.cart[code] || 0, left = s.stock[code]
    g.fillStyle = '#fdf8ee'; rr(g, x + 2, y + 2, CELL_W - 4, CELL_H - 4, 12); g.fill()
    contain(g, images[key], x + 10, y + 8, CELL_W - 20, 88)
    text(g, code, x + CELL_W / 2, y + 110, 26, INK)
    g.fillStyle = '#137a8c'; rr(g, x + 12, y + 124, CELL_W - 24, 26, 8); g.fill()
    text(g, rm(p.price), x + CELL_W / 2, y + 138, 18, '#fff')
    if (left === 0) {
      g.fillStyle = 'rgba(255,255,255,0.72)'; rr(g, x + 2, y + 2, CELL_W - 4, CELL_H - 4, 12); g.fill()
      g.save(); g.translate(x + CELL_W / 2, y + 60); g.rotate(-0.35)
      text(g, 'SOLD OUT', 0, 0, 22, '#c62828'); g.restore()
    }
    if (inCart) {
      g.strokeStyle = ORANGE; g.lineWidth = 6; rr(g, x + 4, y + 4, CELL_W - 8, CELL_H - 8, 12); g.stroke()
      g.fillStyle = ORANGE; g.beginPath(); g.arc(x + CELL_W - 14, y + 16, 18, 0, Math.PI * 2); g.fill()
      text(g, String(inCart), x + CELL_W - 14, y + 17, 22, '#fff')
    }
    hit(x, y, CELL_W, CELL_H, () => s.tapSlot(code))
  }))

  // ---- cart ----
  const [bx, by, bw, bh] = BOX.badge
  g.fillStyle = '#2f78c4'; rr(g, bx + 3, by + 5, bw - 6, bh - 10, 12); g.fill()
  text(g, String(count), bx + bw / 2, by + bh / 2, 40, '#fff')
  if (count) {
    const [x, y, w, h] = BOX.basket
    g.fillStyle = panelBg; g.fillRect(x, y, w, h)
    const lines = Object.entries(s.cart)
    lines.slice(0, 5).forEach(([code, q], i) => {
      const ly = y + 14 + i * 48, p = PRODUCTS[productAt(code)]
      g.fillStyle = TEAL; rr(g, x + 6, ly, 46, 34, 8); g.fill()
      text(g, code, x + 29, ly + 17, 18, '#fff')
      let name = p.short
      g.font = `600 19px ${FONT}`
      while (g.measureText(name).width > 108 && name.length > 3) name = name.slice(0, -2) + '…'
      text(g, name, x + 60, ly + 10, 19, INK, 'left', 600)
      text(g, `×${q}`, x + 60, ly + 30, 16, '#7a6656', 'left', 600)
      text(g, rm(p.price * q), x + w - 6, ly + 17, 20, INK, 'right')
      hit(x, ly - 4, w, 44, () => s.removeOne(code))
    })
    if (lines.length > 5) text(g, `+${lines.length - 5} more`, x + w / 2, y + 258, 18, '#7a6656')
    else text(g, 'Tap an item to remove one', x + w / 2, y + h - 14, 15, '#9a8676', 'center', 600)
  }
  const [cx, cy, cw, ch] = BOX.checkout
  if (!count) { g.fillStyle = 'rgba(253,248,238,0.6)'; rr(g, cx, cy, cw, ch, 32); g.fill() }
  hit(cx, cy, cw, ch, () => s.checkout())

  // ---- total ----
  const [tx, ty, tw, th] = BOX.total
  g.fillStyle = totalBg; g.fillRect(tx, ty, tw, th)
  text(g, rm(s.cartTotal()), tx + tw / 2, ty + th / 2 + 2, 54, '#3a1c0c')

  // ---- how-to panel (in place of PROMOTIONS) ----
  const [px, py, pw, ph] = BOX.promos
  g.fillStyle = promoBg; g.fillRect(px, py, pw, ph)
  text(g, 'HOW TO BUY', px + pw / 2, py + 40, 32, TEAL)
  ;['Tap a snack slot', 'Tap CHECK OUT', 'Collect at bottom'].forEach((t, i) => {
    const ly = py + 110 + i * 70
    g.fillStyle = ORANGE; g.beginPath(); g.arc(px + 34, ly, 20, 0, Math.PI * 2); g.fill()
    text(g, String(i + 1), px + 34, ly + 1, 24, '#fff')
    text(g, t, px + 64, ly, 23, INK, 'left', 600)
  })

  // ---- short messages ----
  if (s.toast) {
    g.fillStyle = 'rgba(42,22,6,0.88)'; rr(g, 140, 1622, 560, 76, 38); g.fill()
    text(g, s.toast, 420, 1661, 30, '#fff')
  }

  // ---- dispensing / collect screens ----
  if (!browsing) {
    hits = []
    g.fillStyle = 'rgba(20,12,6,0.6)'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#fdf8ee'; rr(g, 110, 620, 860, 620, 40); g.fill()
    if (s.phase === 'vending' && s.vend) {
      const p = PRODUCTS[productAt(s.vend.code)]
      text(g, 'Dispensing…', W / 2, 715, 66, TEAL)
      contain(g, images[productAt(s.vend.code)], 390, 775, 300, 250)
      text(g, `${s.vend.code} · ${p.short}`, W / 2, 1075, 42, INK)
      text(g, `Item ${s.vend.index} of ${s.vend.of}`, W / 2, 1130, 30, '#7a6656', 'center', 600)
      for (let i = 0; i < s.vend.of; i++) {
        g.fillStyle = i < s.vend.index ? ORANGE : '#e6dccb'
        g.beginPath(); g.arc(W / 2 + (i - (s.vend.of - 1) / 2) * 34, 1185, 11, 0, Math.PI * 2); g.fill()
      }
    } else if (s.phase === 'collect') {
      text(g, 'Enjoy your snacks!', W / 2, 715, 62, TEAL)
      text(g, `${s.delivered.length} item${s.delivered.length > 1 ? 's' : ''} in the pickup tray at the bottom`, W / 2, 790, 34, INK, 'center', 600)
      s.delivered.slice(0, 4).forEach((code, i, a) =>
        contain(g, images[productAt(code)], W / 2 - (a.length * 150) / 2 + i * 150 + 10, 840, 130, 170))
      text(g, '↓', W / 2, 1060, 70, ORANGE)
      g.fillStyle = ORANGE; rr(g, 340, 1110, 400, 96, 48); g.fill()
      text(g, 'Done', W / 2, 1159, 46, '#fff')
      hit(340, 1110, 400, 96, () => s.collect())
    }
  }
}

// Returns the canvas texture for the screen and a tap handler taking the click's uv
export function useScreenUI() {
  const canvas = useMemo(() => Object.assign(document.createElement('canvas'), { width: W, height: H }), [])
  if (location.search.includes('debug')) window.screenCanvas = canvas      // ?debug: lets you save the screen image
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [canvas])

  useEffect(() => {
    const g = canvas.getContext('2d', { willReadFrequently: true })
    const redraw = () => { draw(g, useVend.getState()); texture.needsUpdate = true }
    loadImages(redraw)
    document.fonts?.ready.then(redraw)
    redraw()
    return useVend.subscribe(redraw)
  }, [canvas, texture])

  const find = (uv) => {
    const x = uv.x * W, y = (1 - uv.y) * H
    return hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)
  }
  return { texture, find }
}
