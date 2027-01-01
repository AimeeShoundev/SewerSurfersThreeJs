// Each five-minute section has its own lighting and encounter mix.
export const sectors = [
  { name: 'Copper Inlet', light: [1, .55, .24], obstacles: ['gator', 'pipe', 'raft'] },
  { name: 'Floodgate', light: [.12, .66, 1], obstacles: ['fan', 'pipe', 'grate'] },
  { name: 'The Midway', light: [1, .13, .28], obstacles: ['gator', 'raft', 'fan'] },
  { name: 'Blackwater', light: [.2, .04, 1], obstacles: ['grate', 'pipe', 'gator'] },
  { name: 'Acid Falls', light: [.15, 1, .38], obstacles: ['raft', 'fan', 'pipe', 'gator'] },
  { name: 'Daylight Run', light: [1, .83, .48], obstacles: ['gator', 'fan', 'grate', 'raft'] }
]
export const sectionSeconds = 300

export const themes = {
  regular: { hints: ['NO CLOWNS!', 'TURN BACK!'], part: 'bass' },
  clown: { hints: ['COME PLAY!', 'FUN THIS WAY!'], part: 'organ' },
  spider: { hints: ['EIGHT LEGS!', 'SPIDERS!'], part: 'groove' },
  rat: { hints: ['RAT RACE!', 'MIND THE RATS!'], part: 'strings' },
  treasure: { hints: ['PRIZES!', 'FREE BALLOONS!'], part: 'arpeggio' },
  mystery: { hints: ['TURN BACK!', 'DO NOT LOOK!'], part: 'texture' },
  secret: { hints: ['HUSH...', 'SECRET!'], part: 'hum' },
  boss: { hints: ['BIG TOP!', 'DO NOT ENTER!'], part: 'boss' }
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
