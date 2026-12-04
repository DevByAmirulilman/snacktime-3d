import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CameraControls, Environment, Lightformer, SoftShadows, useProgress } from '@react-three/drei'
import { EffectComposer, N8AO, Bloom } from '@react-three/postprocessing'
import Machine from './Machine.jsx'
import Room from './Room.jsx'
import { useVend } from './store.js'
import { NeonSign, LogoBox } from './Logos.jsx'
import { FilmDriver, FilmOverlay } from './Film.jsx'

// ?film: full-window, script-driven showcase (see Film.jsx)
const FILM = location.search.includes('film')
if (FILM) document.documentElement.classList.add('film')
// phones and tablets: skip the effects that shimmer or flicker on mobile graphics chips
const MOBILE = typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches || innerWidth < 800)

// Camera positions match the Blender camera (three.js coordinates, metres)
const VIEWS = [
  { id: 'overview', label: 'Overview', pos: [2.35, 1.35, 3.9], target: [-0.05, 0.98, 0] },
  { id: 'shelves', label: 'Shelves', pos: [-0.3, 1.3, 1.6], target: [-0.22, 1.24, 0] },
  { id: 'screen', label: 'Touchscreen', pos: [0.56, 1.45, 1.35], target: [0.5, 1.43, 0.45] },
  { id: 'side', label: 'Side', pos: [3.4, 1.25, 1.2], target: [0, 0.95, 0] },
]
// where the camera goes while a snack is dispensed, and when it is ready to collect
const VEND_VIEW = { id: 'vend', pos: [1.25, 1.45, 2.75], target: [-0.1, 1.15, 0.2] }
const PICKUP_VIEW = { id: 'pickup', pos: [0.55, 0.95, 1.75], target: [-0.2, 0.42, 0.4] }
// where the camera goes when the shelves open: front-right, a little above, so the door and trays are clear
const OPEN_VIEW = { id: 'open', pos: [2.2, 1.9, 3.7], target: [-0.4, 1.05, 0.3] }

// Pull the camera back on narrow (portrait) stages so the whole machine fits
function fit(v, aspect) {
  const k = Math.max(1, 1.25 / Math.max(aspect, 0.3)) ** 0.85
  const pos = v.pos.map((p, i) => v.target[i] + (p - v.target[i]) * (v.id === 'screen' ? Math.sqrt(k) : k))
  return [...pos, ...v.target]
}

const SHELVES = [
  ['Row A', "Lay's Classic, Lay's Barbeque, Pringles Original"],
  ['Row B', "Calbee Flamin' Chilli, Mister Potato Paling Hot, Pringles Original"],
  ['Row C', 'Twisties Chachos, Twisties Cheezels, Twisties Kaboom! BBQ Curry'],
  ['Row D', 'Corntoz Chilli Cheez, Super Ring Cheese, Twisties Kaboom! BBQ Curry'],
  ['Row E', 'Chipster Hot & Spicy, Chips Ahoy! Mini, Cheez-It'],
  ['Row F', "Munchy's Choc Sandwich Crackers, Chips More! Mini, Cheez-It"],
]

function Mood({ night }) {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    scene.background = new THREE.Color(night ? '#05070c' : '#d6d6d2')
  }, [night, scene])
  return null
}

// Gentle side-to-side swing (the wall is behind the machine, so no full turn)
function Swing({ controls, on }) {
  const t = useRef(0)
  useFrame((_, dt) => {
    if (!on || !controls.current) return
    t.current += dt
    controls.current.rotateAzimuthTo(0.45 + Math.sin(t.current * 0.25) * 0.55, false)
  })
  return null
}

function Loader() {
  const { active, progress } = useProgress()
  if (!active) return null
  return <div className="loader" role="status">Loading model… {Math.round(progress)}%</div>
}

