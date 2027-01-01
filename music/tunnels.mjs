import { generator } from '../ride.mjs'
import { parts } from './library.mjs'

// The route's seed determines the candidates. Reserve space for a rhythm
// section and a melodic part, even on a run that skips the first bassline.
export function assignLayers(fork, collected) {
  const random = generator(fork.seed ^ 0x745ec1)
  const available = Object.keys(parts).filter(role => !collected.has(role))
  const pick = list => list.splice(Math.floor(random() * list.length), 1)[0]
  const roles = []
  if (!collected.size) {
    roles.push('bass', 'beat')
  } else {
    const rhythm = available.filter(role => ['bass', 'beat'].includes(role))
    const pitched = available.filter(role => ['lead', 'arpeggio', 'harmony'].includes(role))
    if (rhythm.length) roles.push(pick(rhythm))
    if (pitched.length) roles.push(pick(pitched))
  }
  while (roles.length < fork.exits.length) {
    roles.push(pick(available.filter(role => !roles.includes(role))))
  }
  return fork.exits.map(route => {
    const role = pick(roles)
    const variations = parts[role]
    const name = variations[Math.floor(generator(route.seed ^ 0xdac83e)() * variations.length)]
    return { route, role, name }
  })
}
