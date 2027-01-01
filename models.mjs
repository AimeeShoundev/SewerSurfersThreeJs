import * as THREE from './vendor/three.module.min.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { clone } from './vendor/SkeletonUtils.js'

export async function loadModels() {
  const loader = new GLTFLoader()
  const names = ['roachanimated', 'gun', 'Spider_Distance', 'Spider_Walking', 'Spider_Running',
    'Spider_Idle', 'Spider_Attack', 'Spider_Killed', 'Spider_Dead', 'mouse']
  const files = await Promise.all(names.map(name => loader.loadAsync('assets/' + name + '.glb')))
  const [roach, pistol, distant, spider] = files
  const clips = Object.fromEntries(files.slice(3, -1).map(file => [file.animations[0].name, file.animations[0]]))
  const mouse = files.at(-1).scene
  mouse.traverse(mesh => {
    if (mesh.isMesh) mesh.material.emissive.copy(mesh.material.color).multiplyScalar(.4)
  })
  // This GLB has a static body and no paws or skeleton.
  const paw = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), mouse.getObjectByName('Nose').material)
  paw.scale.set(.09, .07, .16)
  for (const x of [-.25, .25]) {
    for (const z of [-.59, .35]) {
      const foot = paw.clone()
      foot.name = 'Paw'
      foot.position.set(x, -.1, z)
      mouse.add(foot)
    }
  }

  // Keep the animated mesh hierarchy, dropping the roach export's unused
  // camera and control nodes before cloning it for individual targets.
  const nodes = new Set()
  roach.scene.traverse(mesh => {
    if (!mesh.isMesh) return
    if (mesh.material.color.r > .4) {
      mesh.material.color.setHex(0xb4582e)
      mesh.material.emissive.setHex(0x6b2808)
    }
    for (let node = mesh; node; node = node.parent) nodes.add(node)
  })
  for (const node of nodes) {
    for (const child of [...node.children]) if (!nodes.has(child)) node.remove(child)
  }
  const clip = roach.animations[0]
  clip.tracks = clip.tracks.filter(track => roach.scene.getObjectByName(track.name.split('.')[0]))
  const bounds = new THREE.Box3().setFromObject(roach.scene, true)
  const center = bounds.getCenter(new THREE.Vector3())
  for (const model of [distant.scene, spider.scene]) {
    model.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return
      mesh.frustumCulled = false
      mesh.material.color.setHex(0x482436)
      mesh.material.emissive.setHex(0x932738)
    })
  }
  return {
    roach: roach.scene, center, clip,
    spider: spider.scene, distant: distant.scene, clips,
    pistol: pistol.scene, mouse
  }
}

export class AnimatedPest {
  constructor(models, type, distance) {
    this.models = models
    this.type = type
    this.root = new THREE.Group()
    this.root.scale.setScalar(.5)
    if (type === 'cockroach') {
      const model = models.roach.clone()
      model.scale.setScalar(3.7)
      model.position.copy(models.center).multiplyScalar(-3.7)
      this.root.add(model)
      this.mixer = new THREE.AnimationMixer(model)
      const action = this.mixer.clipAction(models.clip).play()
      action.time = 2 + distance % 28
      action.timeScale = 2
    } else if (type === 'mouse') {
      this.mouse = models.mouse.clone()
      this.mouse.scale.setScalar(1.45)
      this.mouse.position.y = -.48
      this.root.add(this.mouse)
      this.paws = this.mouse.children.filter(mesh => mesh.name === 'Paw')
      this.tail = this.mouse.getObjectByName('Long_Pink_Tail')
      this.ears = this.mouse.children.filter(mesh => mesh.name.startsWith('Ear'))
      this.phase = distance
    } else {
      this.setSpider(true)
    }
  }

  setSpider(distant) {
    this.mixer?.stopAllAction()
    this.root.traverse(mesh => mesh.skeleton?.dispose())
    this.root.clear()
    this.distant = distant
    const model = clone(distant ? this.models.distant : this.models.spider)
    model.scale.setScalar(1.55)
    model.position.y = -.65
    model.rotation.y = Math.PI
    this.root.add(model)
    this.mixer = new THREE.AnimationMixer(model)
    this.action = null
  }

