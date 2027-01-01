// Each section has its own lighting.
export const sectors = [
  { name: 'Copper Inlet', light: [1, .55, .24] },
  { name: 'Floodgate', light: [.12, .66, 1] },
  { name: 'The Midway', light: [1, .13, .28] },
  { name: 'Blackwater', light: [.2, .04, 1] },
  { name: 'Acid Falls', light: [.15, 1, .38] },
  { name: 'Daylight Run', light: [1, .83, .48] }
]
export const sectionSeconds = 150

export const themes = {
  regular: { part: 'bass' },
  clown: { part: 'organ' },
  spider: { part: 'groove' },
  rat: { part: 'strings' },
  treasure: { part: 'arpeggio' },
  mystery: { part: 'texture' },
  secret: { part: 'hum' },
  boss: { part: 'boss' }
}

export function branchTheme(random, junction) {
  const chance = random()
  if (junction > 3 && chance < .025) return 'boss'
  if (chance < .08) return 'secret'
  if (chance < .18) return 'treasure'
  if (chance < .39) return 'clown'
  if (chance < .55) return 'spider'
  if (chance < .7) return 'rat'
  return chance < .82 ? 'mystery' : 'regular'
}
