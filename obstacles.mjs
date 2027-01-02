import * as THREE from './vendor/three.module.min.js'
import { generator, point, rotation, waterLevel } from './ride.mjs'

const shapes = {
  box: new THREE.BoxGeometry(),
  sphere: new THREE.SphereGeometry(.5, 12, 8),
  tube: new THREE.CylinderGeometry(.5, .5, 1, 16),
  tooth: new THREE.ConeGeometry(.5, 1, 5)
}
const materials = new Map()

function part(parent, shape, color, position, scale) {
  if (!materials.has(color)) materials.set(color, new THREE.MeshStandardMaterial({ color, roughness: .65 }))
  const mesh = new THREE.Mesh(shapes[shape], materials.get(color))
  mesh.position.fromArray(position)
  mesh.scale.fromArray(scale)
  parent.add(mesh)
  return mesh
}

export function thrownTrash(kind) {
  const root = new THREE.Group()
  if (kind === 0) {
    part(root, 'tube', 0xe94823, [0,0,0], [.57,.82,.57])
    for (const y of [-.39,.39]) part(root, 'tube', 0xc9d1c8, [0,y,0], [.6,.08,.6])
    part(root, 'tube', 0xf2da93, [0,0,0], [.59,.18,.59])
  } else if (kind === 1) {
    part(root, 'sphere', 0x253534, [0,0,0], [.88,.76,.79])
    part(root, 'tooth', 0x38453f, [0,.43,0], [.32,.29,.32]).rotation.z = Math.PI
    part(root, 'tube', 0xffbe37, [0,.32,0], [.25,.07,.25])
  } else {
    part(root, 'box', 0xbc7338, [0,0,0], [.84,.68,.68])
    part(root, 'box', 0xffcf6e, [0,0,0], [.18,.72,.71])
    part(root, 'box', 0xece4ca, [.25,.12,.35], [.26,.19,.03])
  }
  return root
}

function alligator(root) {
  const green = 0x416438
  const dark = 0x25422b
  const jaw = new THREE.Group()
  root.userData.jaw = jaw
  root.add(jaw)
  jaw.position.set(0, .27, .2)
  part(root, 'sphere', dark, [0,.22,-.75], [1.45,.68,2.25])
  part(root, 'sphere', green, [0,.06,-2.18], [.57,.35,2.22])
  part(root, 'box', green, [0,.11,.85], [.94,.24,1.3])
  part(jaw, 'box', green, [0,.21,.63], [.94,.31,1.32])
  part(jaw, 'box', 0x5e2b21, [0,.045,.63], [.86,.06,1.23])
  for (const side of [-1, 1]) {
    part(root, 'sphere', green, [side*.67,.09,-.58], [.68,.31,.62])
    part(jaw, 'sphere', 0xffb922, [side*.34,.46,.15], [.28,.25,.23])
    part(jaw, 'sphere', 0x101209, [side*.34,.47,.26], [.08,.23,.08])
    for (let i = 0; i < 5; i++) {
      part(jaw, 'tooth', 0xffedbf, [side*.4,-.035,.25+i*.21], [.12,.21,.12]).rotation.z = Math.PI
      part(root, 'tooth', 0xffedbf, [side*.41,.26,.3+i*.21], [.12,.19,.12])
    }
  }
}

function trash(root) {
  const random = generator(702)
  part(root, 'sphere', 0x423a23, [0, -.07, 0], [2.8, .45, 3.7])
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    const x = Math.cos(a) * .89
    const z = Math.sin(a) * 1.26
    const bag = part(root, 'sphere', i % 2 ? 0x1c2721 : 0x282326, [x, .24, z], [.85, .64, .95])
    bag.rotation.z = random() - .5
    part(root, 'tooth', 0x282326, [x, .59, z], [.21, .21, .2]).rotation.z = Math.PI
  }
  for (let i = 0; i < 5; i++) {
    const cardboard = part(root, 'box', 0xaa7953, [random() - .5, .28 + i * .044, random() * 2 - 1], [1.2, .065, .85])
    cardboard.rotation.set(.22, random() * 3, random() * .25)
  }
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    const x = Math.cos(angle) * 1.27
    const z = Math.sin(angle) * 1.65
    const color = [0x9e3822, 0x97a09b, 0x56764a, 0xb7ad86][i % 4]
    const can = part(root, 'tube', color, [x,.22,z], [.26,.46,.26])
    can.rotation.set(random() * 2, angle, random() * 2)
    part(can, 'tube', 0xc2b796, [0,.48,0], [1,.08,1])
  }
  const tire = new THREE.Mesh(new THREE.TorusGeometry(.53,.13,8,18), materials.get(0x282326))
  tire.position.set(0,.55,.38)
  tire.rotation.set(1.18, .12, .45)
  root.add(tire)
}

export class Obstacles {
  constructor(world, feedback, gems) {
    this.world = world
    this.feedback = feedback
    this.paths = new WeakMap()
    this.gems = gems
    this.pool = new Map()
    this.active = new Set()
  }

