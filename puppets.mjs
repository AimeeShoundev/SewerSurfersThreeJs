import * as THREE from './vendor/three.module.min.js'

export const types = ['peekaboo', 'giggles', 'balloon', 'twin', 'stretch', 'scribbles', 'smiley', 'ringmaster']
// Cut lines are normalized within each drawing, from the top of its cell.
const seams = [
  [.35,.55,.39], [.405,.66,.335], [.395,.76,.34], [.42,.7,.335],
  [.31,.56,.355], [.35,.68,.31], [.37,.68,.34], [.36,.6,.34]
]
const wrists = [.61, .61, .64, .61, .66, .61, .63, .61]

function piece(index, x, y, w, h, pivotX, pivotY) {
  const geometry = new THREE.PlaneGeometry(w, h, 2, 1)
  geometry.translate(x + w / 2 - pivotX, pivotY - y - h / 2, 0)
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (index % 4 + x + w * uv.getX(i)) / 4, 1 - (Math.floor(index / 4) + y + h * (1 - uv.getY(i))) / 2)
  }
  return { geometry, x: pivotX - .5, y: .5 - pivotY }
}

export async function loadPuppets() {
  const atlas = await new THREE.TextureLoader().loadAsync('assets/puppets.png')
  atlas.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.MeshBasicMaterial({ map: atlas, side: THREE.DoubleSide, alphaTest: .88 })
  const mask = document.createElement('canvas')
  mask.width = atlas.image.width
  mask.height = atlas.image.height
  const ctx = mask.getContext('2d')
  ctx.drawImage(atlas.image, 0, 0)
  const pixels = ctx.getImageData(0, 0, mask.width, mask.height).data
  material.userData.contains = uv => {
    const x = Math.min(mask.width - 1, Math.floor(uv.x * mask.width))
    const y = Math.min(mask.height - 1, Math.floor((1 - uv.y) * mask.height))
    return pixels[(y * mask.width + x) * 4 + 3] >= material.alphaTest * 255
  }
  const pieces = seams.map(([neck, hips, side], i) => [
    piece(i, 0, 0, 1, neck, .5, neck),
    piece(i, side, neck, 1 - side * 2, hips - neck, .5, neck),
    piece(i, 0, neck, side, wrists[i] - neck, side, neck),
    piece(i, 1 - side, neck, side, wrists[i] - neck, 1 - side, neck),
    piece(i, side, hips, .5 - side, 1 - hips, .44, hips),
    piece(i, .5, hips, .5 - side, 1 - hips, .56, hips),
    piece(i, 0, wrists[i], side, 1 - wrists[i], .22, wrists[i]),
    piece(i, 1 - side, wrists[i], side, 1 - wrists[i], .78, wrists[i])
  ])
  const balloon = new THREE.CircleGeometry(.115, 20)
  balloon.scale(.8, 1.2, 1)
  const colors = [0xff4848, 0xffdd2b, 0x63c5ff].map(color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }))
  const string = new THREE.LineBasicMaterial({ color: 0xeac792 })
  return { material, pieces, balloon, colors, string }
}

