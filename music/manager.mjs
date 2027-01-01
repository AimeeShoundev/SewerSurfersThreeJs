import { tick, duration } from './library.mjs'
import { assignLayers } from './tunnels.mjs'

const levels = { bass: .82, beat: .76, lead: .56, harmony: .47, arpeggio: .44, groove: .42, metal: .4, texture: .36 }
const lift = [1, 1.05, 1.1, 1.16, 1.22, 1.3]
const fills = [[0], [0, 3], [0, 3, 7], [0, 2, 5, 7], [0, 2, 3, 7, 10], [0, 2, 3, 7, 10, 12]]

function fade(param, target, start, length) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(start)
  else {
    param.cancelScheduledValues(start)
    param.setValueAtTime(param.value, start)
  }
  param.linearRampToValueAtTime(target, start + length)
}

export class MusicManager {
  constructor(context, bank, destination) {
    this.context = context
    this.bank = bank
    this.mix = context.createGain()
    this.mix.connect(destination)
    this.voices = new Set()
    this.collected = new Map()
    this.previews = []
  }

  start(ride) {
    this.ride = ride
    this.events = new AbortController()
    const options = { signal: this.events.signal }
    ride.addEventListener('approach', () => this.preview(), options)
    ride.addEventListener('commit', () => this.commit(), options)
    ride.addEventListener('enter', () => this.enter(), options)
  }

  // Use the audio clock for both the launch time and the offset into each
  // loop. A late frame can delay an entrance but cannot shift its phase.
  nextTick() {
    const elapsed = this.context.currentTime + .008 - this.epoch
    return Math.max(0, Math.ceil(elapsed / tick))
  }

  play(name, pan, volume) {
    const index = this.nextTick()
    const start = this.epoch + index * tick
    const source = this.context.createBufferSource()
    source.buffer = this.bank.get(name)
    source.loop = true
    const gain = this.context.createGain()
    const stereo = this.context.createStereoPanner()
    stereo.pan.value = pan
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(volume, start + .012)
    source.connect(gain).connect(stereo).connect(this.mix)
    const voice = { source, gain, stereo }
    this.voices.add(voice)
    source.onended = () => {
      source.disconnect()
      gain.disconnect()
      stereo.disconnect()
      this.voices.delete(voice)
      if (!this.voices.size) this.mix.disconnect()
    }
    source.start(start, index * tick % duration)
    return voice
  }

  preview() {
    const fork = this.ride.next[0].route
    this.previews = assignLayers(fork, this.collected).map((layer, index) => {
      // The opening stretch and first fork have only environmental sound.
      if (!this.collected.size) return layer
      const pan = .88 * (2 * index / (fork.exits.length - 1) - 1)
      const voice = this.play(layer.name, pan, .065)
      return Object.assign(voice, layer)
    })
  }

  commit() {
    const now = this.context.currentTime
    for (const [index, voice] of this.previews.entries()) {
      if (index === this.ride.committed) {
        this.selected = voice
        if (voice.gain) fade(voice.gain.gain, 0, now, .045)
      } else if (voice.source) {
        fade(voice.gain.gain, 0, now, .055)
        voice.source.stop(now + .065)
        voice.rejected = true
      }
    }
    this.previews = []
  }

  enter() {
    const voice = this.selected
    if (!voice || voice.route !== this.ride.path.route) return
    const stage = Math.min(this.collected.size, lift.length - 1)
    this.selected = null
    if (!stage) {
      this.epoch = this.context.currentTime + .012
      const first = this.play(voice.name, 0, levels[voice.role])
      this.collected.set(voice.role, { ...first, name: voice.name })
      this.fill(stage, this.epoch)
      return
    }
    const start = this.epoch + this.nextTick() * tick
    // The mix stays bounded on long runs. Swap an existing instrument for
    // its new variation, or fade the oldest non-rhythm stem out.
    const replacing = this.collected.has(voice.role)
    if (replacing || this.collected.size >= lift.length) {
      const role = replacing ? voice.role : [...this.collected.keys()].find(key => key !== 'bass' && key !== 'beat')
      const old = this.collected.get(role)
      fade(old.gain.gain, 0, start, .45)
      old.source.stop(start + .5)
      this.collected.delete(role)
    }
    this.collected.set(voice.role, voice)
    fade(voice.stereo.pan, 0, start, .08)
    fade(voice.gain.gain, levels[voice.role], start, .035)
    // Lift the whole arrangement as each tunnel adds a new instrument.
    fade(this.mix.gain, lift[stage], start, .14)
    this.fill(stage, start)
  }

  fill(stage, start) {
    // The rising figure grows from a single strike into a full octave.
    const pitches = fills[stage]
    for (const [index, semitones] of pitches.entries()) {
      const hit = this.context.createBufferSource()
      hit.buffer = this.bank.get('strike')
      hit.playbackRate.value = 2 ** (semitones / 12)
      const gain = this.context.createGain()
      gain.gain.value = index === pitches.length - 1 ? .15 : .095
      hit.connect(gain).connect(this.mix)
      hit.start(start + index * tick)
    }
  }

  finish() {
    // Let the last choice play through the next two bars on the exit screen.
    const end = this.epoch + (this.nextTick() + 32) * tick
    this.stop(end - .55, .55)
  }

  stop(start = this.context.currentTime, length = .05) {
    this.events?.abort()
    fade(this.mix.gain, 0, start, length)
    for (const voice of this.voices) {
      if (!voice.rejected) voice.source.stop(start + length)
    }
  }
}
