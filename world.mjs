import * as THREE from './vendor/three.module.min.js'
import { generator, radius, waterLevel, point, rotation } from './ride.mjs'

const tau = Math.PI * 2
const size = 24
const uniforms = {
  lamps: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
  flow: { value: 0 },
  rush: { value: 0 },
  clock: { value: 0 }
}

const vertexShader = `
  varying vec3 world, normalWS;
  varying vec2 coords;
  #if defined(WALL) || defined(WATER)
    attribute vec2 detailUV;
    varying vec2 detail;
  #endif
  uniform float clock;
  void main() {
    vec3 p = position;
    #ifdef WATER
      p.y += .045 * sin(uv.y * 3. + clock * 5. + sin(uv.x * 6.));
    #endif
    world = (modelMatrix * vec4(p, 1.)).xyz;
    normalWS = mat3(modelMatrix) * normal;
    coords = uv;
    #if defined(WALL) || defined(WATER)
      detail = detailUV;
    #endif
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }`

const fragmentShader = `
  varying vec3 world, normalWS;
  varying vec2 coords;
  uniform vec4 lamps[4];
  uniform sampler2D map;
  uniform vec3 tint;
  uniform float clock, flow, glow, rush;
  #if defined(WALL) || defined(WATER)
    varying vec2 detail;
  #endif
  #ifdef WALL
    uniform sampler2D graffiti;
  #endif
  void main() {
    vec3 eye = cameraPosition - world;
    float fog = 1. - exp(-dot(eye, eye) * .00105);
    #ifdef WATER
      vec2 p = coords - vec2(0., flow);
      float roll = texture2D(map, p * vec2(.05,.022)).r;
      p.x += .3 * roll + .14 * sin(coords.y * .55 + clock * 1.6);
      float ripples = texture2D(map, p * vec2(.19,.048)).r;
      float grain = texture2D(map, p * vec2(.58,.17)).r;
      float waves = roll * .35 + ripples * .45 + grain * .2;
      float foam = smoothstep(.68,.85,waves + .48 * exp(-detail.x * 1.6) + .075 * rush);
      float streaks = texture2D(map, vec2(p.x * .55, p.y * .025 - clock * .11)).r;
      foam += smoothstep(.69,.89,streaks) * (.25 + .38 * rush);
      float light = .35;
      for (int i=0; i<4; i++) {
        vec3 delta = lamps[i].xyz - world;
        light += lamps[i].w * 12. / (dot(delta,delta) + 5.);
      }
      vec3 color = mix(vec3(.014,.048,.038), vec3(.095,.21,.135), waves);
      color += pow(ripples, 7.) * vec3(.44,.49,.37) * light;
      color = mix(color, vec3(.62,.76,.65), min(1., foam) * .86);
    #else
      vec3 n = normalize(normalWS);
      vec3 light = vec3(.12,.17,.16) + .16 * abs(dot(n, normalize(vec3(.3,.8,.4))));
      for (int i=0; i<4; i++) {
        vec3 delta = lamps[i].xyz - world;
        float amount = (.2 + .8 * abs(dot(n, normalize(delta)))) * lamps[i].w;
        light += vec3(1.,.77,.48) * amount * 26. / (dot(delta,delta) + 3.);
      }
      vec3 color = tint * (light + glow);
      #ifdef TEXTURED
        vec3 concrete = texture2D(map, coords).rgb;
        #ifdef WALL
          vec4 tag = texture2D(graffiti, detail);
          vec3 pigment = tag.rgb * (.6 + concrete * 2.);
          color *= mix(concrete, pigment, tag.a) * vec3(.76,.84,.81);
          vec3 reflected = reflect(-normalize(eye), n);
          float sheen = pow(max(0., reflected.y), 12.);
          color += light * sheen * .065;
        #else
          color *= concrete;
        #endif
      #endif
    #endif
    gl_FragColor = vec4(mix(color, vec3(.006,.023,.024), fog), 1.);
    #include <colorspace_fragment>
  }`

function surface(tint, glow = 0, map = null, water = false) {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide, vertexShader, fragmentShader,
    defines: water ? { WATER: 1 } : map ? { TEXTURED: 1 } : {},
    uniforms: { ...uniforms, tint: { value: new THREE.Color(tint) }, glow: { value: glow }, map: { value: map } }
  })
}