export class Puppet {
  constructor(art, type) {
    this.type = type
    this.root = new THREE.Group()
    this.paper = new THREE.Group()
    this.root.add(this.paper)
    this.parts = art.pieces[types.indexOf(type)].map(({ geometry, x, y }, index) => {
      const mesh = new THREE.Mesh(geometry, art.material)
      mesh.position.set(x, y, index * .001)
      this.paper.add(mesh)
      return mesh
    })
    this.hands = this.parts.slice(6)
    this.tips = this.hands.map((hand, i) => {
      const arm = this.parts[2 + i]
      hand.position.sub(arm.position)
      arm.add(hand)
      const tip = new THREE.Object3D()
      tip.position.set(i ? .05 : -.05, -.13, 0)
      hand.add(tip)
      return tip
    })
    this.strings = new THREE.Group()
    this.root.add(this.strings)
    this.balloons = []
    if (type === 'balloon') {
      for (let i = 0; i < 3; i++) {
        const balloon = new THREE.Mesh(art.balloon, art.colors[i])
        balloon.position.set((i - 1) * .2, .66 + (i % 2) * .12, 0)
        balloon.userData.balloon = true
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, .22, 0), balloon.position
        ]), art.string)
        balloon.add(line)
        line.position.copy(balloon.position).negate()
        this.paper.add(balloon)
        this.balloons.push(balloon)
      }
    }
    this.lines = []
    this.boat = new THREE.Group()
    this.root.add(this.boat)
    for (const side of [-1, 1]) {
      const fold = new THREE.Mesh(new THREE.PlaneGeometry(1.05, .24),
        new THREE.MeshBasicMaterial({ color: side > 0 ? 0xe6b858 : 0xf9ecd1, side: THREE.DoubleSide }))
      fold.position.set(0, -.44, side * .1)
      fold.rotation.x = side * .65
      this.boat.add(fold)
    }
    for (const side of [-1, 1]) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(side * .14, .12, 0), new THREE.Vector3(side * .24, 1.4, 0)
      ]), art.string)
      this.strings.add(line)
      this.lines.push(line)
    }
  }

  reset(size, hanging, boat) {
    this.root.scale.setScalar(size)
    this.paper.scale.setScalar(1)
    this.paper.rotation.set(0, 0, 0)
    this.strings.visible = Boolean(hanging)
    this.boat.visible = Boolean(boat)
    for (const balloon of this.balloons) balloon.visible = true
    for (const part of this.parts) {
      part.scale.setScalar(1)
      part.rotation.set(0, 0, 0)
    }
    this.age = 0
  }

  pose(t, phase, strength, look, height, reach = 0, target = 0, final = false) {
    const [head, torso, left, right, legL, legR] = this.parts
    const swing = Math.sin(t * 8 + phase)
    const twitch = Math.sin(Math.floor(t * 12) * 17 + phase)
    const dance = 1 - reach
    head.rotation.z = .21 * swing + .13 * twitch
    head.rotation.y = look + .47 * Math.sin(t * 4 + phase) * dance
    torso.rotation.y = .18 * swing
    const wave = Math.sin(t * 6 + phase)
    left.rotation.z = (-.72 - .83 * wave - strength) * dance
    right.rotation.z = (.72 - .83 * wave + strength) * dance
    legL.rotation.z = .4 * swing
    legR.rotation.z = -.38 * swing
    this.paper.rotation.y = this.type === 'scribbles' ? 1.53 * Math.sin(t * 3 + phase) : .14 * twitch
    this.paper.rotation.z = .1 * swing
    const extension = this.type === 'stretch' || this.type === 'ringmaster' ? 1 + .9 * strength : 1
    left.scale.y = right.scale.y = extension
    legL.scale.y = legR.scale.y = this.type === 'stretch' ? extension : 1
    for (const [i, hand] of this.hands.entries()) {
      const side = i ? 1 : -1
      const arm = i ? right : left
      hand.rotation.z = side * (.55 * Math.sin(t * 12 + phase + i) * dance - .36 * reach)
      hand.rotation.y = .35 * Math.sin(t * 7 + i) * dance
      arm.rotation.x = -reach * (final ? .14 : 1.12)
      arm.rotation.z += reach * (final ? side * (.35 + .15 * swing) : THREE.MathUtils.clamp(target - side * .2, -1.15, 1.15))
      arm.scale.y *= 1 + reach * (final ? .2 : .6)
    }
    for (const line of this.lines) {
      line.scale.y = Math.max(.1, (4.6 - height) / (1.4 * this.root.scale.y))
    }
  }

  grabGap(frame, offset) {
    const inverse = new THREE.Quaternion().setFromEuler(new THREE.Euler(-frame.pitch, -frame.yaw, 0, 'YXZ')).invert()
    let gap = Infinity
    for (const tip of this.tips) {
      const p = tip.getWorldPosition(new THREE.Vector3()).sub(frame.center)
      p.applyQuaternion(inverse)
      gap = Math.min(gap, Math.hypot(p.x - offset, p.y + 1.2) - 1.05)
    }
    if (this.strings.visible) {
      for (const line of this.lines) {
        const p = line.localToWorld(new THREE.Vector3().fromBufferAttribute(line.geometry.attributes.position, 0))
        p.sub(frame.center).applyQuaternion(inverse)
        if (p.y < -.6) gap = Math.min(gap, Math.abs(p.x - offset) - .55)
      }
    }
    return gap
  }

  throwPose(side, windup, release) {
    const index = side < 0 ? 0 : 1
    const arm = this.parts[2 + index]
    const hand = this.hands[index]
    arm.rotation.z = side * (2.55 * windup - 1.65 * release)
    arm.rotation.x = -1.32 * release
    hand.rotation.z = side * .18
    this.paper.rotation.z -= side * (.17 * windup - .24 * release)
    return this.tips[index]
  }

  defeat() {
    this.strings.visible = false
    this.age = 0
  }

  fall(dt) {
    this.age += dt
    this.root.position.y -= (1 + this.age * 9) * dt
    this.paper.rotation.z += dt * 3
    this.paper.scale.x = Math.max(.05, 1 - this.age * 1.7)
    this.paper.scale.y = Math.max(.1, 1 - this.age * 1.25)
    return this.age > .65
  }
}
