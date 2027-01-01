import * as THREE from './vendor/three.module.min.js'
import { generator, point, waterLevel } from './ride.mjs'
import { points } from './score.mjs'

// Draw each pest once, then reuse its texture and silhouette for all sections.
function pest(type) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const ctx = canvas.getContext('2d')
  const ink = '#14131b'
  const gold = '#ffdc71'
  const colors = { cockroach: '#eb6c38', spider: '#e54556', rat: '#c9b8ab', snake: '#9dd645' }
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
  if (type === 'spider' || type === 'cockroach') {
    const spider = type === 'spider'
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.translate(96, 0)
      ctx.scale(side, 1)
      const legs = spider
        ? 'M20 80 L48 35 78 25 M28 90 L62 64 86 70 M26 100 L65 112 86 130 M22 110 L45 146 74 163'
        : 'M20 75 L52 59 77 73 M22 100 L60 100 76 116 M21 122 L45 151 67 162'
      stroke(legs, 12)
      stroke(legs, 5, color)
      if (!spider) stroke('M10 56 Q49 3 73 19', 5, color)
      ctx.restore()
    }
    oval(96, 106, spider ? 38 : 32, spider ? 40 : 55, color)
    if (spider) {
      stroke('M83 119 L109 142 M109 119 L83 142', 8, ink)
      oval(96, 85, 30, 25, ink)
      eyes(96, 85, 12)
    } else {
      stroke('M96 80 V157 M73 86 Q95 102 119 86 M70 115 Q96 128 122 115', 5)
      oval(96, 61, 25, 20, ink)
      eyes(96, 62, 10)
    }
  } else if (type === 'rat') {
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

const types = Object.keys(points)

export class Targets {
  constructor(world) {
    this.world = world
    this.art = Object.fromEntries(types.map(type => [type, pest(type)]))
    this.ray = new THREE.Raycaster()
    this.active = new Set()
    this.paths = new WeakMap()
  }

  // Passage-local seeds keep spawns stable when the world streams sections.
  forPath(path) {
    if (this.paths.has(path)) return this.paths.get(path)
    const random = generator(path.route.seed ^ 0x65339)
    const enemies = []
    if (!path.fork) {
      for (let d = 18; d < path.route.length - 5; d += 19 + random() * 11) {
        const type = types[Math.floor(random() * types.length)]
        const sprite = new THREE.Sprite(this.art[type].material)
        const height = type === 'spider' ? .7 : waterLevel + 1.05
        sprite.position.copy(point(path.sample(d), (random() - .5) * 4.6, height))
        sprite.scale.setScalar(2.75)
        enemies.push({ type, sprite, distance: path.start + d, defeated: false })
      }
    }
    this.paths.set(path, enemies)
    return enemies
  }

  update(ride) {
    const visible = new Set()
    if (!ride.finished) {
      for (const path of [ride.path, ...ride.next]) {
        for (const enemy of this.forPath(path)) {
          const ahead = enemy.distance - ride.distance
          if (enemy.defeated || ahead < 1 || ahead > 48) continue
          visible.add(enemy)
          if (!this.active.has(enemy)) this.world.scene.add(enemy.sprite)
        }
      }
    }
    for (const enemy of this.active) {
      if (!visible.has(enemy)) enemy.sprite.removeFromParent()
    }
    this.active = visible
  }

  shoot(x, y) {
    const { camera, sections } = this.world
    this.ray.setFromCamera({ x, y }, camera)
    let nearest = null
    let distance = Infinity
    for (const enemy of this.active) {
      const hit = this.ray.intersectObject(enemy.sprite)[0]
      if (!hit || hit.distance >= distance) continue
      const u = Math.floor(hit.uv.x * 192)
      const v = Math.floor((1 - hit.uv.y) * 192)
      if (this.art[enemy.type].pixels[(v * 192 + u) * 4 + 3] < 77) continue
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
    nearest.sprite.removeFromParent()
    this.active.delete(nearest)
    return nearest
  }
}