// Eight wall treatments share one texture. Each panel spans 24 m along the
// tunnel and roughly 10 m around its circumference.
function graffitiAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const ctx = canvas.getContext('2d')
  const random = generator(4281)
  const pick = list => list[Math.floor(random() * list.length)]
  const colors = ['#ff8240', '#efcc51', '#77dbcc', '#eb4679', '#b9ec54', '#e1dfcc', '#a3a1ff']
  const words = ['FLOW', 'RUSH', 'DRAIN', 'WAVE', 'SPLASH', 'SLIME', 'WET', 'SINK', 'DEEP', 'VORTEX']
  const symbols = ['✕', '☠', '★', '⚡', '☻', '✦', '♛', '☮']
  const tags = ['KNOX', 'Vex', 'moss', 'Sly', 'Zed', 'RAT', 'BONE', 'SK8', 'RIP', 'FLO']
  for (let panel = 0; panel < 8; panel++) {
    ctx.save()
    ctx.translate(panel % 2 * 1024, Math.floor(panel / 2) * 512)
    ctx.beginPath()
    ctx.rect(12, 12, 1000, 488)
    ctx.clip()
    const count = [0, 3, 6, 9, 12, 15, 19, 23][panel]
    for (let i = 0; i < count; i++) {
      const large = i < Math.ceil(count / 6)
      const symbol = !large && random() < .25
      const text = pick(large ? words : symbol ? symbols : tags)
      const color = pick(colors)
      const scale = large ? 90 + random() * 75 : 30 + random() * 62
      ctx.save()
      ctx.translate(85 + random() * 854, 120 + random() * 185)
      ctx.rotate((random() - .5) * (large ? .5 : 1.15))
      ctx.transform(1, 0, -.2 - random() * .33, 1, 0, 0)
      ctx.font = large ? '900 100px Arial Black, Arial' : 'italic bold 100px Segoe Print, cursive'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const width = ctx.measureText(text).width
      ctx.scale(Math.min(scale / 100, 490 / width), scale / 100)
      ctx.globalAlpha = .68 + random() * .32
      ctx.lineJoin = 'round'
      ctx.shadowColor = color
      ctx.shadowBlur = 6
      if (large) {
        ctx.lineWidth = 19
        ctx.strokeStyle = '#101918'
        ctx.strokeText(text, 5, 8)
        ctx.strokeText(text, 0, 0)
        ctx.lineWidth = 5
        ctx.strokeStyle = '#eee5ca'
        ctx.strokeText(text, 0, 0)
      }
      ctx.fillStyle = color
      ctx.fillText(text, 0, 0)
      ctx.shadowBlur = 0
      if (!symbol) {
        ctx.beginPath()
        ctx.moveTo(-width * .52, 50)
        ctx.quadraticCurveTo(0, 41, width * .59, 35)
        ctx.lineTo(-width * .45, 62)
        ctx.fill()
      }
      for (let j = 0; j < 6; j++) {
        const x = (random() - .5) * width
        const length = random() * 55
        ctx.fillRect(x, 36, 2, length)
        ctx.fillRect(x - 1, 36 + length, 4, 4)
      }
      for (let j = 0; j < 85; j++) {
        const x = (random() - .5) * (width + 60)
        const y = (random() - .5) * 135
        ctx.fillRect(x, y, random() * 3, random() * 3)
      }
      ctx.restore()
    }
    ctx.restore()
  }
  const atlas = new THREE.CanvasTexture(canvas)
  atlas.colorSpace = THREE.SRGBColorSpace
  atlas.anisotropy = 4
  return atlas
}

export async function loadMaterials() {
  const loader = new THREE.TextureLoader()
  const textures = await Promise.all(['Concrete87', 'Concrete124', 'Concrete605', 'Noise', 'Exit']
    .map(name => loader.loadAsync('assets/' + name + '.png')))
  for (const texture of textures) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 4
    if (texture !== textures[3]) texture.colorSpace = THREE.SRGBColorSpace
  }
  const graffiti = { value: graffitiAtlas() }
  const walls = textures.slice(0, 3).map(texture => {
    const wall = surface(0xffffff, 0, texture)
    wall.defines.WALL = 1
    wall.uniforms.graffiti = graffiti
    return wall
  })
  return {
    walls,
    water: surface(0xffffff, 0, textures[3], true),
    rust: surface(0xa9532e), steel: surface(0x737d77), dark: surface(0x15201e),
    lamp: surface(0xffdc99, 3), lime: surface(0xcaff42, 2), rim: surface(0x80a988, .4),
    sky: surface(0xb6faff, 2), sign: surface(0xffffff, 1, textures[4]),
    tube: surface(0xff5313, .5), stripe: surface(0xffedbf, .5)
  }
}