  play(name) {
    if (this.action?.getClip().name === name) return
    const next = this.mixer.clipAction(this.models.clips[name]).reset().play()
    if (this.action) this.action.crossFadeTo(next, .075, false)
    this.action = next
  }

  update(ahead, dt) {
    if (this.mouse) {
      this.phase += dt * 11
      const swing = Math.sin(this.phase)
      this.mouse.position.y = -.48 + .022 * Math.cos(this.phase * 2)
      this.mouse.rotation.z = .05 * swing
      this.tail.rotation.y = .22 * Math.sin(this.phase * .5)
      for (const ear of this.ears) ear.rotation.z = .12 * swing
      this.paws.forEach((foot, i) => {
        const stride = (i === 0 || i === 3 ? 1 : -1) * swing
        foot.position.z = (i % 2 ? .35 : -.59) + stride * .14
        foot.position.y = -.1 + .09 * Math.max(0, stride)
      })
      return
    }
    if (this.type === 'spider') {
      if (this.distant && ahead < 26) this.setSpider(false)
      this.play(ahead > 27 ? 'Walking' : ahead > 8 ? 'Running' : 'Attack')
    }
    this.mixer.update(dt * .65)
  }

  defeat() {
    this.age = 0
    if (this.type === 'spider') {
      if (this.distant) this.setSpider(false)
      this.play('Killed')
      this.action.setLoop(THREE.LoopOnce, 1)
      this.action.clampWhenFinished = true
      this.action.timeScale = 4
    }
  }

  fall(dt) {
    this.age += dt
    if (this.type === 'spider') {
      if (this.age >= .375) this.play('Dead')
      this.mixer.update(dt)
      this.root.position.y -= 4 * this.age * dt
    } else {
      this.root.rotateZ(dt * 9)
      this.root.position.y -= 7 * this.age * dt
    }
    return this.age >= .65
  }

  dispose() {
    this.root.removeFromParent()
    this.mixer?.stopAllAction()
    this.root.traverse(mesh => mesh.skeleton?.dispose())
  }
}

export class Gun {
  constructor(camera, asset) {
    this.camera = camera
    this.root = new THREE.Group()
    camera.add(this.root)
    // The pistol points down its local -X axis. Pivot it around the grip.
    const pistol = asset.getObjectByName('Pistol1_C_1')
    const grip = new THREE.Vector3(2.04, -1.02, .04626)
    const scale = .052
    pistol.scale.setScalar(scale)
    pistol.rotation.set(0, -Math.PI / 2, 0)
    pistol.position.copy(grip).multiplyScalar(-scale).applyQuaternion(pistol.quaternion)
    this.root.add(pistol)
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(.037, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffed9f, transparent: true, blending: THREE.AdditiveBlending }))
    this.flash.position.set(-3.71, 1.34, .04626).sub(grip).multiplyScalar(scale).applyQuaternion(pistol.quaternion)
    this.root.add(this.flash)
    this.aim = new THREE.Vector2()
    this.recoil = 0
    this.forward = new THREE.Vector3(0, 0, -1)
    this.direction = new THREE.Vector3()
  }

  fire(x, y) {
    this.aim.set(x, y)
    this.recoil = 1
    this.justFired = true
  }

  update(dt, visible) {
    this.root.visible = visible
    if (!visible) return
    if (!this.justFired) this.recoil = Math.max(0, this.recoil - dt * 6)
    this.justFired = false
    const height = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const width = height * this.camera.aspect
    this.root.position.set(Math.min(.24, width * .28), -.38 * height, -.47 + .055 * this.recoil)
    this.direction.set(this.aim.x, this.aim.y, .98).applyMatrix4(this.camera.projectionMatrixInverse)
    this.direction.sub(this.root.position).normalize()
    this.root.quaternion.setFromUnitVectors(this.forward, this.direction)
    this.root.rotateX(.14 * this.recoil)
    this.flash.visible = this.recoil > .68
    this.flash.material.opacity = Math.max(0, (this.recoil - .68) / .32)
  }
}
