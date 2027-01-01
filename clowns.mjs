import * as THREE from './vendor/three.module.min.js'
import { generator, point, radius, rotation, waterLevel } from './ride.mjs'
import { Puppet, types } from './puppets.mjs'

const { clamp, smoothstep } = THREE.MathUtils

// A single, reusable batch of torn paper and crayon chips.
class Scraps {
  constructor(scene) {
    const count = 112
    this.fragments = Array.from({ length: count }, () => ({ age: 1, p: new THREE.Vector3(), v: new THREE.Vector3() }))
    this.cursor = 0
    this.matrix = new THREE.Object3D()
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(.12, .18),
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), count)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    scene.add(this.mesh)
  }

  scatter(position, water) {
    for (let i = 0; i < 24; i++) {
      const index = this.cursor++ % this.fragments.length
      const part = this.fragments[index]
      part.age = 0
      part.p.copy(position)
      part.v.set(Math.random() * 8 - 4, Math.random() * 6, Math.random() * 6 - 3)
      part.water = water
      this.mesh.setColorAt(index, new THREE.Color([0xffda91, 0xff542d, 0x6dd1f3, 0xffefc8][i % 4]))
    }
    this.mesh.instanceColor.needsUpdate = true
  }

  update(dt, clear) {
    let count = 0
    for (const [i, part] of this.fragments.entries()) {
      if (clear) part.age = 1
      const wasActive = part.age < 1
      if (!wasActive) continue
      part.age += dt
      part.v.y -= 14 * dt
      part.p.addScaledVector(part.v, dt)
      part.p.y = Math.max(part.water, part.p.y)
      this.matrix.position.copy(part.p)
      this.matrix.rotation.set(part.age * 9, i + part.age * 8, part.age * 12)
      this.matrix.scale.setScalar(Math.max(0, 1 - part.age))
      this.matrix.updateMatrix()
      this.mesh.setMatrixAt(i, this.matrix.matrix)
      count = Math.max(count, i + 1)
    }
    this.mesh.count = count
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

export class Clowns {
  constructor(world, art, feedback) {
    this.world = world
    this.art = art
    this.feedback = feedback
    this.pool = new Map()
    this.paths = new WeakMap()
    this.active = new Set()
    this.falling = new Set()
    this.scraps = new Scraps(world.scene)
  }

  forPath(path) {
    if (this.paths.has(path)) return this.paths.get(path)
    const list = []
    const random = generator(path.route.seed ^ 0x20362)
    const theme = path.route.theme
    const add = (type, d, side, size, extra = {}) => {
      const hanging = ['stretch', 'twin', 'ringmaster'].includes(type)
      list.push({ type, d, side, size, hanging, phase: random() * 6.28, position: new THREE.Vector3(),
        hp: type === 'ringmaster' ? 3 : 1, ...extra })
    }
    if (!path.fork) {
      if (!path.start) {
        add('peekaboo', 35, -1, 3.1)
        add('giggles', 72, 1, 3.4)
      } else {
        const chance = theme === 'clown' ? .95 : theme === 'mystery' ? .8 : .42 + path.stage / 1050
        const first = theme === 'boss' ? 'ringmaster' : theme === 'treasure' ? 'balloon'
          : theme === 'secret' ? 'smiley' : types[Math.floor(random() * 7)]
        for (let d = 34; d < path.route.length - 12; d += 43 + random() * 52) {
          if (d === 34 && ['boss', 'treasure', 'secret'].includes(theme) || random() < chance) {
            const type = d === 34 ? first : types[Math.floor(random() * 7)]
            const side = random() < .5 ? 1 : -1
            const size = type === 'ringmaster' ? 5.4 : 2.65 + random() * 1.5
            const extra = { soggy: random() < .15, hanging: type === 'stretch' || type === 'twin' || random() < .28 }
            if (type === 'twin') {
              const decoy = random() < .5
              add(type, d, side, size, { decoy })
              add(type, d, -side, size, { decoy: !decoy, phase: list.at(-1).phase })
            } else {
              add(type, d, side, size, extra)
              if (type === 'ringmaster') {
                add('giggles', d + 6, -side, 2.1)
                add('peekaboo', d + 10, side, 2.4)
              } else if (random() < .08) {
                add('twin', d + 4, -side, 2.4, { hanging: true })
              }
            }
          }
        }
      }
    }
    this.paths.set(path, list)
    return list
  }

  spawn(enemy) {
    const model = this.pool.get(enemy.type)?.pop() ?? new Puppet(this.art, enemy.type)
    model.reset(enemy.size, enemy.hanging)
    enemy.model = model
    enemy.object = model.root
    this.world.scene.add(model.root)
  }

  release(model) {
    model.root.removeFromParent()
    if (!this.pool.has(model.type)) this.pool.set(model.type, [])
    this.pool.get(model.type).push(model)
  }

  pose(enemy, path, ride, ahead) {
    const { type, side, phase, model } = enemy
    const frame = path.sample(enemy.d)
    const t = ride.time + phase
    const close = 1 - smoothstep(ahead, 2, 21)
    const swing = Math.sin(t * 4.3)
    let x = side * 2.3
    let y = -.35
    let roll = 0
    let turn = 0
    let strength = 0
    if (type === 'peekaboo') {
      const pop = smoothstep(ahead, 6, 12) * (1 - smoothstep(ahead, 22, 29))
      x = side * (5.2 - pop * 3.5)
      y += .5 * swing
      turn = side * .6
      model.root.visible = pop > .06
    } else if (type === 'giggles' || type === 'scribbles') {
      const fast = type === 'scribbles'
      const angle = 1.8 * Math.sin(t * (fast ? 5 : 2.4) + Math.sin(t * 5.7)) * side
      x = 3.4 * Math.sin(angle)
      y = 3.4 * Math.cos(angle)
      roll = Math.PI - angle
      if (fast) y -= 1.3 * Math.abs(swing)
    } else if (type === 'balloon') {
      y = -.15 + .48 * swing
      x += .68 * Math.sin(t * 1.3)
    } else if (type === 'smiley') {
      x = side * (4.25 - close * 3.35)
      turn = -side * (1 - close) * 1.35
      y = 1.1 - close
    } else if (type === 'ringmaster') {
      x = 0
      y = enemy.final ? 2.65 : 1.3
      strength = enemy.final ? .95 + .18 * swing : .55 + .3 * swing + .15 * (3 - enemy.hp)
    } else if (type === 'stretch') {
      strength = close * .7 + .3 + .12 * swing
      y = .25
    }
    if (enemy.hanging && type !== 'ringmaster') {
      x += close * swing * 1.7
      y += .38 * Math.sin(t * 3) - close * .8
      roll += swing * .28
    }
    if (enemy.soggy && type !== 'ringmaster') y = waterLevel + .7
    enemy.x = x
    enemy.y = y
    const lunge = type === 'smiley' || enemy.hanging ? 3 * close : 0
    enemy.position.copy(point(frame, x, y, -lunge))
    model.root.position.copy(enemy.position)
    model.root.rotation.copy(rotation(frame))
    model.root.rotateZ(roll)
    model.root.rotateY(turn)
    const look = Math.atan2(ride.offset - x, Math.max(1, ahead))
    model.pose(ride.time, phase, strength, look, y)
    if (type === 'smiley' && close < .01) model.paper.rotation.set(0, 0, 0)
  }

  update(ride, score, dt, audio) {
    this.scraps.update(dt, ride.finished)
    for (const model of this.falling) {
      if (ride.finished || model.fall(dt)) {
        this.release(model)
        this.falling.delete(model)
      }
    }
    const visible = new Set()
    if (!ride.finished) for (const path of [ride.path, ...ride.next]) {
      const list = this.forPath(path)
      if (path.terminal && !list.some(e => e.final)) {
        list.push({ type: 'ringmaster', final: true, d: path.route.length - 4, side: 1,
          phase: 0, size: 6, hp: 3, hanging: true, position: new THREE.Vector3() })
      }
      for (const enemy of list) {
        const ahead = path.start + enemy.d - ride.distance
        if (enemy.defeated || ahead < -3 || ahead > 60 || visible.size >= 10) continue
        if (!enemy.model) {
          this.spawn(enemy)
          audio?.clownSound(enemy.type, enemy.side)
        }
        this.pose(enemy, path, ride, ahead)
        visible.add(enemy)
        if (path === ride.path && !enemy.passed && ahead < 2) {
          enemy.passed = true
          const delta = Math.abs(ride.offset - enemy.x)
          const gap = enemy.final ? 1.55 - delta : delta - (enemy.type === 'stretch' ? 2 : 1.05)
          if (gap < 0 && (enemy.hanging || enemy.soggy || enemy.type === 'smiley')) {
            if (score.crash(ride, -enemy.side)) this.feedback(enemy.position, 0, 'HIT!')
          } else if (gap >= 0 && gap < .65) {
            score.bonus += 75
            this.feedback(enemy.position, 75, 'PERFECT DODGE!')
          }
        }
      }
    }
    for (const enemy of this.active) {
      if (visible.has(enemy)) continue
      this.release(enemy.model)
      enemy.model = enemy.object = null
    }
    this.active = visible
  }

  hit(enemy, mesh, ride, score, audio) {
    if (enemy.decoy) {
      score.shot(null, ride.time)
      this.feedback(enemy.position, 0, 'DECOY!')
      return 0
    }
    if (mesh.userData.balloon) {
      mesh.visible = false
      audio?.clownSound('pop', enemy.side)
      score.bonus += 25
      this.feedback(mesh.getWorldPosition(new THREE.Vector3()), 25, 'BALLOON BUSTER!')
      if (enemy.model.balloons.some(b => b.visible)) return score.shot(enemy, ride.time, false)
    }
    if (--enemy.hp > 0) {
      this.feedback(enemy.position, 0, 'RINGMASTER ' + enemy.hp)
      return score.shot(enemy, ride.time, false)
    }
    const award = score.shot(enemy, ride.time)
    enemy.defeated = true
    this.active.delete(enemy)
    this.scraps.scatter(enemy.position, enemy.position.y - enemy.y + waterLevel)
    audio?.clownSound('rip', enemy.side)
    enemy.model.defeat()
    this.falling.add(enemy.model)
    if (enemy.type === 'ringmaster') score.bonus += 500
    return award
  }
}
