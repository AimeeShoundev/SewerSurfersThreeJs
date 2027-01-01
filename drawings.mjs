import * as THREE from './vendor/three.module.min.js'
import { generator, point, radius } from './ride.mjs'
import { themes } from './sectors.mjs'

// Draw with uneven, repeated strokes so the signs sit on the concrete like wax.
export function crayonArt() {
  const random = generator(1303)
  const texts = [...new Set(Object.values(themes).flatMap(theme => theme.hints))]
  const signs = new Map()
  for (const text of [...texts, 'eyes', 'face']) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 256
    const ctx = canvas.getContext('2d')
    ctx.lineCap = ctx.lineJoin = 'round'
    const colors = ['#ff5b4f', '#f4d735', '#54dbec', '#f3e8c4']
    function stroke(points, color, width) {
      ctx.strokeStyle = color
      for (let n = 0; n < 5; n++) {
        ctx.lineWidth = width * (.4 + random() * .6)
        ctx.beginPath()
        for (const [x, y] of points) ctx.lineTo(x + random() * 6, y + random() * 6)
        ctx.stroke()
      }
    }
    if (text === 'eyes' || text === 'face') {
      for (const x of [150, 350]) {
        stroke([[x-78,100],[x,45],[x+78,100],[x,149],[x-78,100]], '#ffeabb', 6)
        stroke([[x,68],[x+8,120],[x-12,111],[x,68]], '#ed343d', 17)
      }
      if (text === 'face') {
        stroke([[95,146],[164,223],[335,225],[408,140],[252,195],[95,146]], '#ff5359', 10)
        for (let i = 0; i < 9; i++) stroke([[155+i*23,174],[165+i*23,213],[178+i*23,178]], '#f3df9b', 4)
      }
    } else {
      ctx.font = '900 58px Comic Sans MS, cursive'
      ctx.textAlign = 'center'
      const width = Math.min(1, 470 / ctx.measureText(text).width)
      ctx.scale(width, 1)
      let x = 256 / width - ctx.measureText(text).width / 2
      for (const letter of text) {
        ctx.save()
        const advance = ctx.measureText(letter).width
        ctx.translate(x + advance / 2, 130 + random() * 22)
        ctx.rotate(random() * .32 - .16)
        ctx.fillStyle = colors[Math.floor(random() * colors.length)]
        ctx.fillText(letter, 0, 0)
        ctx.restore()
        x += advance
      }
      ctx.resetTransform()
      stroke([[76,173],[432,160],[368,178],[65,189]], '#f96e56', 5)
      stroke([[236,203],[260,235],[288,193]], '#ffdd59', 7)
    }
    ctx.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 2500; i++) ctx.fillRect(random() * 512, random() * 256, random() * 5, 1)
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    signs.set(text, new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
  }
  return signs
}

export function drawSigns(section, path, start, end, signs) {
  const random = generator(path.route.seed ^ 0x7801)
  if (path.fork && end === path.route.length) {
    const frame = path.frames[end]
    path.route.exits.forEach((route, i, exits) => {
      const theme = random() < .18 ? themes.clown : themes[route.theme]
      const material = signs.get(theme.hints[Math.floor(random() * theme.hints.length)])
      const x = radius * (2 * i + 1 - exits.length)
      section.grid(material, 1, 1, (r, c) => point(frame, x + (c - .5) * 4.3, 1.8 + r * 2.15, -2))
    })
  } else if (!path.fork && path.stage > 0 && random() < .12 + .1 * path.sector && start === 24) {
    const side = random() > .5 ? 1 : -1
    const material = signs.get(path.sector < 2 ? 'eyes' : 'face')
    section.grid(material, 10, 12, (r, c) => {
      const frame = path.sample(start + 5 + (side < 0 ? c : 12 - c) * .4)
      const angle = .25 + (r - 5) * .055
      return point(frame, side * 4.53 * Math.cos(angle), 4.53 * Math.sin(angle))
    })
  }
}
