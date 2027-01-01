export const points = { cockroach: 10, spider: 20, rat: 30, snake: 40 }
const bestKey = 'sewer-surfer.personal-best'

export class RunScore {
  constructor() {
    this.kills = { cockroach: 0, spider: 0, rat: 0, snake: 0 }
    this.defeated = new WeakSet()
    this.hits = this.shots = this.combo = this.highest = 0
    this.distance = this.hitPoints = 0
    this.lastHit = -Infinity
  }

  get total() { return this.hitPoints + Math.floor(this.distance / 10) }
  get accuracy() { return this.shots ? Math.round(100 * this.hits / this.shots) : 0 }

  // Use the ride's active clock and accumulated passage lengths.
  update(distance, time) {
    if (this.result) return
    this.distance = distance
    if (time - this.lastHit > 5) this.combo = 0
  }

  shot(enemy, time) {
    if (this.result || (enemy && this.defeated.has(enemy))) return 0
    this.shots++
    if (!enemy || !Object.hasOwn(points, enemy.type)) {
      this.combo = 0
      return 0
    }
    this.defeated.add(enemy)
    this.hits++
    this.kills[enemy.type]++
    if (time - this.lastHit > 5) this.combo = 0
    this.lastHit = time
    this.combo = Math.min(5, this.combo + 1)
    this.highest = Math.max(this.highest, this.combo)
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
