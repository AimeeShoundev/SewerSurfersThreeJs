import { WebGLRenderer } from './vendor/three.module.min.js'
import { Ride } from './ride.mjs'
import { World, loadMaterials } from './world.mjs'

const ui = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), el => [el.id, el]))
const instructions = ui.description.textContent
if (matchMedia('(pointer: coarse)').matches) ui.controls.textContent = 'Hold either side of the screen to steer'
const keys = new Set()
const pointers = new Map()
let world, renderer, audio, current, nextSplash, nextDrip
let ride = new Ride(Date.now() >>> 0)
let state = 'menu'
let lastFrame = performance.now()
let clock = 0

function clockText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds) % 60).padStart(2, '0')
}

function prepareSound() {
  if (audio || !window.AudioContext) return
  audio = new AudioContext()
  const buffer = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate)
  const samples = buffer.getChannelData(0)
  let filtered = 0
  for (let i = 0; i < samples.length; i++) {
    filtered += (Math.random() * 2 - 1 - filtered) * .32
    samples[i] = filtered * .65 + .03 * Math.sin(i * 302 / audio.sampleRate)
  }
  current = audio.createBufferSource()
  current.buffer = buffer
  current.loop = true
  current.connect(audio.destination)
  current.start()
}

function updateSound() {
  if (!audio || ui.sound.ariaPressed !== 'true') return
  current.playbackRate.value = .75 + ride.speed * .02
  const now = audio.currentTime
  if (ride.time >= nextDrip) {
    const drip = audio.createOscillator()
    const gain = audio.createGain()
    drip.frequency.setValueAtTime(800, now)
    drip.frequency.linearRampToValueAtTime(1500, now + .13)
    gain.gain.setValueAtTime(.08, now)
    gain.gain.exponentialRampToValueAtTime(.001, now + .18)
    drip.connect(gain).connect(audio.destination)
    drip.start()
    drip.stop(now + .2)
    nextDrip = ride.time + 1.3 + Math.random() * 2.2
  }
  if (ride.time >= nextSplash) {
    const splash = audio.createBufferSource()
    const gain = audio.createGain()
    splash.buffer = current.buffer
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(.54, now + .08)
    gain.gain.linearRampToValueAtTime(0, now + .45)
    splash.connect(gain).connect(audio.destination)
    splash.start(now, Math.random() * 3, .45)
    nextSplash = ride.time + (ride.path.fork ? .42 : 1.15) + Math.random()
  }
}

function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight, false)
  const camera = world.camera
  camera.aspect = innerWidth / innerHeight
  camera.fov = Number(ui.fov.value)
  camera.updateProjectionMatrix()
  if (state === 'menu' && camera.aspect > 1) {
    camera.projectionMatrix.elements[8] = -.42
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
}

function changeState(next) {
  state = next
  const playing = state === 'playing'
  keys.clear()
  pointers.clear()
  ui.menu.hidden = playing
  ui.hud.hidden = !playing
  ui.controls.hidden = state === 'finished'
  ui.title.src = state === 'finished' ? 'assets/Reached.png' : 'assets/Title.png'
  ui.title.alt = state === 'finished' ? 'Exit reached' : 'Sewer Surfer'
  ui.description.textContent = state === 'finished'
    ? clockText(ride.time) + ' · ' + Math.round(ride.distance) + ' m · ' + ride.junctions + ' forks · Seed ' + ride.seed
    : instructions
  ui.start.textContent = (state === 'finished' ? 'New run' : state === 'paused' ? 'Resume' : 'Start run') + '   →'
  if (playing && ui.sound.ariaPressed === 'true') {
    prepareSound()
    audio?.resume()
  } else audio?.suspend()
  lastFrame = performance.now()
  resize()
}

function start() {
  if (!world || state === 'playing') return
  if (ride.finished) ride = new Ride((ride.seed + 1) >>> 0)
  if (state !== 'paused') nextSplash = nextDrip = 0
  changeState('playing')
}

function pause() {
  if (state === 'playing') changeState('paused')
}

ui.start.onclick = start
ui.pause.onclick = pause
ui.sound.onclick = () => {
  const enabled = ui.sound.ariaPressed !== 'true'
  ui.sound.ariaPressed = String(enabled)
  ui.sound.textContent = enabled ? 'Sound on' : 'Sound off'
}
ui.fov.oninput = () => {
  ui.angle.textContent = ui.fov.value + '°'
  if (world) resize()
}

const left = ['ArrowLeft', 'KeyA'], right = ['ArrowRight', 'KeyD']
window.addEventListener('keydown', event => {
  if (event.repeat) return
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (state === 'paused') start()
    else pause()
  }
  if (['Enter', 'Space'].includes(event.code) && event.target === document.body) {
    event.preventDefault()
    start()
  }
  if (state === 'playing' && [...left, ...right].includes(event.code)) {
    event.preventDefault()
    keys.add(event.code)
  }
})
window.addEventListener('keyup', event => keys.delete(event.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

function steer(event) {
  if (state !== 'playing') return
  event.preventDefault()
  event.target.setPointerCapture(event.pointerId)
  pointers.set(event.pointerId, event.clientX < innerWidth / 2 ? -1 : 1)
}
document.querySelector('canvas').onpointerdown = steer
for (const button of ui.touch.children) button.onpointerdown = steer
window.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId))

function updateHud() {
  ui.time.textContent = clockText(ride.time)
  ui.distance.textContent = Math.floor(ride.distance) + ' m'
  ui.forks.textContent = 'Forks ' + ride.junctions
  ui.lanes.hidden = !ride.path.fork
  if (!ride.path.fork) return
  if (ui.lanes.childElementCount !== ride.next.length) {
    const labels = ['← LEFT', 'RIGHT →']
    if (ride.next.length === 3) labels.splice(1, 0, 'CENTER')
    ui.lanes.replaceChildren(...labels.map(label => {
      const span = document.createElement('span')
      span.textContent = label
      return span
    }))
  }
  Array.from(ui.lanes.children).forEach((span, index) => span.classList.toggle('selected', index === ride.lane))
}

function frame(now) {
  const dt = Math.max(0, Math.min(.25, (now - lastFrame) / 1000))
  lastFrame = now
  if (state === 'playing') {
    const held = [...pointers.values()]
    const steerLeft = left.some(key => keys.has(key)) || held.includes(-1)
    const steerRight = right.some(key => keys.has(key)) || held.includes(1)
    const steps = Math.ceil(dt / .025)
    for (let i = 0; i < steps; i++) ride.advance(dt / steps, steerRight - steerLeft)
    updateHud()
    updateSound()
    if (ride.finished) changeState('finished')
  }
  if (state !== 'paused') clock += dt
  world.update(ride, clock, state === 'menu')
  renderer.render(world.scene, world.camera)
  requestAnimationFrame(frame)
}

try {
  renderer = new WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true })
  world = new World(await loadMaterials())
  window.addEventListener('resize', resize)
  changeState('menu')
  ui.start.disabled = false
  requestAnimationFrame(frame)
} catch (error) {
  console.error(error)
  ui.start.textContent = 'Unable to load game'
  ui.description.textContent = 'Open this page through a local web server with WebGL 2 enabled.'
}
