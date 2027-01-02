export const points = {
  cockroach: 10, spider: 20, mouse: 30,
  peekaboo: 100, giggles: 150, balloon: 200, twin: 250,
  stretch: 300, scribbles: 350, smiley: 400, ringmaster: 1000,
  forkhand: 200, bucket: 250, cart: 350, doubleface: 300,
  ragtag: 200, jester: 350, pinstripe: 250, 'button-eyes': 300
}
const bestKey = 'sewer-surfer.personal-best'

export class RunScore {
  constructor() {
    this.kills = Object.fromEntries(Object.keys(points).map(type => [type, 0]))
    this.bonus = this.nearMisses = 0
    this.gems = this.lost = this.scoredDistance = 0
    this.multiplier = 1
    this.lastDefeat = -Infinity
    this.defeated = new WeakSet()
    this.hits = this.shots = this.combo = this.highest = 0
    this.distance = this.hitPoints = 0
    this.lastHit = -Infinity
  }

  get total() { return this.hitPoints + this.bonus + Math.floor(this.scoredDistance / 10) - this.lost }
  get accuracy() { return this.shots ? Math.round(100 * this.hits / this.shots) : 0 }

  // Use the ride's active clock and accumulated passage lengths.
  update(distance, time, multiplier = 1, scoredDistance = this.scoredDistance + (distance - this.distance) * multiplier) {
    if (this.result) return
    this.scoredDistance = scoredDistance
    this.multiplier = multiplier
    this.distance = distance
    if (time - this.lastHit > 5) this.combo = 0
  }

  reward(value) {
    const award = Math.round(value * this.multiplier)
    this.bonus += award
    return award
  }

  crash(ride, direction = 0, cost = 100) {
    this.combo = 0
    if (ride.shields) {
      ride.shields--
      return null
    }
    const loss = Math.min(this.total, cost)
    this.lost += loss
    ride.shakeUntil = ride.time + .26
    ride.shove = direction * 12
    return loss
  }

  shot(enemy, time, defeated = true) {
    if (this.result || (enemy && this.defeated.has(enemy))) return 0
    this.shots++
    if (!enemy || !Object.hasOwn(points, enemy.type)) {
      this.combo = 0
      return 0
    }
    this.hits++
    if (time - this.lastHit > 5) this.combo = 0
    this.lastHit = time
    this.combo = Math.min(5, this.combo + 1)
    this.highest = Math.max(this.highest, this.combo)
    if (!defeated) return 0
    this.defeated.add(enemy)
    this.kills[enemy.type]++
    if (time - this.lastDefeat < 1.2) this.reward(50)
    this.lastDefeat = time
    const award = Math.round(points[enemy.type] * this.combo * this.multiplier)
    this.hitPoints += award
    return award
  }

  finish() {
    if (this.result) return this.result
    let best = 0
    try {
      const saved = Number(localStorage.getItem(bestKey))
      if (Number.isSafeInteger(saved) && saved > 0) best = saved
    } catch {
      // Storage can be disabled in private browsing.
    }
    const record = this.total > best
    if (record) {
      best = this.total
      try {
        localStorage.setItem(bestKey, String(best))
      } catch {
        // The current run still has a valid result.
      }
    }
    this.result = { best, record }
    return this.result
  }
}
