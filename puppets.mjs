import * as THREE from './vendor/three.module.min.js'

export const types = ['peekaboo', 'giggles', 'balloon', 'twin', 'stretch', 'scribbles', 'smiley', 'ringmaster']
// Cut lines are normalized within each drawing, from the top of its cell.
const seams = [
  [.35,.55,.39], [.405,.66,.335], [.395,.76,.34], [.42,.7,.335],
  [.31,.56,.355], [.35,.68,.31], [.37,.68,.34], [.36,.6,.34]
]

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
  const pieces = seams.map(([neck, hips, side], i) => [
    piece(i, 0, 0, 1, neck, .5, neck),
    piece(i, side, neck, 1 - side * 2, hips - neck, .5, neck),
    piece(i, 0, neck, side, 1 - neck, side, neck),
    piece(i, 1 - side, neck, side, 1 - neck, 1 - side, neck),
    piece(i, side, hips, .5 - side, 1 - hips, .44, hips),
    piece(i, .5, hips, .5 - side, 1 - hips, .56, hips)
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
    for (const side of [-1, 1]) {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(side * .14, .12, 0), new THREE.Vector3(side * .24, 1.4, 0)
      ]), art.string)
      this.strings.add(line)
      this.lines.push(line)
    }
  }

  reset(size, hanging) {
    this.root.scale.setScalar(size)
    this.paper.scale.setScalar(1)
    this.paper.rotation.set(0, 0, 0)
    this.strings.visible = hanging
    for (const balloon of this.balloons) balloon.visible = true
    for (const part of this.parts) {
      part.scale.setScalar(1)
      part.rotation.set(0, 0, 0)
    }
    this.age = 0
  }

  pose(t, phase, strength, look, height) {
    const [head, torso, left, right, legL, legR] = this.parts
    const swing = Math.sin(t * 8 + phase)
    const twitch = Math.sin(Math.floor(t * 12) * 17 + phase)
    head.rotation.z = .21 * swing + .13 * twitch
    head.rotation.y = look + .38 * Math.sin(t * 4 + phase)
    torso.rotation.y = .18 * swing
    left.rotation.z = -.26 * swing - strength
    right.rotation.z = .26 * Math.sin(t * 9) + strength
    legL.rotation.z = .4 * swing
    legR.rotation.z = -.38 * swing
    this.paper.rotation.y = this.type === 'scribbles' ? 1.53 * Math.sin(t * 3 + phase) : .14 * twitch
    this.paper.rotation.z = .1 * swing
    const extension = this.type === 'stretch' || this.type === 'ringmaster' ? 1 + .9 * strength : 1
    left.scale.y = right.scale.y = extension
    legL.scale.y = legR.scale.y = this.type === 'stretch' ? extension : 1
    for (const line of this.lines) {
      line.scale.y = Math.max(.1, (4.6 - height) / (1.4 * this.root.scale.y))
    }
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