export default function App() {
  const controls = useRef()
  const stage = useRef()
  const [view, setView] = useState('overview')
  const [auto, setAuto] = useState(!FILM)
  const [night, setNight] = useState(false)
  const [open, setOpen] = useState(false)
  const filmApi = useRef({})
  filmApi.current = { controlsRef: controls, setOpen, setNight }

  const toggleOpen = () => {
    const next = !open
    setOpen(next)
    setAuto(false)
    if (next) {
      useVend.getState().restock()          // opening the door refills every slot
      setView(''); controls.current?.setLookAt(...fit(OPEN_VIEW, aspect()), true)
    }
  }

  // follow the purchase: watch the shelves while dispensing, then show the pickup slot
  useEffect(() => useVend.subscribe((s, prev) => {
    if (FILM || s.phase === prev.phase) return
    const v = s.phase === 'vending' ? VEND_VIEW : s.phase === 'collect' ? PICKUP_VIEW : null
    if (v) { setAuto(false); setView(''); controls.current?.setLookAt(...fit(v, aspect()), true) }
  }), [])

  const inited = useRef(false)
  // runs once: place the camera at the overview when the controls first mount
  const initControls = useCallback((c) => {
    controls.current = c
    if (c && !inited.current) { inited.current = true; c.setLookAt(...fit(VIEWS[0], aspect()), false) }
  }, [])
  const aspect = () => (stage.current ? stage.current.clientWidth / stage.current.clientHeight : 1.6)
  const go = (v) => {
    setView(v.id)
    setAuto(false)
    controls.current?.setLookAt(...fit(v, aspect()), true)
  }

  return (
    <>
      <header className="top band">
        <div className="brand"><span className="snack">Snack</span><span className="time">Time</span></div>
        <span className="tag">Vending machine · interactive 3D</span>
      </header>

      <section ref={stage} className={`stage ${night ? 'night' : ''}`} aria-label="3D model of the SnackTime vending machine">
        <div className="intro">
          <h1>SnackTime vending machine</h1>
          <p>Tap the touchscreen to buy a snack. Drag to turn, scroll or pinch to zoom.</p>
        </div>

        <Canvas shadows dpr={FILM ? 1 : MOBILE ? [1, 1.5] : [1, 2]} frameloop={FILM ? 'never' : 'always'} camera={{ fov: 34, position: VIEWS[0].pos, near: 0.05, far: 40 }}
          gl={{ antialias: false, toneMapping: THREE.AgXToneMapping, toneMappingExposure: 1.05 }}>
          {!FILM && !MOBILE && <SoftShadows size={18} samples={12} focus={0.6} />}
          <Mood night={night} />
          <hemisphereLight args={['#ffffff', '#8a8a86', night ? 0.02 : 0.35]} />
          <directionalLight position={[-2.5, 4.5, 3.2]} intensity={night ? 0.05 : 2.4} castShadow
            shadow-mapSize={MOBILE ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02}
            shadow-camera-left={-2.5} shadow-camera-right={2.5} shadow-camera-top={3} shadow-camera-bottom={-1}
            color="#fff7ee" />
          <directionalLight position={[3, 2, 2.5]} intensity={night ? 0.02 : 0.6} color="#f4f7ff" />
          <Suspense fallback={null}>
            <Room />
            <Machine night={night} open={open} />
            {/* Jebat Studio: neon sign on the wall left of the machine, logo box on top */}
            <NeonSign position={[-1.55, 1.55, -0.95]} scale={0.6} />
            <LogoBox position={[0, 1.95, -0.05]} scale={0.75} />
            {/* soft "hall" lighting for reflections, like the indoor HDRI in Blender */}
            <Environment resolution={512} frames={1} environmentIntensity={night ? 0.03 : 1}>
              <Lightformer intensity={3} position={[0, 5, 1]} rotation-x={Math.PI / 2} scale={[10, 4, 1]} />
              <Lightformer intensity={1.6} position={[-6, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
              <Lightformer intensity={1.0} position={[6, 2, 1]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
              <Lightformer intensity={0.8} position={[0, 2, 6]} rotation-y={Math.PI} scale={[10, 3, 1]} />
              <Lightformer intensity={0.25} color="#9a9a96" position={[0, -1, 0]} rotation-x={-Math.PI / 2} scale={[20, 20, 1]} />
            </Environment>
          </Suspense>
          <CameraControls
            ref={initControls}
            minDistance={0.8} maxDistance={6} maxPolarAngle={Math.PI / 2 - 0.05}
            minAzimuthAngle={-Math.PI * 0.55} maxAzimuthAngle={Math.PI * 0.55}
            onStart={() => setAuto(false)} />
          <Swing controls={controls} on={auto} />
          {FILM && <FilmDriver api={filmApi} />}
          <EffectComposer multisampling={MOBILE ? 0 : 4} disableNormalPass>
            {!MOBILE ? <N8AO aoRadius={0.35} intensity={2.2} distanceFalloff={0.6} halfRes={FILM} quality={FILM ? 'medium' : 'high'} /> : <></>}
            <Bloom mipmapBlur luminanceThreshold={1.05} intensity={night ? 0.8 : 0.4} radius={0.6} />
          </EffectComposer>
        </Canvas>
        <Loader />
        {FILM && <FilmOverlay />}

        <div className="dock">
          <div className="views" role="group" aria-label="Camera views">
            {VIEWS.map((v) => (
              <button key={v.id} className={view === v.id ? 'on' : ''} aria-pressed={view === v.id} onClick={() => go(v)}>
                {v.label}
              </button>
            ))}
          </div>
          <div className="toggles">
            <button aria-pressed={open} className={open ? 'on' : ''} onClick={toggleOpen}>
              {open ? 'Close shelves' : 'Open shelves'}
            </button>
            <button aria-pressed={auto} className={auto ? 'on' : ''} onClick={() => setAuto((a) => !a)}>Auto-swing</button>
            <button aria-pressed={night} className={night ? 'on' : ''} onClick={() => setNight((n) => !n)}>
              {night ? 'Lights on' : 'Lights off'}
            </button>
          </div>
        </div>
      </section>

      <section className="band specs">
        <div className="figs">
          <div><b>1450<small> mm</small></b><span>Width</span></div>
          <div><b>900<small> mm</small></b><span>Depth</span></div>
          <div><b>1950<small> mm</small></b><span>Height</span></div>
          <div><b>30</b><span>Slots, A1 to F5</span></div>
        </div>

        <div className="cols">
          <div>
            <h2>What's on the shelves</h2>
            <ol className="shelves">
              {SHELVES.map(([n, what], i) => (
                <li key={i}><span className="n">{n}</span>{what}</li>
              ))}
            </ol>
            <p className="note">Six rows of five spiral columns, three items deep. Slot codes match the touchscreen.</p>
          </div>
          <div>
            <h2>The machine</h2>
            <ul className="parts">
              <li><b>Glass display door</b> with an aluminium-edged frame, hinged on the left for restocking, and LED strips on three sides.</li>
              <li><b>Six pull-out shelf trays</b>: open the door and each tray slides forward with its products, coils and motors.</li>
              <li><b>30 spiral coils</b>, five per shelf, with drive motors and price tags labelled A1 to F5.</li>
              <li><b>Working touchscreen</b> running the SnackTime ordering screen: tap slots to fill the cart, check out, and watch the coil turn and drop your snack.</li>
              <li><b>Pickup tray</b> at the bottom, under the glass: the push flap opens with your snacks inside; click it to collect. Opening the shelves restocks every slot.</li>
              <li><b>Steel cabinet</b> in satin white powder coat, on four casters with levelling feet.</li>
            </ul>
          </div>
        </div>
      </section>

      <footer className="band foot">SnackTime · 3D model built in Blender and recreated with React Three Fiber</footer>
    </>
  )
}
