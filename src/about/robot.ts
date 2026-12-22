import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// The About section's companion: a small desk robot after Winnie the Bot, the
// companion robot that placed third at the ECSE Design Competition. Winnie's
// brief was to hold your gaze and wave, so this one does the same. Its head
// follows the pointer anywhere on the page, it blinks, and it waves hello the
// first time it is seen and whenever it is pressed. It is built from
// primitives, so nothing is downloaded and every material is the site's own:
// a printed shell, the hero's solder mask underfoot, the accent in its eyes.

export interface Robot {
  wave: () => void
  dispose: () => void
}

export interface RobotOptions {
  // prefers-reduced-motion: one still frame; a press changes the face, nothing moves
  still: boolean
  // the GPU took the context back, so the page should stop showing the frame
  onLost: () => void
}

const DEG = Math.PI / 180
const FOV = 28
// what the camera keeps in frame, in world units, wherever the tile's size lands
const AIM = new THREE.Vector3(0, 1.28, 0)
const NEED_H = 3.9
const NEED_W = 2.8
const ELEVATION = 9 * DEG

const SHELL = '#ece6db'
const GRAPHITE = '#2a2f2e'
const EYE = '#8ff5e4'
const LED_ON = '#f2b84b'
const LED_OFF = '#4a3a1c'
// the hero's first floor: solder mask, its signal tint and copper
const MASK = '#0a3d37'
const TINT = 'rgba(94, 234, 212, 0.2)'
const COPPER = '#c2934a'
const SILK = 'rgba(233, 241, 238, 0.5)'

// how far in front of the screen the robot imagines the pointer, in CSS px:
// smaller turns the head harder for the same distance across the page
const REACH = 520
const IDLE_AFTER = 4
const BLINK_S = 0.15
const WAVE_S = 1.75
const ARM_REST = 0.1
const ARM_UP = 2.35

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, u: number) => a + (b - a) * u
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo)
const easeOut = (u: number) => 1 - (1 - u) ** 3
const easeInOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)

// the waving arm's angle, s seconds into a wave: up, three waves, down
function waveAngle(s: number): number {
  if (s < 0 || s >= WAVE_S) return ARM_REST
  if (s < 0.32) return mix(ARM_REST, ARM_UP, easeOut(s / 0.32))
  if (s < 1.4) return ARM_UP + Math.sin(((s - 0.32) / 1.08) * Math.PI * 6) * 0.28
  return mix(ARM_UP, ARM_REST, easeInOut((s - 1.4) / (WAVE_S - 1.4)))
}

function canvas2d(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')
  if (!g) throw new Error('2d canvas unavailable')
  return [canvas, g]
}

// The board the robot stands on, drawn in world units: x across, y toward the
// camera. Its traces run out from the robot's footprint and fade into the dark.
const FLOOR = 7
const TRACES: [number, number][][] = [
  [[0.9, -0.2], [1.5, -0.2], [2.1, -0.8], [3.3, -0.8]],
  [[0.9, 0.15], [1.7, 0.15], [2.4, 0.85], [3.3, 0.85]],
  [[0.45, 0.72], [0.45, 1.15], [1.1, 1.8], [1.1, 3.2]],
  [[-0.9, 0.05], [-1.6, 0.05], [-2.3, 0.75], [-3.3, 0.75]],
  [[-0.9, -0.3], [-1.4, -0.3], [-2.0, -0.9], [-3.3, -0.9]],
  [[-0.4, 0.72], [-0.4, 1.3], [-1.05, 1.95], [-1.05, 3.2]],
  [[0.1, -0.65], [0.1, -1.4], [0.7, -2.0], [0.7, -3.3]],
]

