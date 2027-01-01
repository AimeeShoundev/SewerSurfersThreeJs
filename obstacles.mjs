import * as THREE from './vendor/three.module.min.js'
import { generator, point, rotation, waterLevel } from './ride.mjs'
import { sectors } from './sectors.mjs'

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

function gator(root) {
  const green = 0x418626
  part(root, 'box', green, [0,.08,.63], [.94,.3,1.38])
  const top = new THREE.Group()
  top.position.set(0,.23,.02)
  root.add(top)
  root.userData.top = top
  part(top, 'box', green, [0,.19,.64], [.96,.34,1.42])
  part(root, 'sphere', 0x36571e, [0,.26,-.9], [1.48,.72,2.8])
  part(root, 'sphere', green, [0,.18,-2.12], [.56,.34,2.25])
  for (const side of [-1, 1]) {
    part(top, 'sphere', 0xffb51c, [side*.35,.42,.18], [.25,.26,.25])
    part(top, 'sphere', 0x121616, [side*.35,.45,.29], [.09,.22,.08])
    part(root, 'sphere', green, [side*.7,.18,-.76], [.76,.18,.45])
    for (let i = 0; i < 5; i++) {
      part(top, 'tooth', 0xffefbc, [side*.42,-.025,.26+i*.24], [.13,.22,.13]).rotation.z = Math.PI
      part(root, 'tooth', 0xffefbc, [side*.41,.29,.26+i*.24], [.12,.2,.12])
    }
  }
}

function fan(root) {
  const rotor = new THREE.Group()
  root.add(rotor)
  root.userData.rotor = rotor
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group()
    arm.rotation.z = i * Math.PI * 2 / 3
    rotor.add(arm)
    part(arm, 'box', 0x889599, [0,1.84,0], [.62,3.2,.17])
    part(arm, 'box', 0xffb022, [0,3.2,.1], [.64,.5,.15])
    part(arm, 'box', 0x242328, [0,2.83,.1], [.64,.2,.15])
  }
  part(root, 'tube', 0xa74722, [0,0,0], [1,.6,1]).rotation.x = Math.PI / 2
}

function raft(root, models) {
  for (let i = -2; i <= 2; i++) part(root, 'box', 0xab7046, [i*.36,0,0], [.34,.14,2.1])
  const rat = models.mouse.clone()
  rat.position.y = .22
  rat.scale.setScalar(.95)
  rat.rotation.y = Math.PI
  root.userData.rat = rat
  root.add(rat)
  part(root, 'box', 0xff634a, [0,.33,-.65], [.65,.36,.3])
}