// Batch the pipework, rings and tunnel surfaces by material within each section.
class Section extends THREE.Group {
  batches = new Map()
  lamps = []
  portals = []

  grid(material, rows, columns, vertex, uv, detailUV) {
    if (!this.batches.has(material)) this.batches.set(material, { positions: [], indices: [], coords: [], detail: [] })
    const { positions, indices, coords, detail } = this.batches.get(material)
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        const index = positions.length / 3
        const v = vertex(r, c)
        positions.push(v.x, v.y, v.z)
        coords.push(...(uv ? uv(r, c) : [c / columns, r / rows]))
        if (detailUV) detail.push(...detailUV(r, c))
        if (r && c) {
          const a = index - columns - 2
          indices.push(a, a + 1, index, a, index, index - 1)
        }
      }
    }
  }

  pipe(material, a, b, thickness) {
    const axis = b.clone().sub(a).normalize()
    const u = axis.clone().cross(new THREE.Vector3(0, 1, 0)).normalize()
    const v = axis.clone().cross(u)
    this.grid(material, 1, 10, (r, c) => {
      const angle = c * tau / 10
      return (r ? b : a).clone().addScaledVector(u, thickness * Math.cos(angle))
        .addScaledVector(v, thickness * Math.sin(angle))
    })
  }

  build() {
    for (const [material, batch] of this.batches) {
      const geometry = new THREE.BufferGeometry()
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(batch.positions, 3))
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(batch.coords, 2))
      if (batch.detail.length) geometry.setAttribute('detailUV', new THREE.Float32BufferAttribute(batch.detail, 2))
      geometry.setIndex(batch.indices)
      geometry.computeVertexNormals()
      this.add(new THREE.Mesh(geometry, material))
    }
    this.batches.clear()
    return this
  }

  release() {
    this.removeFromParent()
    this.traverse(mesh => mesh.geometry?.dispose())
  }
}

function decorate(section, path, start, end, m) {
  const random = generator(path.route.seed + start)
  for (let i = start + 1; i <= end; i++) {
    const frame = path.frames[i], previous = path.frames[i - 1]
    for (const side of [-1, 1]) {
      const a = point(previous, side * (radius * previous.width - .44), 1.36)
      const b = point(frame, side * (radius * frame.width - .44), 1.36)
      section.pipe(m.rust, a, b, .23)
      if (i % 4 === 0) {
        section.pipe(m.steel, a.clone().lerp(b, .72), b, .29)
        section.pipe(m.rust, b, point(frame, side * radius * frame.width, 1.36), .12)
      }
      if (frame.width !== 1) continue
      if (i % 12 === 5 && random() < .42) {
        const mouth = point(frame, side * 4.05, -1.16)
        section.pipe(m.rust, mouth, point(frame, side * 4.6, -1.16), .64)
        section.grid(m.dark, 1, 18, (r, c) =>
          point(frame, side * 4.03, -1.16 + r * .52 * Math.cos(c * tau / 18), r * .52 * Math.sin(c * tau / 18)))
      }
      if (i % 24 === 17 && random() < .3) {
        section.grid(m.dark, 1, 1, (r, c) => point(frame, side * 3.72, r * 3.7 - 2.2, c * 2.5 - 1.25))
        for (let j = -4; j <= 4; j++) {
          const y = j * .4 - .35
          section.pipe(m.steel, point(frame, side * 3.58, y, -1.25), point(frame, side * 3.58, y, 1.25), .075)
        }
      }
    }
    if (i % 6 === 0 && frame.width === 1) {
      section.grid(m.steel, 6, 48, (r, c) => {
        const ring = r * tau / 6, angle = c * tau / 48
        const width = radius - .07 + .11 * Math.cos(ring)
        return point(frame, width * Math.sin(angle), width * Math.cos(angle), .11 * Math.sin(ring))
      })
    }
    if (i % 12 === 0) {
      const broken = i > 24 && random() < .12
      section.grid(broken ? m.dark : m.lamp, 1, 1, (r, c) => point(frame, c * 1.35 - .675, 4.26, r * .32 - .16))
      if (!broken) section.lamps.push({ position: point(frame, 0, 3.35), flicker: i > 24 && random() < .25 })
    }
  }
}

