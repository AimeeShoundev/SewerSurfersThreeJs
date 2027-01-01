import { tick, duration } from './library.mjs'
import { assignLayers } from './tunnels.mjs'

const levels = { bass: .55, beat: .48, lead: .32, harmony: .27, arpeggio: .23, groove: .22, metal: .21, texture: .16 }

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
    this.collected = new Set()
    this.previews = []
  }

  start(ride) {
    this.ride = ride
    this.epoch = this.context.currentTime + .025
    this.mix.gain.setValueAtTime(1, this.epoch)
    this.play('air', 0, .19)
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
    gain.gain.linearRampToValueAtTime(volume, start + .06)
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
      const pan = .88 * (2 * index / (fork.exits.length - 1) - 1)
      const voice = this.play(layer.name, pan, this.collected.size ? .075 : .11)
      return Object.assign(voice, layer)
    })
  }

  commit() {
    const now = this.context.currentTime
    for (const [index, voice] of this.previews.entries()) {
      if (index === this.ride.committed) {
        this.selected = voice
        fade(voice.gain.gain, .045, now, .045)
      } else {
        fade(voice.gain.gain, 0, now, .055)
        voice.source.stop(now + .065)
        voice.rejected = true
      }
    }
    this.previews = []
  }

  enter() {
    const voice = this.selected
    if (!voice || voice.route !== this.ride.path.route || this.collected.has(voice.role)) return
    this.collected.add(voice.role)
    const start = this.epoch + this.nextTick() * tick
    fade(voice.stereo.pan, 0, start, .08)
    fade(voice.gain.gain, levels[voice.role], start, .09)
    // Compensate for the additional voices without burying the rhythm.
    fade(this.mix.gain, 1 / Math.sqrt(1 + .18 * this.collected.size), start, .14)
    this.selected = null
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
