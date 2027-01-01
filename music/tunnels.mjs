import { generator } from '../ride.mjs'
import { parts } from './library.mjs'

// The route's seed determines the candidates. Reserve space for a rhythm
// section and a melodic part, even on a run that skips the first bassline.
export function assignLayers(fork, collected) {
  const random = generator(fork.seed ^ 0x745ec1)
  const active = new Set(collected.map(layer => layer.role))
  const available = Object.keys(parts).filter(role => !active.has(role))
  const pick = list => list.splice(Math.floor(random() * list.length), 1)[0]
  const roles = []
  if (!collected.length) {
    roles.push('bass', pick(['harmony', 'lead', 'groove']))
  } else {
    const pitched = available.filter(role => ['lead', 'arpeggio', 'harmony'].includes(role))
    if (available.includes('bass')) roles.push('bass')
    if (pitched.length) roles.push(pick(pitched))
  }
  while (roles.length < fork.exits.length) {
    const unused = available.filter(role => !roles.includes(role))
    const alternate = [...active].filter(role => !roles.includes(role) && collected.filter(layer => layer.role === role).length === 1)
    roles.push(pick(unused.length ? unused : alternate))
  }
  return fork.exits.map(route => {
    const role = pick(roles)
    const variations = parts[role]
    const options = variations.filter(name => !collected.some(layer => layer.name === name))
    const name = options[Math.floor(generator(route.seed ^ 0xdac83e)() * options.length)]
    return { route, role, name }
  })
}