function portal(section, path, m, wall) {
  const frame = path.frames.at(-1)
  const count = path.route.exits.length
  if (!count) {
    section.grid(m.sky, 1, 1, (r, c) => point(frame, c * 10 - 5, r * 10 - 5))
    section.grid(m.sign, 1, 1, (r, c) => point(frame, (c - .5) * 3.4, 2 + r * 1.06, -3))
  }
  for (let lane = 0; lane < count; lane++) {
    const center = radius * (2 * lane + 1 - count)
    const ring = new Section()
    ring.grid(m.rim, 1, 64, (r, c) => {
      const angle = c * tau / 64, width = radius - r * .17
      return point(frame, center + Math.sin(angle) * width, Math.cos(angle) * width)
    })
    section.add(ring.build())
    section.portals.push(ring.children[0])
    if (lane) {
      section.grid(wall, 1, 32, (r, c) => {
        const angle = (c / 32 - .5) * Math.PI
        return point(frame, center - radius + (2 * r - 1) * radius * (1 - Math.cos(angle)), radius * Math.sin(angle))
      }, undefined, () => [0, 0])
    }
  }
}

function tunnel(path, start, end, m) {
  const section = new Section()
  const wall = m.walls[path.route.seed % 3]
  const random = generator(path.route.seed ^ (start + 394))
  const rows = end - start
  // Keep the two semicircles intact as a fork widens. Flat strips close
  // the crown and floor, meeting the divider at the branch mouths.
  for (const side of [-1, 1]) {
    const panel = Math.floor(random() * 8)
    const longitudinal = [0]
    const center = frame => point(frame, side * radius * frame.width, 0)
    for (let r = 1; r <= rows; r++) {
      const length = center(path.frames[start + r]).distanceTo(center(path.frames[start + r - 1]))
      longitudinal.push(longitudinal[r - 1] + length)
    }
    section.grid(wall, rows, 32, (r, c) => {
      const frame = path.frames[start + r], angle = c * Math.PI / 32
      return point(frame, side * radius * (Math.sin(angle) + frame.width - 1), -radius * Math.cos(angle))
    }, (r, c) => [side < 0 ? c / 64 : 1 - c / 64, (start + r) / 24], (r, c) => {
      const x = Math.min(1, longitudinal[r] / 24)
      const y = THREE.MathUtils.clamp(.5 + (c - 16) * .045, 0, 1)
      return [(panel % 2 + (side < 0 ? x : 1 - x)) / 2, (3 - Math.floor(panel / 2) + y) / 4]
    })
  }
  if (path.fork) {
    for (const side of [-1, 1]) {
      section.grid(wall, rows, 8, (r, c) => {
        const frame = path.frames[start + r]
        return point(frame, (c / 4 - 1) * radius * (frame.width - 1), side * radius)
      }, (r, c) => [c / 8, (start + r) / 24], () => [0, 0])
    }
  }
  const waterX = (r, c) => (c / 24 - 1) * (3.96 + radius * (path.frames[start + r].width - 1))
  const waterEdge = (r, c) => {
    const x = waterX(r, c)
    let edge = waterX(r, 48) - Math.abs(x)
    if (path.fork) {
      const count = path.route.exits.length
      for (let lane = 1; lane < count; lane++) {
        const divider = radius * (2 * lane - count)
        edge = Math.min(edge, Math.abs(x - divider) + Math.max(0, 46 - start - r) * .45)
      }
    }
    return [edge, 0]
  }
  section.grid(m.water, end - start, 48, (r, c) => point(path.frames[start + r], waterX(r, c), waterLevel),
    (r, c) => [waterX(r, c), path.start + start + r], waterEdge)
  decorate(section, path, start, end, m)
  if (end === path.route.length && path.route.exits.length !== 1) portal(section, path, m, wall)
  return section.build()
}

function inflatable(m) {
  const tube = new Section()
  for (let i = 0; i < 96; i++) {
    const stripe = (i + 1) % 12
    const material = stripe === 1 ? m.stripe : stripe === 0 || stripe === 2 ? m.dark : m.tube
    tube.grid(material, 24, 1, (r, c) => {
      const angle = (i + c) * tau / 96, cross = r * tau / 24
      const width = .86 + .25 * Math.cos(cross)
      return new THREE.Vector3(width * Math.sin(angle), .25 * Math.sin(cross), -width * Math.cos(angle))
    })
  }
  return tube.build()
}

function spray() {
  const geometry = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(new Float32Array(320 * 3), 3)
  geometry.setAttribute('position', positions.setUsage(THREE.DynamicDrawUsage))
  const material = new THREE.PointsMaterial({
    color: 0xd1eee0, size: .04, opacity: .6, transparent: true, depthWrite: false
  })
  const droplets = new THREE.Points(geometry, material)
  droplets.frustumCulled = false
  return droplets
}

