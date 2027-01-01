export const points = {
  cockroach: 10, spider: 20, mouse: 30,
  peekaboo: 100, giggles: 150, balloon: 200, twin: 250,
  stretch: 300, scribbles: 350, smiley: 400, ringmaster: 1000
}
const bestKey = 'sewer-surfer.personal-best'

export class RunScore {
  constructor() {
    this.kills = Object.fromEntries(Object.keys(points).map(type => [type, 0]))
    this.health = 3
    this.streak = this.coins = this.bonus = this.nearMisses = 0
    this.recoverAt = 0
    this.lastDefeat = -Infinity
    this.defeated = new WeakSet()
    this.hits = this.shots = this.combo = this.highest = 0
    this.distance = this.hitPoints = 0
    this.lastHit = -Infinity
  }

  get total() { return this.hitPoints + this.bonus + Math.floor(this.distance / 10) }
  get accuracy() { return this.shots ? Math.round(100 * this.hits / this.shots) : 0 }

  // Use the ride's active clock and accumulated passage lengths.
  update(distance, time) {
    if (this.result) return
    this.distance = distance
    if (time - this.lastHit > 5) this.combo = 0
    if (!this.health && time >= this.recoverAt) this.health = 3
  }

  crash(ride, direction = 0) {
    if (ride.time < this.recoverAt) return false
    this.streak = this.combo = 0
    if (ride.shields) {
      ride.shields--
      this.recoverAt = ride.time + .6
      return false
    }
    this.health--
    this.recoverAt = ride.time + (this.health ? .75 : 2.5)
    ride.shakeUntil = ride.time + .26
    ride.shove = direction * 12
    return true
  }

  collect(type) {
    this.streak++
    if (type === 'coin') this.coins++
    const award = (type === 'gold' ? 250 : type === 'coin' ? 10 : 40) * Math.min(this.streak, 5)
    this.bonus += award
    return award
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
    if (time - this.lastDefeat < 1.2) this.bonus += 50
    this.lastDefeat = time
    const award = points[enemy.type] * this.combo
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
