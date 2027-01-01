import * as THREE from './vendor/three.module.min.js'
import { AnimatedPest } from './models.mjs'
import { generator, point, radius, rotation, waterLevel } from './ride.mjs'

// Draw each pest once, then reuse its texture and silhouette for all sections.
function pest(type) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')
  const ink = '#14131b'
  const gold = '#ffdc71'
  const colors = { rat: '#c9b8ab', snake: '#9dd645' }
  const color = colors[type]
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.shadowColor = color
  ctx.shadowBlur = 7
  function stroke(shape, width, paint = ink) {
    ctx.lineWidth = width
    ctx.strokeStyle = paint
    ctx.stroke(new Path2D(shape))
  }
  function oval(x, y, w, h, paint, angle = 0) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, angle, 0, Math.PI * 2)
    ctx.fillStyle = paint
    ctx.fill()
    ctx.lineWidth = 4
    ctx.strokeStyle = ink
    ctx.stroke()
  }
  function eyes(x, y, gap) {
    for (const side of [-1, 1]) {
      oval(x + side * gap, y, 9, 7, gold, side * -.35)
      oval(x + side * gap, y, 2, 4, ink)
    }
  }
  if (type === 'rat') {
    stroke('M128 129 Q178 139 173 95 T151 54', 9, '#e79592')
    oval(103, 116, 49, 33, color)
    oval(53, 66, 18, 19, '#eb9099')
    oval(103, 64, 18, 19, '#eb9099')
    oval(76, 96, 37, 36, color)
    stroke('M51 110 L18 102 M51 115 L16 124 M98 112 L133 106 M98 115 L134 128', 3, '#f3e0d4')
    eyes(76, 91, 17)
    oval(76, 111, 11, 7, '#ed777c')
    stroke('M72 124 V133 M81 124 V133', 7, '#fff8dd')
  } else {
    const coil = 'M160 150 Q55 178 40 142 Q28 118 92 119 Q155 118 131 82 L105 56'
    stroke(coil, 33)
    stroke(coil, 24, color)
    stroke('M129 121 L139 140 M83 118 L87 133 M58 135 L52 154', 6, '#477430')
    oval(90, 57, 38, 28, color, .18)
    eyes(90, 54, 16)
    stroke('M86 81 L80 105 M80 105 L69 112 M80 105 L89 115', 5, '#fd4249')
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({ map: texture, alphaTest: .3, transparent: true, fog: false })
  return { material, pixels: ctx.getImageData(0, 0, 192, 192).data }
}

const crawlers = ['cockroach', 'spider']
const maxArc = 1.98

// Measure the route around the wall from the crown. At a fork the crown
// stretches into a flat strip between the two curved sides.
function crawl(enemy, path, dt) {
  enemy.age += dt
  const phase = enemy.phase + enemy.age * enemy.rate
  const distance = Math.max(2, enemy.origin - enemy.speed * enemy.age)
  const frame = path.sample(distance)
  const depth = (enemy.type === 'spider' ? .68 : 1.03) * enemy.object.scale.y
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
    this.art = { rat: pest('rat'), snake: pest('snake') }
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
    for (let d = path.start ? 8 : 23; d < path.route.length - 5; d += 5 + random() * 2) {
      const index = enemies.length
      const opening = path.start === 0 && index < 2
      const type = opening ? crawlers[index] : crawlers[Math.floor(random() * crawlers.length)]
      const phase = opening ? (index === 0 ? -.86 : 1.4) : index * 2.4 + random() * .6
      enemies.push({
        type, position: new THREE.Vector3(), origin: d, phase, age: 0,
        speed: 2.5 + random() * 2.5, rate: .95 + random() * .75,
        distance: path.start + d, defeated: false
      })
    }
    if (!path.fork) {
      for (let d = 24; d < path.route.length - 5; d += 22 + random() * 10) {
        const type = random() < .5 ? 'rat' : 'snake'
        const position = point(path.sample(d), (random() - .5) * 4.6, waterLevel + 1.05)
        enemies.push({ type, position, distance: path.start + d, defeated: false })
      }
    }
    this.paths.set(path, enemies)
    return enemies
  }

  spawn(enemy) {
    if (this.art[enemy.type]) {
      enemy.object = new THREE.Sprite(this.art[enemy.type].material)
      enemy.object.scale.setScalar(1.5)
    } else {
      enemy.model = new AnimatedPest(this.models, enemy.type, enemy.distance)
      enemy.object = enemy.model.root
    }
    enemy.object.position.copy(enemy.position)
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
          let ahead = enemy.distance - ride.distance
          if (enemy.defeated || ahead < 1 || ahead > 48) continue
          visible.add(enemy)
          if (!this.active.has(enemy)) this.spawn(enemy)
          if (enemy.model) {
            crawl(enemy, path, dt)
            ahead = enemy.distance - ride.distance
            enemy.model.update(ahead, dt)
          }
        }
      }
    }
    for (const enemy of this.active) {
      if (visible.has(enemy)) continue
      enemy.model?.dispose()
      enemy.object.removeFromParent()
      enemy.model = enemy.object = null
    }
    this.active = visible
  }

  shoot(x, y) {
    const { camera, sections } = this.world
    this.ray.setFromCamera({ x, y }, camera)
    let nearest = null
    let distance = Infinity
    for (const enemy of this.active) {
      const hit = this.ray.intersectObject(enemy.object)[0]
      if (!hit || hit.distance >= distance) continue
      if (!enemy.model) {
        const u = Math.floor(hit.uv.x * 192)
        const v = Math.floor((1 - hit.uv.y) * 192)
        if (this.art[enemy.type].pixels[(v * 192 + u) * 4 + 3] < 77) continue
      }
      nearest = enemy
      distance = hit.distance
    }
    if (!nearest) return null
    // Reject shots through pipework, concrete and the fork dividers.
    this.ray.far = distance
    const blocked = this.ray.intersectObjects([...sections.values()]).length > 0
    this.ray.far = Infinity
    if (blocked) return null
    nearest.defeated = true
    if (nearest.model) {
      nearest.model.defeat()
      this.falling.add(nearest.model)
    } else nearest.object.removeFromParent()
    this.active.delete(nearest)
    return nearest
  }
}