function updateSpray(droplets, ride, time) {
  const positions = droplets.geometry.attributes.position
  let count = 0
  for (let i = 0; i < positions.count; i++) {
    const distance = ride.position + (i * 7.381 + 30 - ride.distance % 30) % 30
    if (distance > ride.path.route.length) continue
    const frame = ride.path.sample(distance)
    const drip = i % 7 === 0
    const phase = i * .763 % 1
    const t = (time * (drip ? .85 : 2.6) + phase) % 1
    const x = drip ? phase * 1.2 : radius * (frame.width - 1) + 3.72 - t * phase * .94
    const height = drip ? 6.9 * (1 - t * t) : t * (1 - t) * (1.2 + ride.speed * .09)
    const position = point(frame, i % 2 ? -x : x, waterLevel + height)
    positions.setXYZ(count++, position.x, position.y, position.z)
  }
  droplets.geometry.setDrawRange(0, count)
  positions.needsUpdate = true
}

export class World {
  sections = new Map()
  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(84, 1, .035, 115)

  constructor(materials) {
    this.materials = materials
    this.scene.background = new THREE.Color(0x122a2b)
    this.tube = inflatable(materials)
    this.droplets = spray()
    this.scene.add(this.droplets)
    this.camera.add(this.tube)
    this.scene.add(this.camera)
  }

  update(ride, time, menu) {
    const position = ride.position - (ride.finished ? 8 : 0)
    const frame = ride.path.sample(position)
    const ahead = position + 5
    const target = ahead > ride.path.route.length && ride.next.length
      ? ride.next[ride.lane].sample(ahead - ride.path.route.length) : ride.path.sample(ahead)
    const turn = target.yaw - frame.yaw
    const behind = position - 5
    const previous = behind < 0 && ride.previous
      ? ride.previous.sample(ride.previous.route.length + behind) : ride.path.sample(behind)
    const bank = THREE.MathUtils.clamp((target.yaw - previous.yaw) * .2 - ride.velocity * .003, -.12, .12)
    const bob = Math.sin(time * 3.6) * .04 + Math.sin(time * 5.1) * .018
    this.camera.position.copy(point(frame, ride.offset, waterLevel + 1.42 + bob))
    this.camera.rotation.copy(rotation(frame))
    this.camera.rotation.x -= .16 + (target.pitch - frame.pitch) * .35
    this.camera.rotation.y -= turn * .46 + ride.velocity * .004
    this.camera.rotation.z = bank
    this.tube.position.set(0, -1.02 - bob * .6, -.17)
    this.tube.rotation.set(.157, 0, -bank * .45 + .018 * Math.sin(time * 2.8))
    this.tube.visible = !menu
    updateSpray(this.droplets, ride, time)

    const visible = new Set()
    const lamps = []
    for (const path of [ride.previous, ride.path, ...ride.next]) {
      if (!path) continue
      const offset = path.start - ride.path.start - position
      for (let start = 0; start < path.route.length; start += size) {
        const end = Math.min(start + size, path.route.length)
        if (offset + end < -8 || offset + start > 100) continue
        const key = path.start + '/' + path.route.seed + '/' + start
        visible.add(key)
        if (!this.sections.has(key)) {
          const section = tunnel(path, start, end, this.materials)
          this.scene.add(section)
          this.sections.set(key, section)
        }
        const section = this.sections.get(key)
        section.portals.forEach((ring, lane) => {
          ring.material = path === ride.path && lane === ride.lane ? this.materials.lime : this.materials.rim
        })
        lamps.push(...section.lamps)
      }
    }
    for (const [key, section] of this.sections) {
      if (visible.has(key)) continue
      section.release()
      this.sections.delete(key)
    }
    const distance = lamp => lamp.position.distanceToSquared(this.camera.position)
    lamps.sort((a, b) => distance(a) - distance(b))
    uniforms.lamps.value.forEach((light, i) => {
      const lamp = lamps[i]
      if (!lamp) light.set(0, 0, 0, 0)
      else light.copy(lamp.position).w = lamp.flicker && Math.sin(time * 27) > .74 ? .15 : 1
    })
    uniforms.clock.value = time
    uniforms.flow.value = time * 5 + ride.distance * .48
    uniforms.rush.value = ride.speed / 18
  }
}