  forPath(path) {
    if (this.paths.has(path)) return this.paths.get(path)
    const items = []
    const random = generator(path.route.seed ^ 0x2aa91b)
    if (!path.fork && !path.terminal) {
      const { sector, route } = path
      const slow = route.rings === false
      const spacing = (slow ? 96 : 88) - sector * 7
      const first = !path.start ? 68 : slow ? 43 + random() * 4 : route.fall || route.rapids ? 96 : 42 + random() * 18
      for (let d = first; d < route.length - 18; d += spacing + random() * 32) {
        const side = random() < .5 ? -1 : 1
        const gator = slow && (!items.length || random() < .45 + sector * .07)
        const size = gator ? 1 + sector * .04 : .85 + random() * .27
        const x = side * (gator ? 1.45 - sector * .08 : path.start ? 2.1 - sector * .12 + random() * .48 : 1.8)
        items.push({ type: gator ? 'alligator' : 'trash', d, x, size, phase: random() * Math.PI * 2 })
      }
      const count = route.rings ? 4 : route.theme === 'treasure' ? 3 : 1
      for (let i = 0; i < count; i++) {
        let d = 18 + (route.length - 33) * (i + .45) / count
        if (items.some(item => Math.abs(item.d - d) < 12)) {
          if (count > 1) continue
          d = 18
        }
        const index = Math.floor(random() * 5)
        items.push({ type: 'gem', index, d, x: (random() - .5) * 4.6, size: 1, phase: random() * Math.PI * 2 })
      }
    }
    this.paths.set(path, items)
    return items
  }

  spawn(item) {
    const key = item.type === 'gem' ? item.index : item.type
    if (!this.pool.has(key)) this.pool.set(key, [])
    item.root = this.pool.get(key).pop() ?? new THREE.Group()
    if (!item.root.children.length) {
      if (item.type === 'gem') item.root.add(this.gems[item.index].clone())
      else if (item.type === 'alligator') alligator(item.root)
      else trash(item.root)
    }
    item.root.scale.setScalar(item.size)
    this.world.scene.add(item.root)
  }

  release(item) {
    item.root.removeFromParent()
    this.pool.get(item.type === 'gem' ? item.index : item.type).push(item.root)
    item.root = null
  }

  animate(item, path, ride, ahead) {
    const { root, phase } = item
    const time = ride.time + phase
    const frame = path.sample(item.d)
    const wave = .29 * Math.sin((path.start + item.d) * .33 - ride.time * 4)
      + .13 * Math.sin((path.start + item.d) * .7 - ride.time * 6)
    root.position.copy(point(frame, item.x, waterLevel + .04 + wave))
    root.rotation.copy(rotation(frame))
    if (item.type === 'gem') {
      root.position.copy(point(frame, item.x, waterLevel + 1.04 + .15 * Math.sin(time * 3)))
      root.rotateY(time * 2.9)
      return
    }
    if (item.type === 'alligator') {
      const snap = THREE.MathUtils.smoothstep(ahead, 1, 9)
      root.userData.jaw.rotation.x = -.88 * snap + .05 * Math.sin(time * 5)
      root.rotateZ(.07 * Math.sin(time * 2))
      return
    }
    root.rotateZ(.1 * Math.sin(time * 2))
    root.rotateX(.07 * Math.cos(time * 4))
    root.rotateY(.35 * Math.sin(time * .7))
  }

  cross(item, ride, score, ahead) {
    // Sweep the tube rim across the island's elliptical footprint. This
    // catches a glancing hit even if a slow frame skips the island center.
    const gator = item.type === 'alligator'
    const gem = item.type === 'gem'
    const width = gem ? 1.4 : (gator ? .65 : 1.4) * item.size + 1.11
    const length = gem ? 1.4 : (gator ? 1.55 : 1.85) * item.size + 1.11
    const x = (ride.offset - item.x) / width
    const z = ahead / length
    const dx = x - (item.lastX ?? x)
    const dz = z - (item.lastZ ?? z)
    const movement = dx * dx + dz * dz
    const t = movement ? THREE.MathUtils.clamp((x * dx + z * dz) / movement, 0, 1) : 0
    const gap = (Math.hypot(x - t * dx, z - t * dz) - 1) * width
    item.lastX = x
    item.lastZ = z
    item.closest = Math.min(item.closest ?? Infinity, gap)
    if (gap <= 0) {
      item.passed = true
      if (gem) {
        score.gems++
        this.feedback(item.root.position, score.reward(100 + item.index * 50), 'GEM!')
        return
      }
      const loss = score.crash(ride, Math.sign(x) || -Math.sign(item.x), gator ? 150 : 100)
      this.feedback(item.root.position, -loss, loss === null ? 'SHIELD!' : gator ? 'BITE!' : 'TRASH!')
    } else if (ahead <= -length) {
      item.passed = true
      if (gem || item.closest >= .55) return
      score.nearMisses++
      this.feedback(item.root.position, score.reward(75), 'NEAR MISS!')
    }
  }

  update(ride, score) {
    const visible = new Set()
    if (!ride.finished) for (const path of [ride.path, ...ride.next]) {
      for (const item of this.forPath(path)) {
        const ahead = path.start + item.d - ride.distance
        if (ahead > 90 || ahead < -15 || (item.passed && ahead < -4)) continue
        if (!item.root) this.spawn(item)
        this.animate(item, path, ride, ahead)
        if (!item.passed && path === ride.path) this.cross(item, ride, score, ahead)
        if (item.type === 'gem' && item.passed) {
          if (!this.active.has(item)) this.release(item)
          continue
        }
        visible.add(item)
      }
    }
    for (const item of this.active) if (!visible.has(item)) this.release(item)
    this.active = visible
  }
}
