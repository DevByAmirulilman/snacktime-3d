import * as THREE from 'three'
import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useVend } from './store.js'
import { slotUV, CHECKOUT_UV } from './ScreenUI.jsx'
import { SCREEN } from './Machine.jsx'
import { P } from './coords.js'

// ---- Showcase film: open the page with ?film, then call window.__film.step(i) for frame i ----
export const FPS = 30, DURATION = 40

// camera shots, three.js coordinates
const SHOTS = {
  wideStart: [[1.4, 2.0, 6.2], [-0.6, 1.3, 0]],
  wide: [[0.6, 1.6, 4.4], [-0.55, 1.3, -0.2]],
  shelvesHigh: [[-0.75, 1.62, 1.45], [-0.25, 1.38, 0]],
  shelvesLow: [[0.15, 0.98, 1.5], [-0.28, 0.98, 0]],
  screen: [[0.66, 1.45, 1.42], [0.5, 1.43, 0.45]],
  vend: [[-0.55, 1.5, 2.35], [0.0, 1.15, 0.1]],
  pickup: [[0.55, 0.95, 1.75], [-0.2, 0.42, 0.4]],
  open: [[2.2, 1.9, 3.7], [-0.4, 1.05, 0.3]],
  night: [[0.3, 1.5, 4.0], [-0.7, 1.3, 0]],
  outro: [[1.0, 1.8, 5.6], [-0.6, 1.35, 0]],
}

// [time in seconds, action]
const EVENTS = [
  [0.0, (a) => a.cam('wideStart', 0)],
  [0.05, (a) => a.cam('wide', 5.2)],
  [5.6, (a) => a.cam('shelvesHigh', 2.3)],
  [8.4, (a) => a.cam('shelvesLow', 2.4)],
  [11.0, (a) => a.cam('screen', 1.6)],
  [13.0, (a) => a.tap('C3')],
  [14.1, (a) => a.tap('A5')],
  [15.2, (a) => a.tap('E5')],
  [16.3, (a) => a.checkout()],
  [16.6, (a) => a.cam('vend', 1.5)],
  [26.8, (a) => a.collect()],
  [26.9, (a) => a.cam('open', 1.6)],
  [27.3, (a) => a.setOpen(true)],
  [32.4, (a) => a.setOpen(false)],
  [33.2, (a) => a.cam('night', 2.4)],
  [34.4, (a) => a.setNight(true)],
  [37.4, (a) => a.cam('outro', 2.6)],
]

// [in, out, title, subtitle]
const CAPTIONS = [
  [0.6, 5.6, 'SnackTime Smart Vending', 'Powered by Jebat Studio'],
  [6.4, 10.7, '30 slots · 6 rows × 5 columns', 'Real snacks on spiral coils, three deep'],
  [11.4, 16.2, 'Order on the touchscreen', 'Tap a slot and it goes straight into your cart'],
  [17.0, 21.8, 'Watch it dispense', 'Each coil turns once and drops your snack'],
  [22.4, 26.6, 'Collect from the pickup tray', 'Your snacks land behind the push flap'],
  [27.6, 32.8, 'Swing-out door, pull-out trays', 'Restocking takes seconds'],
  [34.6, 37.4, 'Bright day and night', 'LED-lit shelves, a glowing screen and neon', 'top'],
]
const OUTRO_IN = 37.9, FADE_OUT = 39.3

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const windowed = (t, t0, t1, f = 0.45) => Math.min(ease((t - t0) / f), ease((t1 - t) / f))

// a point on the touchscreen (uv) in world space
const screenPoint = ([u, v]) => new THREE.Vector3(...P(
  SCREEN.x0 + u * (SCREEN.x1 - SCREEN.x0), -0.45 - 0.0452, SCREEN.z0 + v * (SCREEN.z1 - SCREEN.z0)))

