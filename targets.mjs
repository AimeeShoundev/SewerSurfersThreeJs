import * as THREE from './vendor/three.module.min.js'
import { AnimatedPest } from './models.mjs'
import { generator, point, radius, rotation } from './ride.mjs'

const crawlers = ['cockroach', 'spider', 'mouse']
const depths = { spider: .68, cockroach: 1.03, mouse: .76 }
const maxArc = 1.98

// Measure the route around the wall from the crown. At a fork the crown
// stretches into a flat strip between the two curved sides.
function crawl(enemy, path, dt) {
  enemy.age += dt
  const phase = enemy.phase + enemy.age * enemy.rate
  const distance = Math.max(2, enemy.origin - enemy.speed * enemy.age)
  const frame = path.sample(distance)
  const depth = depths[enemy.type] * enemy.object.scale.y
  const r = radius - depth
  const crown = radius * (frame.width - 1)
  const span = crown + r * maxArc
  const across = span * Math.sin(phase)
  const flat = THREE.MathUtils.clamp(across, -crown, crown)
  const angle = (across - flat) / r
  enemy.distance = path.start + distance
  enemy.position.copy(point(frame, flat + r * Math.sin(angle), r * Math.cos(angle)))
  enemy.object.position.copy(enemy.position)
  enemy.object.rotation.copy(rotation(frame))
  enemy.object.rotateZ(Math.PI - angle)
  const sideways = -span * enemy.rate * Math.cos(phase)
  enemy.object.rotateY(Math.atan2(sideways, enemy.speed))
}

export class Targets {
  constructor(world, models) {
    this.world = world
    this.models = models
    this.falling = new Set()
    this.ray = new THREE.Raycaster()
    this.active = new Set()
    this.paths = new WeakMap()
  }

  // Passage-local seeds keep spawns stable when the world streams sections.
  forPath(path) {
    if (this.paths.has(path)) return this.paths.get(path)
    const random = generator(path.route.seed ^ 0x65339)
    const enemies = []
    // More crawlers per metre in each successive tunnel, independent of
    // the branch length. Only nearby targets get a live model.
    const density = 1 + path.stage / 145
    for (let d = path.start ? 8 : 17; d < path.route.length - 5; d += (9 + random() * 3) / density) {
      const index = enemies.length
      const opening = path.start === 0 && index < 3
      const type = opening ? crawlers[index] : crawlers[Math.floor(random() * crawlers.length)]
      const phase = opening ? [-.86, 1.4, 0][index] : index * 2.4 + random() * .6
      enemies.push({
        type, position: new THREE.Vector3(), origin: d, phase, age: 0,
        speed: .95 + random() * 1.05, rate: .32 + random() * .28,
        distance: path.start + d, defeated: false
      })
    }
    this.paths.set(path, enemies)
    return enemies
  }

  spawn(enemy) {
    enemy.model = new AnimatedPest(this.models, enemy.type, enemy.distance)
    enemy.object = enemy.model.root
    this.world.scene.add(enemy.object)
  }

  update(ride, dt) {
    for (const model of this.falling) {
      if (ride.finished || model.fall(dt)) {
        model.dispose()
        this.falling.delete(model)
      }
    }
    const visible = new Set()
    if (!ride.finished) {
      for (const path of [ride.path, ...ride.next]) {
        for (const enemy of this.forPath(path)) {
          const ahead = enemy.distance - ride.distance
          if (enemy.defeated || ahead < 1 || ahead > 48) continue
          visible.add(enemy)
          if (!this.active.has(enemy)) this.spawn(enemy)
          crawl(enemy, path, dt)
          enemy.model.update(enemy.distance - ride.distance, dt)
        }
      }
    }
    for (const enemy of this.active) {
      if (visible.has(enemy)) continue
      enemy.model.dispose()
      enemy.model = enemy.object = null
    }
    this.active = visible
  }

  shoot(x, y, clowns) {
    const { camera, sections } = this.world
    this.ray.setFromCamera({ x, y }, camera)
    let nearest = null
    let distance = Infinity
    let mesh
    for (const enemy of [...this.active, ...clowns.active]) {
      if (!enemy.object.visible) continue
      const hit = this.ray.intersectObject(enemy.object).find(item =>
        item.object.isMesh && item.object.visible && item.object.parent.visible)
      if (!hit || hit.distance >= distance) continue
      nearest = enemy
      mesh = hit.object
      distance = hit.distance
    }
    if (!nearest) return null
    // Reject shots through pipework, concrete and the fork dividers.
    this.ray.far = distance
    const blocked = this.ray.intersectObjects([...sections.values()]).length > 0
    this.ray.far = Infinity
    if (blocked) return null
    if (clowns.active.has(nearest)) return { enemy: nearest, mesh }
    nearest.defeated = true
    nearest.model.defeat()
    this.falling.add(nearest.model)
    this.active.delete(nearest)
    return { enemy: nearest, mesh }
  }
}
