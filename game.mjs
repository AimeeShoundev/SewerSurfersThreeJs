import { WebGLRenderer } from './vendor/three.module.min.js'
import { createLibrary } from './music/library.mjs'
import { MusicManager } from './music/manager.mjs'
import { AudioEnvironment } from './music/environment.mjs'
import { Ride } from './ride.mjs'
import { World, loadMaterials } from './world.mjs'

const ui = Object.fromEntries(Array.from(document.querySelectorAll('[id]'), el => [el.id, el]))
const instructions = ui.description.textContent
if (matchMedia('(pointer: coarse)').matches) ui.controls.textContent = 'Hold either side to steer. Hold the middle to center.'
const keys = new Set()
const pointers = new Map()
let world, renderer, audio, master, soundtrack, environment, music, bank
let ride = new Ride(Date.now() >>> 0)
let state = 'menu'
let lastFrame = performance.now()
let clock = 0

function clockText(seconds) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds) % 60).padStart(2, '0')
}

function setSound(enabled) {
  ui.sound.ariaPressed = String(enabled)
  ui.sound.textContent = enabled ? 'Sound on' : 'Sound off'
  ui.mute.ariaPressed = String(!enabled)
  ui.mute.textContent = enabled ? '♪' : '♪̸'
  ui.mute.title = enabled ? 'Mute audio' : 'Unmute audio'
  ui.mute.setAttribute('aria-label', ui.mute.title)
  master?.gain.setTargetAtTime(enabled ? .82 : 0, audio.currentTime, .012)
}

function startAudio() {
  if (!window.AudioContext || !bank) return
  if (!audio) {
    audio = new AudioContext()
    master = audio.createGain()
    master.gain.value = ui.sound.ariaPressed === 'true' ? .82 : 0
    const limiter = audio.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.ratio.value = 6
    limiter.attack.value = .003
    master.connect(limiter).connect(audio.destination)
    soundtrack = audio.createGain()
    soundtrack.gain.value = Number(ui.volume.value) / 100
    soundtrack.connect(master)
    environment = new AudioEnvironment(audio, master)
  }
  audio.resume()
  if (state === 'paused') return
  music?.stop()
  music = new MusicManager(audio, bank, soundtrack)
  music.start(ride)
  environment.start(ride)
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
  if (state === 'paused') audio?.suspend()
  if (state === 'finished') {
    environment?.stop()
    music?.finish()
  }
  lastFrame = performance.now()
  resize()
}

function start() {
  if (!world || state === 'playing') return
  if (ride.finished) ride = new Ride((ride.seed + 1) >>> 0)
  startAudio()
  changeState('playing')
}

function pause() {
  if (state === 'playing') changeState('paused')
}

ui.start.onclick = start
ui.pause.onclick = pause
ui.sound.onclick = ui.mute.onclick = () => setSound(ui.sound.ariaPressed !== 'true')
ui.volume.oninput = () => {
  if (soundtrack) soundtrack.gain.setTargetAtTime(Number(ui.volume.value) / 100, audio.currentTime, .02)
}
ui.fov.oninput = () => {
  ui.angle.textContent = ui.fov.value + '°'
  if (world) resize()
}

const directions = new Map([
  ['ArrowLeft', -1], ['KeyA', -1], ['ArrowRight', 1], ['KeyD', 1],
  ['ArrowUp', 0], ['KeyW', 0]
])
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
  if (state === 'playing' && (directions.has(event.code) || event.code === 'KeyS' || event.code === 'ArrowDown')) {
    event.preventDefault()
    keys.add(event.code)
    if (directions.has(event.code)) ride.choose(directions.get(event.code))
  }
})
window.addEventListener('keyup', event => keys.delete(event.code))
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

function steer(event) {
  if (state !== 'playing') return
  event.preventDefault()
  event.target.setPointerCapture(event.pointerId)
  const x = event.clientX / innerWidth
  const direction = x < .4 ? -1 : x > .6 ? 1 : 0
  pointers.set(event.pointerId, direction)
  ride.choose(direction)
}
document.querySelector('canvas').onpointerdown = steer
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  window.addEventListener(type, event => pointers.delete(event.pointerId))
}

function updateHud() {
  ui.time.textContent = clockText(ride.time)
  ui.distance.textContent = Math.floor(ride.distance) + ' m'
  ui.forks.textContent = 'Forks ' + ride.junctions
}

function frame(now) {
  const dt = Math.max(0, Math.min(.25, (now - lastFrame) / 1000))
  lastFrame = now
  if (state === 'playing') {
    let direction
    for (const key of keys) if (directions.has(key)) direction = directions.get(key)
    for (const value of pointers.values()) direction = value
    const brake = keys.has('KeyS') || keys.has('ArrowDown')
    ride.advance(dt, direction ?? 0, direction === 0, brake)
    updateHud()
    environment?.update(ride)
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
  if (window.AudioContext) bank = createLibrary()
  window.addEventListener('resize', resize)
  changeState('menu')
  ui.start.disabled = false
  requestAnimationFrame(frame)
} catch (error) {
  console.error(error)
  ui.start.textContent = 'Unable to load game'
  ui.description.textContent = 'Open this page through a local web server with WebGL 2 enabled.'
}