export function FilmDriver({ api }) {
  const advance = useThree((s) => s.advance)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    useVend.setState({ film: true })
    let next = 0, lastI = -1, pickupShot = false, move = null
    const taps = []
    const act = {
      // eased camera move from wherever the camera is now to a shot, over `seconds`
      cam(name, seconds) {
        const c = api.current.controlsRef.current
        if (!c) return
        const to = SHOTS[name]
        if (!seconds) { c.setLookAt(...to[0], ...to[1], false); move = null; return }
        move = { t0: act.now, dur: seconds, fromP: c.getPosition(new THREE.Vector3()), fromT: c.getTarget(new THREE.Vector3()),
          toP: new THREE.Vector3(...to[0]), toT: new THREE.Vector3(...to[1]) }
      },
      tap(code) { taps.push({ uv: slotUV(code), t: act.now }); useVend.getState().tapSlot(code) },
      checkout() { taps.push({ uv: CHECKOUT_UV, t: act.now }); useVend.getState().checkout() },
      collect: () => useVend.getState().collect(),
      setOpen: (v) => api.current.setOpen(v),
      setNight: (v) => api.current.setNight(v),
      now: 0,
    }
    const el = (id) => document.getElementById(id)
    window.__film = {
      fps: FPS, frames: FPS * DURATION,
      step(i) {
        if (i <= lastI) return
        lastI = i
        const t = i / FPS
        act.now = t
        while (next < EVENTS.length && EVENTS[next][0] <= t + 1e-6) EVENTS[next++][1](act)
        if (!pickupShot && useVend.getState().phase === 'collect') { pickupShot = true; act.cam('pickup', 1.6) }
        if (move) {
          const k = ease((t - move.t0) / move.dur), c = api.current.controlsRef.current
          const p = move.fromP.clone().lerp(move.toP, k), q = move.fromT.clone().lerp(move.toT, k)
          c.setLookAt(p.x, p.y, p.z, q.x, q.y, q.z, false)
          if (k >= 1) move = null
        }
        // captions
        const cap = CAPTIONS.find(([a, b]) => t >= a - 0.01 && t <= b + 0.01)
        const card = el('film-caption')
        if (cap) {
          const k = windowed(t, cap[0], cap[1])
          el('film-title').textContent = cap[2]; el('film-sub').textContent = cap[3]
          card.classList.toggle('at-top', cap[4] === 'top')
          card.style.opacity = k; card.style.transform = `translateY(${(1 - k) * 24}px)`
        } else card.style.opacity = 0
        const outro = el('film-outro'), k = ease((t - OUTRO_IN) / 0.7)
        outro.style.opacity = k; outro.firstChild.style.transform = `scale(${0.96 + 0.04 * k})`
        el('film-black').style.opacity = ease((t - FADE_OUT) / 0.7)
        // render this frame at exactly t seconds
        advance(t)
        // tap ripples, placed where the screen point lands in this frame
        const layer = el('film-taps')
        layer.innerHTML = ''
        for (const tp of taps) {
          const age = t - tp.t
          if (age < 0 || age > 0.7) continue
          const p = screenPoint(tp.uv).project(camera)
          const x = (p.x * 0.5 + 0.5) * size.width, y = (-p.y * 0.5 + 0.5) * size.height
          const sc = size.width / 1920, r = (14 + age * 70) * sc, o = 1 - age / 0.7
          const d = document.createElement('div')
          d.className = 'tap'
          Object.assign(d.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${2 * r}px`, height: `${2 * r}px`, opacity: o })
          layer.appendChild(d)
        }
      },
    }
    window.__film.warm = () => advance(0)
    window.__film.scene = scene
    window.__film.look = (p, t) => { api.current.controlsRef.current.setLookAt(...p, ...t, false); advance(0.001) }
    window.__film.ready = true
  }, [advance, camera, size, api])
  return null
}

export function FilmOverlay() {
  return (
    <div className="film-layer">
      <div id="film-taps" />
      <div id="film-caption" className="film-caption" style={{ opacity: 0 }}>
        <span className="film-chip">SnackTime</span>
        <div id="film-title" className="film-title" />
        <div id="film-sub" className="film-sub" />
      </div>
      <div id="film-outro" className="film-outro" style={{ opacity: 0 }}>
        <div>
          <div className="film-brand"><span className="snack">Snack</span><span className="time">Time</span></div>
          <div className="film-x">× Jebat Studio</div>
          <div className="film-tag">Smart vending, made simple</div>
        </div>
      </div>
      <div id="film-black" className="film-black" style={{ opacity: 0 }} />
    </div>
  )
}