function grate(root) {
  for (let i = -5; i <= 5; i++) {
    part(root, 'box', 0x667b83, [i*.7,2.8,0], [.12,3.6,.18])
  }
  part(root, 'box', 0xffac39, [0,1,0], [7.4,.15,.22])
  for (const side of [-1, 1]) part(root, 'box', 0x46555d, [side*3.6,.5,0], [.21,1.1,.21])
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

function pipe(root) {
  part(root, 'tube', 0xa5472a, [0,.66,0], [1.2,1.1,1.2]).rotation.z = Math.PI/2
  const jet = part(root, 'tube', 0x86efff, [-.6,.66,0], [.7,1,.7])
  jet.rotation.z = Math.PI/2
  root.userData.jet = jet
}

function pickup(root, type) {
  if (type === 'gold') {
    part(root, 'tube', 0xffc72c, [0,0,0], [1,1,1]).rotation.x = Math.PI / 2
    part(root, 'tube', 0x4b3210, [0,0,.51], [.38,.03,.38]).rotation.x = Math.PI / 2
    part(root, 'box', 0xffed81, [.4,-.56,0], [.22,.85,1])
  } else {
    const colors = { magnet: 0xff4d48, shield: 0x64dfff, boost: 0xc1ff38, shrink: 0xcf79ff }
    part(root, 'sphere', colors[type], [0,0,0], [1,1,1])
    const marker = new THREE.Group()
    root.add(marker)
    marker.position.z = .51
    if (type === 'magnet') {
      for (const side of [-1,1]) part(marker,'box',0xffffff,[side*.18,.05,0],[.1,.38,.04])
      part(marker,'box',0xffffff,[0,-.15,0],[.43,.1,.04])
    } else if (type === 'shield') {
      part(marker,'box',0xffffff,[0,0,0],[.5,.12,.04])
      part(marker,'box',0xffffff,[0,0,0],[.12,.5,.04])
    } else {
      for (const side of [-1,1]) {
        const arrow = part(marker,'box',0xffffff,[side*.11,0,0],[.32,.08,.05])
        arrow.rotation.z = side * (type === 'boost' ? -.74 : .74)
      }
    }
  }
}

function makeObject(type, models) {
  const root = new THREE.Group()
  const build = { gator, fan, raft, pipe, grate, trash }[type]
  if (build) build(root, models)
  else pickup(root, type)
  return root
}

const powers = ['magnet', 'shield', 'boost', 'shrink']

export class Obstacles {
  constructor(world, models, feedback) {
    this.world = world
    this.models = models
    this.feedback = feedback
    this.paths = new WeakMap()
    this.pool = new Map()
    this.active = new Set()
  }

  forPath(path) {
    if (this.paths.has(path)) return this.paths.get(path)
    const items = []
    const random = generator(path.route.seed ^ 0x2aa91b)
    const mix = sectors[path.sector].obstacles
    const add = (type, d, x, height, hazard = false) => {
      items.push({ type, d, x, height, hazard, phase: random() * Math.PI * 2, passed: false })
    }
    if (!path.fork && !path.terminal) {
      const { sector, route } = path
      const calm = route.pace < .9
      const spacing = calm ? 125 - sector * 5 : 97 - sector * 9
      // Leave room to change lanes and keep the fastest part of a drop clear.
      const first = !path.start ? 58 : route.fall || route.rapids ? 96 : 42 + random() * 9
      for (let d = first; d < route.length - 18; d += spacing + random() * 32) {
        const side = random() < .5 ? -1 : 1
        const type = !path.start ? 'gator' : route.theme === 'rat' ? 'raft' : mix[Math.floor(random() * mix.length)]
        const x = type === 'grate' || type === 'fan' ? 0 : side * (type === 'pipe' ? 4.28 : 1.65)
        add(type, d, x, type === 'fan' ? 1.75 : .12, true)
        const island = d + 32
        if (island < route.length - 5 && (!path.start || (!calm && random() < .12 + sector * .12))) {
          add('trash', island, -side * 1.75, .04, true)
        }
        if (type === 'grate') {
          // Keep the approach to the shrink pickup open after a trash island.
          const previous = items.find(item => item.type === 'trash' && item.d < d && d - item.d < 50)
          if (previous) items.splice(items.indexOf(previous), 1)
          add('shrink', d - 32, 0, 1)
        } else if (random() < .57) add(powers[Math.floor(random() * 4)], d + 9, -side * 1.6, .84)
        if (random() < .065 || path.route.theme === 'secret' || path.route.theme === 'treasure') {
          add('gold', d - 30, -side * 2, .84)
        }
      }
    }
    this.paths.set(path, items)
    return items
  }

  spawn(item) {
    item.root = this.pool.get(item.type)?.pop() ?? makeObject(item.type, this.models)
    this.world.scene.add(item.root)
  }

  release(item) {
    item.root.removeFromParent()
    if (!this.pool.has(item.type)) this.pool.set(item.type, [])
    this.pool.get(item.type).push(item.root)
    item.root = null
  }

  animate(item, path, ride, ahead) {
    const { root, type, phase } = item
    const time = ride.time + phase
    const frame = path.sample(item.d)
    const wave = .29 * Math.sin((path.start + item.d) * .33 - ride.time * 4)
      + .13 * Math.sin((path.start + item.d) * .7 - ride.time * 6)
    const height = item.height + (item.hazard ? 0 : .14 * Math.sin(time * 3))
      + (['gator', 'raft', 'trash'].includes(type) ? wave : 0)
    root.position.copy(point(frame, item.x, waterLevel + height))
    root.rotation.copy(rotation(frame))
    if (type === 'trash') {
      root.rotateZ(.1 * Math.sin(time * 2))
      root.rotateX(.07 * Math.cos(time * 4))
      root.rotateY(.35 * Math.sin(time * .7))
    } else if (type === 'gator') {
      const snap = THREE.MathUtils.smoothstep(ahead, 1, 10)
      root.userData.top.rotation.x = -.86 * snap + .08 * Math.sin(time * 9)
    } else if (type === 'fan') {
      root.userData.rotor.rotation.z = time * (1.14 + .14 * path.sector)
    } else if (type === 'pipe') {
      root.rotation.y += item.x > 0 ? 0 : Math.PI
      const length = 3.8 * THREE.MathUtils.smoothstep(ahead, 0, 24)
      root.userData.jet.scale.y = length
      root.userData.jet.position.x = -.6 - length / 2
    } else if (type === 'raft') {
      root.userData.rat.rotation.z = .12 * Math.sin(time * 5)
      root.rotateZ(.12 * Math.sin(time * 4))
    } else if (!item.hazard) {
      root.rotateY(time * 2.8)
      if (ride.magnetRange > .65 && Math.abs(ride.offset - item.x) <= ride.magnetRange && ahead < 9) {
        root.position.lerp(point(frame, ride.offset, waterLevel + .55), Math.max(0, 1 - ahead / 9))
      }
    }
  }

  cross(item, ride, score) {
    item.passed = true
    const delta = Math.abs(ride.offset - item.x)
    if (!item.hazard) {
      if (delta > ride.magnetRange) return
      if (item.type === 'shield') ride.shields++
      if (item.type === 'shrink') ride.shrinkUntil = ride.time + 6
      if (item.type === 'magnet') ride.magnetUntil = ride.time + 9
      if (item.type === 'boost') ride.boostUntil = ride.time + 3
      const value = score.collect(item.type)
      this.feedback(item.root.position, value, item.type.toUpperCase())
      return
    }
    let gap = delta - (ride.small ? .63 : 1.08)
    if (item.type === 'trash') gap = delta - (ride.small ? 1.36 : 1.85)
    if (item.type === 'pipe') gap = delta - 3.3
    if (item.type === 'grate') gap = ride.small ? 1 : -1
    if (item.type === 'fan') {
      const angle = Math.atan2(-1.45, ride.offset) - item.root.userData.rotor.rotation.z
      const sector = Math.PI * 2 / 3
      gap = Math.hypot(1.45, ride.offset) * Math.sin(Math.abs(angle - Math.round(angle / sector) * sector)) - (ride.small ? .35 : .67)
    }
    if (gap <= 0) {
      const hit = score.crash(ride, -Math.sign(item.x || ride.offset))
      if (hit) this.feedback(item.root.position, 0, 'HIT!')
    } else if (gap < .55) {
      score.nearMisses++
      score.bonus += 75
      this.feedback(item.root.position, 75, 'NEAR MISS!')
    }
  }

  update(ride, score, dt) {
    const visible = new Set()
    if (!ride.finished) for (const path of [ride.path, ...ride.next]) {
      for (const item of this.forPath(path)) {
        if (item.passed) continue
        if (item.type === 'raft' && item.root) item.d += dt * 9
        const ahead = path.start + item.d - ride.distance
        if (ahead > 65 || ahead < -15) continue
        if (!item.root) this.spawn(item)
        this.animate(item, path, ride, ahead)
        if (ahead <= 0 && path === ride.path) {
          this.cross(item, ride, score)
          if (!this.active.has(item)) this.release(item)
        }
        else visible.add(item)
      }
    }
    for (const item of this.active) if (!visible.has(item)) this.release(item)
    this.active = visible
  }
}