function boardTexture(): THREE.CanvasTexture {
  const size = 1024
  const [canvas, g] = canvas2d(size)
  g.translate(size / 2, size / 2)
  g.scale(size / FLOOR, size / FLOOR)
  g.fillStyle = MASK
  g.fillRect(-FLOOR / 2, -FLOOR / 2, FLOOR, FLOOR)

  // copper under the mask reads as a lighter green; the vias are bare
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.lineWidth = 0.06
  g.strokeStyle = TINT
  for (const run of TRACES) {
    g.beginPath()
    run.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
    g.stroke()
  }
  g.fillStyle = COPPER
  for (const run of TRACES) {
    const [x, y] = run[2]
    g.beginPath()
    g.arc(x, y, 0.08, 0, Math.PI * 2)
    g.arc(x, y, 0.035, 0, Math.PI * 2, true)
    g.fill()
  }

  // its footprint: a pad under each foot, the courtyard and a pin one mark
  for (const side of [-1, 1]) g.fillRect(side * 0.3 - 0.27, -0.32, 0.54, 0.72)
  g.strokeStyle = SILK
  g.lineWidth = 0.025
  g.beginPath()
  g.roundRect(-0.9, -0.65, 1.8, 1.37, 0.12)
  g.stroke()
  g.fillStyle = SILK
  g.beginPath()
  g.arc(-1.02, 0.84, 0.045, 0, Math.PI * 2)
  g.fill()

  // the board has no edge: it fades out where the light does
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createRadialGradient(0, 0, 0, 0, 0, FLOOR / 2)
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(0.4, 'rgba(0, 0, 0, 0.85)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  g.fillStyle = fade
  g.fillRect(-FLOOR / 2, -FLOOR / 2, FLOOR, FLOOR)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// the dark under its feet that no shadow map is soft enough to draw
function contactTexture(): THREE.CanvasTexture {
  const size = 128
  const [canvas, g] = canvas2d(size)
  const blob = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  blob.addColorStop(0, 'rgba(0, 0, 0, 0.6)')
  blob.addColorStop(1, 'rgba(0, 0, 0, 0)')
  g.fillStyle = blob
  g.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

function roundedRect(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  shape.moveTo(x + r, y)
  shape.lineTo(x + w - r, y)
  shape.quadraticCurveTo(x + w, y, x + w, y + r)
  shape.lineTo(x + w, y + h - r)
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  shape.lineTo(x + r, y + h)
  shape.quadraticCurveTo(x, y + h, x, y + h - r)
  shape.lineTo(x, y + r)
  shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}

function part(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  return mesh
}

// Big head, small body, short arms: proportions that read as a character at
// the size of a thumbnail. Heights are in the same units as the board.
function buildRobot() {
  const shell = new THREE.MeshPhysicalMaterial({ color: SHELL, roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.35 })
  const graphite = new THREE.MeshStandardMaterial({ color: GRAPHITE, roughness: 0.5, metalness: 0.25 })
  const glass = new THREE.MeshPhysicalMaterial({ color: '#050b0b', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 })
  const lens = new THREE.MeshPhysicalMaterial({ color: '#0b1218', roughness: 0.05, metalness: 0.6, clearcoat: 1 })
  const eye = new THREE.MeshBasicMaterial({ color: EYE, toneMapped: false })
  const led = new THREE.MeshBasicMaterial({ color: LED_OFF, toneMapped: false })

  const robot = new THREE.Group()
  const footGeo = new RoundedBoxGeometry(0.44, 0.22, 0.6, 3, 0.09)
  for (const side of [-1, 1]) robot.add(part(footGeo, graphite, side * 0.3, 0.11, 0.04))

  // everything above the feet turns a little with the gaze and breathes
  const torso = new THREE.Group()
  robot.add(torso)
  const body = part(new RoundedBoxGeometry(1.2, 0.98, 0.88, 5, 0.26), shell, 0, 0.71, 0)
  body.receiveShadow = true
  torso.add(body)
  // a speaker, since Winnie talks back: a hole and a ring of six (three bars
  // here read as a menu icon)
  const holeGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12)
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI) / 3
    const r = i ? 0.095 : 0
    const hole = part(holeGeo, graphite, Math.cos(a) * r, 0.74 + Math.sin(a) * r, 0.437)
    hole.rotation.x = Math.PI / 2
    torso.add(hole)
  }
  torso.add(part(new THREE.CylinderGeometry(0.14, 0.17, 0.24, 24), graphite, 0, 1.3, 0))

  // shoulder pivots: an arm hangs from its group's origin
  const jointGeo = new THREE.SphereGeometry(0.12, 20, 14)
  const armGeo = new THREE.CapsuleGeometry(0.1, 0.34, 6, 16)
  const handGeo = new THREE.SphereGeometry(0.115, 20, 14)
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group()
    arm.position.set(side * 0.7, 1.02, 0)
    arm.add(part(jointGeo, graphite), part(armGeo, shell, 0, -0.3, 0), part(handGeo, graphite, 0, -0.6, 0))
    torso.add(arm)
    return arm
  })

  // the head turns on its neck the way a pan and tilt servo does: pan first
  const head = new THREE.Group()
  head.position.y = 1.4
  head.rotation.order = 'YXZ'
  torso.add(head)
  head.add(part(new RoundedBoxGeometry(1.6, 1.12, 1.02, 5, 0.24), shell, 0, 0.56, 0))
  const earGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.1, 32)
  const capGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.12, 20)
  for (const side of [-1, 1]) {
    const ear = part(earGeo, graphite, side * 0.82, 0.56, 0)
    ear.rotation.z = Math.PI / 2
    const cap = part(capGeo, shell, side * 0.83, 0.56, 0)
    cap.rotation.z = Math.PI / 2
    head.add(ear, cap)
  }
  // the camera on top that does the face tracking, with its status light
  head.add(part(new RoundedBoxGeometry(0.36, 0.16, 0.26, 3, 0.06), graphite, 0, 1.19, 0.2))
  const lensMesh = part(new THREE.CylinderGeometry(0.055, 0.06, 0.04, 24), lens, 0, 1.19, 0.34)
  lensMesh.rotation.x = Math.PI / 2
  head.add(lensMesh)
  const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), led)
  ledMesh.position.set(0.12, 1.21, 0.33)
  head.add(ledMesh)

  // the face: a glass screen set into the shell, the eyes lit on it
  const screenGeo = new THREE.ExtrudeGeometry(roundedRect(1.04, 0.6, 0.16), {
    depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 10,
  })
  head.add(part(screenGeo, glass, 0, 0.56, 0.5))
  const eyes = new THREE.Group()
  eyes.position.set(0, 0.57, 0.555)
  head.add(eyes)
  const openGeo = new THREE.CapsuleGeometry(0.072, 0.15, 6, 16)
  // a happy eye is an upturned arc, the half of a ring above its centre
  const happyGeo = new THREE.TorusGeometry(0.095, 0.03, 8, 24, Math.PI)
  const open: THREE.Mesh[] = []
  const happy: THREE.Mesh[] = []
  for (const side of [-1, 1]) {
    const o = new THREE.Mesh(openGeo, eye)
    o.position.x = side * 0.22
    o.scale.z = 0.3
    const h = new THREE.Mesh(happyGeo, eye)
    h.position.set(side * 0.22, -0.03, 0)
    h.scale.z = 0.3
    h.visible = false
    open.push(o)
    happy.push(h)
    eyes.add(o, h)
  }

  return { robot, torso, head, eyes, open, happy, arms, led }
}

