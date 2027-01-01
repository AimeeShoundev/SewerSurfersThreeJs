import { Vector3, Euler, MathUtils } from './vendor/three.module.min.js'

export const radius = 4.6
export const waterLevel = -2.6
export const speedMultiplier = 10
const { clamp, lerp, smoothstep } = MathUtils

export function generator(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function network(seed) {
  const random = generator(seed)
  const route = (length, exits = []) => ({ length, exits, seed: Math.floor(random() * 4294967296) })
  let next = route(45)
  for (let i = 5; i >= 0; i--) {
    const three = i === 1 || (i !== 0 && random() < .22)
    const lengths = [48 + Math.floor(random() * 44), 165 + Math.floor(random() * 145)]
    if (three) lengths.push(35 + Math.floor(random() * 100))
    const exits = []
    while (lengths.length) {
      const index = Math.floor(random() * lengths.length)
      exits.push(route(lengths.splice(index, 1)[0], [next]))
    }
    next = route(46, exits)
  }
  return route(96, [next])
}

export function rotation(frame) {
  return new Euler(-frame.pitch, -frame.yaw, 0, 'YXZ')
}

export function point(frame, x, y, forward = 0) {
  return new Vector3(x, y, -forward).applyEuler(rotation(frame)).add(frame.center)
}

class Passage {
  constructor(route, origin, start = 0, turn = 0, branch = false) {
    this.route = route
    this.start = start
    this.fork = route.exits.length > 1
    this.frames = [origin]
    const random = generator(route.seed)
    const openingAngle = Math.sign(turn) * MathUtils.degToRad(40 + 20 * generator(route.seed ^ 0x362db1)())
    let curve, slope, kink
    for (let i = 1; i <= route.length; i++) {
      const phase = (i - 1) % 32
      if (!phase) {
        curve = (random() - .5) * .061
        if (random() < .14) curve = 0
        slope = .015 + random() ** 3 * .49
        kink = random() < .24 ? Math.sign(curve) * .042 : 0
      }
      const previous = this.frames[i - 1]
      const straight = route.exits.length !== 1 || (!start && i < 22)
      const opening = branch && i <= 22
      const bend = curve + (phase < 8 ? kink : 0)
      const yaw = opening
        ? origin.yaw + openingAngle * smoothstep(i, 0, 22)
        : clamp(previous.yaw + (straight ? 0 : bend), origin.yaw - 1.22, origin.yaw + 1.22)
      const frame = {
        yaw,
        pitch: lerp(previous.pitch, straight ? .015 : opening ? .04 : slope, .16),
        width: this.fork ? lerp(1, route.exits.length, smoothstep(i, 4, 32)) : 1,
        center: previous.center
      }
      frame.center = point(frame, 0, 0, 1)
      this.frames.push(frame)
    }
  }

  sample(distance) {
    const d = clamp(distance, 0, this.route.length)
    const index = Math.min(Math.floor(d), this.route.length - 1)
    const t = d - index
    const a = this.frames[index], b = this.frames[index + 1]
    return {
      center: a.center.clone().lerp(b.center, t),
      yaw: lerp(a.yaw, b.yaw, t),
      pitch: lerp(a.pitch, b.pitch, t),
      width: lerp(a.width, b.width, t)
    }
  }

  successors() {
    const end = this.frames.at(-1)
    return this.route.exits.map((route, index, exits) => {
      const turn = index - (exits.length - 1) / 2
      const origin = { ...end, center: point(end, turn * 2 * radius, 0), width: 1 }
      return new Passage(route, origin, this.start + this.route.length, turn, this.fork)
    })
  }
}

export class Ride extends EventTarget {
  constructor(seed) {
    super()
    this.seed = seed
    this.path = new Passage(network(seed), { center: new Vector3(), yaw: 0, pitch: 0, width: 1 })
    this.next = this.path.successors()
    this.position = this.offset = this.velocity = this.time = this.junctions = 0
    this.flowSpeed = 15
    this.choice = -1
    this.committed = -1
    this.finished = false
    this.approaching = false
  }

  get distance() { return this.path.start + this.position }
  get speed() { return this.flowSpeed * speedMultiplier }

  get lane() {
    if (!this.path.fork) return 0
    if (this.committed >= 0) return this.committed
    if (this.choice >= 0) return this.choice
    return clamp(Math.floor(this.offset / (2 * radius) + this.next.length / 2), 0, this.next.length - 1)
  }

  choose(direction) {
    if (this.committed >= 0) return
    // Allow a tap on the approach, before the fork fills the view.
    if (!this.path.fork && this.path.route.length - this.position > 80) return
    const count = this.path.fork ? this.next.length : this.next[0]?.route.exits.length
    if (!count) return
    if (direction < 0) this.choice = 0
    else if (direction > 0) this.choice = count - 1
    else if (count === 3) this.choice = 1
    else this.choice = this.offset < 0 ? 0 : 1
  }

  advance(dt, steer, center = false, brake = false) {
    // Limit distance per step so even a slow frame crosses every junction.
    const steps = Math.ceil(dt * speedMultiplier / .025)
    for (let i = 0; i < steps && !this.finished; i++) {
      this.step(dt / steps, steer, center, brake)
    }
  }

  step(dt, steer, center, brake) {
    const frame = this.path.sample(this.position)
    const fork = this.path.fork
    const limit = radius * frame.width - 1.55
    if (steer || center) this.choose(center ? 0 : steer)
    const target = fork ? radius * (2 * this.lane + 1 - this.next.length) : 0
    const lateral = fork ? clamp((target - this.offset) * 4, -15, 15)
      : center ? -this.offset * 5 : steer * 8
    const lateralTime = dt * (fork ? speedMultiplier : 2)
    this.velocity = lerp(this.velocity, lateral, 1 - Math.exp(-lateralTime * 6))
    this.offset = clamp(this.offset + this.velocity * lateralTime, -limit, limit)
    const current = 15 + 1.8 * Math.sin(this.distance * .09) + 36 * Math.sin(frame.pitch)
    const desired = (fork ? 13.5 : current) * (brake ? .8 : 1)
    const response = brake ? 3 : desired > this.flowSpeed ? 1.5 : .95
    this.flowSpeed = lerp(this.flowSpeed, desired, 1 - Math.exp(-dt * speedMultiplier * response))
    const remaining = this.path.route.length - this.position
    const step = this.next.length ? this.speed * dt : Math.min(remaining, this.speed * dt)
    this.time += step / this.speed
    this.position += step

    if (!fork && !this.approaching && this.next[0]?.fork && this.path.route.length - this.position <= 80) {
      this.approaching = true
      this.dispatchEvent(new Event('approach'))
    }
    if (fork && this.position >= 34 && this.committed < 0) {
      this.committed = this.lane
      this.entry = this.offset
      this.dispatchEvent(new Event('commit'))
    }
    if (this.committed >= 0) {
      this.offset = lerp(this.entry, target, smoothstep(this.position, 34, 46))
      this.velocity = 0
    }
    if (this.position < this.path.route.length) return
    if (!this.next.length) {
      this.finished = true
      return
    }
    this.previous = this.path
    this.position -= this.path.route.length
    this.path = this.next[this.lane]
    this.next = this.path.successors()
    if (fork) this.offset = 0
    this.committed = -1
    if (fork) {
      this.choice = -1
      this.approaching = false
      this.dispatchEvent(new Event('enter'))
    }
    if (this.path.fork) this.junctions++
  }
}