export function startRobot(canvas: HTMLCanvasElement, opts: RobotOptions): Robot {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  // keeps the shell's off white off white, where a filmic curve would yellow it
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  // soft studio reflections for the glass and the clear coat
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04)
  room.dispose()
  pmrem.dispose()
  scene.environment = environment.texture
  scene.environmentIntensity = 0.4

  // a warm key from the upper left that pools on the board, the accent as a
  // rim from behind so the silhouette holds against the dark
  const key = new THREE.SpotLight('#fff1df', 150, 0, 0.5, 0.85, 2)
  key.position.set(-2.4, 6.4, 4.4)
  key.target.position.set(0, 0.8, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.near = 3
  key.shadow.camera.far = 14
  key.shadow.bias = -0.0005
  key.shadow.normalBias = 0.02
  key.shadow.radius = 3
  const rim = new THREE.DirectionalLight('#5eead4', 2.4)
  rim.position.set(3.4, 3.2, -3.8)
  scene.add(key, key.target, rim, new THREE.HemisphereLight('#d7eee9', '#081412', 0.5))

  const boardMap = boardTexture()
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(FLOOR, FLOOR),
    new THREE.MeshStandardMaterial({ map: boardMap, transparent: true, roughness: 0.62, depthWrite: false }),
  )
  board.rotation.x = -Math.PI / 2
  board.receiveShadow = true
  const contactMap = contactTexture()
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.5),
    new THREE.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.position.y = 0.002

  const { robot, torso, head, eyes, open, happy, arms, led } = buildRobot()
  scene.add(board, contact, robot)

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50)
  const resize = (width: number, height: number) => {
    const w = Math.max(1, width)
    const h = Math.max(1, height)
    renderer.setSize(w, h, false)
    const half = Math.tan((FOV * DEG) / 2)
    const distance = Math.max(NEED_H / (2 * half), NEED_W / (2 * half * (w / h)))
    camera.aspect = w / h
    camera.position.set(0, AIM.y + distance * Math.sin(ELEVATION), distance * Math.cos(ELEVATION))
    camera.lookAt(AIM)
    camera.updateProjectionMatrix()
  }
  const draw = () => renderer.render(scene, camera)

  // --- behaviour
  let yaw = 0
  let pitch = 0
  let aimYaw = 0
  let aimPitch = 0
  let pointerX = 0
  let pointerY = 0
  let movedAt = -Infinity
  let wanderAt = 0
  let hovering = false
  let showingHappy = false
  let blinkStart = -1
  let blinkAt = performance.now() / 1000 + rand(1.5, 3.5)
  let waveStart = -Infinity
  let ledLit = false

  const setFace = (glad: boolean) => {
    showingHappy = glad
    for (const m of open) m.visible = !glad
    for (const m of happy) m.visible = glad
  }

  const update = (t: number, dt: number) => {
    const waving = t >= waveStart && t < waveStart + WAVE_S
    const tracking = t - movedAt < IDLE_AFTER

    // where to look: at the reader while greeting, else at the pointer, else
    // around the room now and then, and back at the reader often
    if (waving) {
      aimYaw = 0
      aimPitch = 0.04
    } else if (tracking) {
      const box = canvas.getBoundingClientRect()
      aimYaw = clamp(Math.atan2(pointerX - (box.left + box.width / 2), REACH), -0.8, 0.8)
      aimPitch = clamp(Math.atan2(pointerY - (box.top + box.height * 0.36), REACH), -0.35, 0.45)
    } else if (t > wanderAt) {
      const atReader = Math.random() < 0.4
      aimYaw = atReader ? 0 : rand(-0.55, 0.55)
      aimPitch = atReader ? 0 : rand(-0.12, 0.3)
      wanderAt = t + rand(1.6, 3.8)
    }
    const ease = 1 - Math.exp(-dt * (tracking || waving ? 7 : 3))
    yaw += (aimYaw - yaw) * ease
    pitch += (aimPitch - pitch) * ease

    const breath = Math.sin(t * 1.9)
    const s = t - waveStart
    // a small tilt of the head while it says hello
    const greet = waving ? Math.sin(Math.min(1, s / 0.35) * Math.PI * 0.5) * (1 - Math.max(0, (s - 1.3) / (WAVE_S - 1.3))) : 0
    torso.rotation.y = yaw * 0.22
    torso.position.y = breath * 0.012
    head.position.y = 1.4 + Math.sin(t * 1.9 - 0.6) * 0.008
    head.rotation.set(pitch, yaw * 0.78, -yaw * 0.08 - greet * 0.12)
    eyes.position.x = yaw * 0.1
    eyes.position.y = 0.57 - pitch * 0.09
    arms[0].rotation.z = -ARM_REST - breath * 0.02
    arms[1].rotation.z = waving ? waveAngle(s) : ARM_REST + breath * 0.02

    // blinks; a change of expression happens behind one
    const glad = waving || hovering
    if (blinkStart < 0 && (t >= blinkAt || glad !== showingHappy)) blinkStart = t
    let lid = 1
    if (blinkStart >= 0) {
      const p = (t - blinkStart) / BLINK_S
      if (p >= 0.5 && glad !== showingHappy) setFace(glad)
      if (p >= 1) {
        blinkStart = -1
        blinkAt = t + (Math.random() < 0.2 ? 0.25 : rand(2.2, 5.5))
      } else {
        lid = 1 - Math.sin(p * Math.PI) * 0.9
      }
    }
    for (const m of open) m.scale.y = lid
    for (const m of happy) m.scale.y = lid

    // the camera's light is on while it has someone to follow
    if (tracking !== ledLit) {
      ledLit = tracking
      led.color.set(tracking ? LED_ON : LED_OFF)
    }
  }

  // --- the loop runs only while the robot can be seen
  let raf = 0
  let last = 0
  let running = false
  let seen = false
  let greeted = false
  let faceTimer = 0
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick)
    const t = now / 1000
    const dt = last ? Math.min(0.05, t - last) : 1 / 60
    last = t
    update(t, dt)
    draw()
  }
  const run = () => {
    if (running || opts.still || document.hidden) return
    running = true
    last = 0
    raf = requestAnimationFrame(tick)
  }
  const rest = () => {
    running = false
    cancelAnimationFrame(raf)
  }

  const watcher = new IntersectionObserver(
    (entries) => {
      // a fast scroll can deliver several at once: the last is where it is now
      seen = entries[entries.length - 1].isIntersecting
      if (seen) run()
      else rest()
      // hello, once, when most of it is in view
      if (!greeted && !opts.still && entries.some((e) => e.intersectionRatio >= 0.6)) {
        greeted = true
        waveStart = performance.now() / 1000 + 0.6
      }
    },
    { threshold: [0, 0.6] },
  )
  watcher.observe(canvas)
  const sizes = new ResizeObserver(([entry]) => {
    resize(entry.contentRect.width, entry.contentRect.height)
    if (!running) draw()
  })
  sizes.observe(canvas)

  const onVisibility = () => (document.hidden ? rest() : seen && run())
  // a touch is a tap or a scroll, not somewhere to look
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    pointerX = e.clientX
    pointerY = e.clientY
    movedAt = performance.now() / 1000
  }
  // a wheel moves the page under a pointer that stays put: still following it
  const onScroll = () => {
    if (movedAt > -Infinity) movedAt = performance.now() / 1000
  }
  const onEnter = (e: PointerEvent) => { hovering = e.pointerType !== 'touch' }
  const onLeave = () => { hovering = false }
  const onLost = () => {
    rest()
    opts.onLost()
  }
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('scroll', onScroll, { passive: true })
  canvas.addEventListener('pointerenter', onEnter)
  canvas.addEventListener('pointerleave', onLeave)
  // shortcut: a lost context ends the robot for this visit (the environment map
  // would need rebuilding to restore it); worth handling if phones lose it often
  canvas.addEventListener('webglcontextlost', onLost)

  resize(canvas.clientWidth, canvas.clientHeight)
  draw()

  return {
    wave() {
      if (opts.still) {
        setFace(true)
        draw()
        window.clearTimeout(faceTimer)
        faceTimer = window.setTimeout(() => { setFace(false); draw() }, 1400)
        return
      }
      const t = performance.now() / 1000
      if (t >= waveStart + WAVE_S) waveStart = t
    },
    dispose() {
      rest()
      window.clearTimeout(faceTimer)
      watcher.disconnect()
      sizes.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('scroll', onScroll)
      canvas.removeEventListener('pointerenter', onEnter)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('webglcontextlost', onLost)
      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        geometries.add(o.geometry)
        for (const m of [o.material].flat()) materials.add(m)
      })
      for (const g of geometries) g.dispose()
      for (const m of materials) m.dispose()
      boardMap.dispose()
      contactMap.dispose()
      environment.dispose()
      key.dispose()
      renderer.forceContextLoss()
      renderer.dispose()
    },
  }
}
