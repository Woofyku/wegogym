// @ts-nocheck — code repris tel quel de TalktoFit 3D exercises (MIT, © 2026 Mustafa Cihat Aykaş), voir public/models/LICENSE.txt
/* eslint-disable */
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Library, type Asset, type Framing, type Header, type Sex } from './asset'
import { fitMask, HORSE, horseMask, maskFile, maskTips, wear } from './horse'
import { paintMuscles, paintSpot } from './paint'
import { Skin, type Weights } from './skin'
import { PLAIN, type Outfit } from '../domain/outfit'
import { tone, Wardrobe } from './wardrobe'

export { Library, readClip } from './asset'
export type { ClipHeader, Framing, Header, RigHeader, Sex } from './asset'
export { Skin } from './skin'
export type { Weights } from './skin'

export interface Mistake {
  /** The form to show, for example "tempo". */
  id: string
  /** The part of the body to look at, for example "elbow". */
  region: string
}

export interface PlayerOptions {
  /** Address of the data folder. */
  data: string
  /** Colour of the working muscles. */
  accent?: THREE.ColorRepresentation
  background?: THREE.ColorRepresentation | null
  onFrame?: (frame: number) => void
  /** After each picture. */
  onDraw?: () => void
  /** What the figure wears. */
  outfit?: Outfit
  /** Draw a second figure next to the first one, seen from the back. */
  back?: boolean
  /** false keeps the camera still. */
  turn?: boolean
  /** A click on the body: 1 is the first muscle, 0 is none. */
  onMuscle?: (muscle: number) => void
  /** Where to look from, instead of the framing of the clip (added by WE GO GYM, for the studio zoom). */
  framing?: Framing
  /** How much of the canvas is hidden at the top and at the bottom, in pixels: the framing fits in what is left (added by WE GO GYM). */
  hidden?: () => { top: number; bottom: number }
}

const FOV = 6
const GOOD = 0x03d173
const BAD = 0xff2417
const STEEL = [0xd4dcde, 0xbac1c2]
const ease = (t: number) => t * t * (3 - 2 * t)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

interface View {
  target: THREE.Vector3
  /** From the target to the camera, one unit long. */
  from: THREE.Vector3
  distance: number
}

interface Loaded {
  skin: Skin
  group: THREE.Group
  body: THREE.BufferGeometry
  props: [joint: number | null, object: THREE.Object3D][]
  parts: THREE.Mesh[]
  /** Machine parts that move as they are. */
  rigid: THREE.Mesh[]
  mask: THREE.Mesh
  figure: THREE.Mesh
  wardrobe: Wardrobe
  horse: Asset
  /** Which model of head it is. */
  file: string
  behind: THREE.Group | null
  camera: Framing
}

/** Plays one exercise at a time in a canvas. */
export class ExercisePlayer {
  readonly library: Library
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200)
  private readonly controls: OrbitControls
  private readonly size: ResizeObserver
  private readonly paint = {
    tint: { value: new THREE.Color() },
    bias: { value: 0 },
    gain: { value: 0 },
    most: { value: 0 },
  }
  private readonly accent = new THREE.Color()
  private readonly skins = new Map<Sex, Promise<THREE.Texture>>()
  private loaded: Loaded | null = null
  private request: AbortController | null = null
  private raf = 0
  /** Something moved since the last picture: with a fixed camera, nothing changes between two frames of the clip. */
  private dirty = true
  private last = 0
  private clock = 0
  private running = true
  private weights: Weights = { good: 1 }
  private change: { from: Weights; to: string; time: number } | null = null
  private move: { from: View; to: View; time: number } | null = null
  private home: View | null = null
  private opacity: number[] = []
  private muscle = 0
  private mistake: Mistake | null = null
  private wrong = false
  private outfit: Outfit
  private marks: ArrayLike<number> = []
  speed = 1

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly options: PlayerOptions,
  ) {
    this.outfit = options.outfit ?? PLAIN
    this.library = new Library(options.data.replace(/\/$/, ''))
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    this.setColors(options.accent ?? 0xff5a4e, options.background ?? null)
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xcbc2b2, 1.5))
    for (const [strength, ...at] of [[2.1, -2.5, 5, 3.5], [0.9, 2, 2, -3], [0.5, 1, 0, 2]]) {
      const light = new THREE.DirectionalLight(0xffffff, strength)
      light.position.set(at[0], at[1], at[2])
      this.scene.add(light)
    }
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.autoRotateSpeed = 1
    this.controls.addEventListener('start', () => {
      this.move = null
      this.controls.autoRotate = false
    })
    this.controls.addEventListener('change', () => {
      this.dirty = true
      this.wake()
    })
    this.size = new ResizeObserver(() => this.resize())
    this.size.observe(canvas)
    let down = [0, 0]
    canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.pick(e)
    })
  }

  get playing() {
    return this.running
  }

  get frame() {
    return Math.floor(this.clock)
  }

  get frames() {
    return this.loaded?.skin.frames ?? 0
  }

  get fps() {
    return this.loaded?.skin.clip.header.fps ?? 30
  }

  /** `opacity` is the strength of each muscle of the clip, from 0 to 1. */
  async load(id: string, sex: Sex, opacity: number[] = []) {
    this.request?.abort()
    const request = (this.request = new AbortController())
    const clip = await this.library.clip(id, sex, request.signal)
    const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header
    const [bones, moving, fixed, texture, horse, ...machine] = await Promise.all([
      this.library.rig(rig),
      prop ? this.library.equipment(prop) : null,
      stationary ? this.library.equipment(stationary) : null,
      this.texture(sex),
      this.mask(maskFile(this.outfit.head)),
      ...[...pieces.map(([name]) => name), ...rigid].map((name) => this.library.equipment(name)),
    ])
    if (request.signal.aborted) return false
    const skin = new Skin(clip, bones)
    this.clear()

    const group = new THREE.Group()
    const body = new THREE.BufferGeometry()
    const count = skin.weld.length
    for (const [name, size] of [['position', 3], ['normal', 3], ['paint', 1], ['cover', 1]] as const) {
      body.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size))
    }
    body.setAttribute('uv', new THREE.BufferAttribute(bones.array('uv', Uint16Array), 2, true))
    body.setIndex(new THREE.BufferAttribute(skin.indices, 1))
    const figure = new THREE.Mesh(body, this.skinMaterial(texture))
    figure.frustumCulled = false
    group.add(figure)

    if (fixed) group.add(equipment(fixed))
    const props: Loaded['props'] = []
    if (moving) {
      const mesh = equipment(moving)
      const joints = skin.propJoints.length ? skin.propJoints : [null]
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]))
      group.add(...props.map(([, object]) => object))
    }
    const parts: THREE.Mesh[] = []
    for (const part of clip.header.parts ?? []) {
      const mesh = primitive(part)
      group.add(mesh)
      if (part.length === 4) parts.push(mesh)
      else stretch(mesh, part, 4)
    }
    const turning: THREE.Mesh[] = []
    machine.forEach((asset, i) => {
      const mesh = equipment(asset)
      if (i < pieces.length) place(mesh, pieces[i].slice(1) as number[], 0)
      else turning.push(mesh)
      group.add(mesh)
    })
    if (clip.header.shadows) group.add(floor(clip.header.shadows))
    this.scene.add(group)
    const mask = horseMask(horse, this.outfit.head, this.outfit.hat === 'cap')
    const wardrobe = new Wardrobe(skin, this.outfit, this.uniforms())
    group.add(mask, wardrobe.group)
    this.hide(skin, body, wardrobe)
    // Le masque dépasse la tête : on recule un peu si une oreille sort du cadre pendant le mouvement.
    const tips = []
    for (let i = 0; i < 8; i++) {
      skin.pose(Math.floor((i * skin.frames) / 8))
      const bone = skin.headBone()
      wear(mask, bone.matrix, bone.spine)
      tips.push(...maskTips(mask, this.outfit.head))
    }
    this.loaded = { skin, group, body, props, parts, rigid: turning, mask, figure, wardrobe, horse, file: maskFile(this.outfit.head), behind: null, camera: fitMask(this.options.framing ?? clip.header.camera, tips) }
    if (this.options.back) {
      // both sides in one picture: the camera steps back to hold two figures
      this.loaded.camera = { ...clip.header.camera, width: 2 * clip.header.camera.width }
      group.position.x = -clip.header.camera.width / 2
      this.mirror()
    }

    this.clock = 0
    this.last = 0
    this.weights = { good: 1 }
    this.change = this.move = this.mistake = null
    this.wrong = false
    this.muscle = 0
    this.opacity = opacity.map((o) => 0.8 * o)
    this.home = this.view(this.loaded.camera)
    this.controls.autoRotate = !still() && this.options.turn !== false
    this.look(this.home)
    this.draw()
    this.repaint()
    this.wake()
    return true
  }

  /** The model of a head; offline and never seen, the horse stands in for it. */
  private mask(file: string): Promise<Asset> {
    const model = this.library.equipment(file)
    return file === HORSE ? model : model.catch(() => this.library.equipment(HORSE))
  }

  /** Change clothes on the spot; only a head of another kind has to be loaded. */
  dress(outfit: Outfit) {
    this.outfit = outfit
    const loaded = this.loaded
    if (!loaded) return
    const file = maskFile(outfit.head)
    if (loaded.file === file) return this.wearOutfit(outfit)
    void this.mask(file).then((horse) => {
      if (this.loaded !== loaded || this.outfit !== outfit) return
      Object.assign(loaded, { horse, file })
      this.wearOutfit(outfit)
    }, () => undefined)
  }

  private wearOutfit(outfit: Outfit) {
    if (!this.loaded) return
    const { skin, group, body, figure, horse } = this.loaded
    group.remove(this.loaded.mask, this.loaded.wardrobe.group)
    release(this.loaded.mask)
    release(this.loaded.wardrobe.group)
    this.loaded.mask = horseMask(horse, outfit.head, outfit.hat === 'cap')
    this.loaded.wardrobe = new Wardrobe(skin, outfit, this.uniforms())
    group.add(this.loaded.mask, this.loaded.wardrobe.group)
    this.hide(skin, body, this.loaded.wardrobe)
    this.tone(figure.material as THREE.MeshStandardMaterial)
    this.draw()
    this.loaded.wardrobe.tint(this.marks)
    if (this.options.back) this.mirror()
    this.wake()
  }

  /** New strength for each muscle of the clip, from 0 to 1. */
  work(opacity: number[]) {
    this.opacity = opacity.map((o) => 0.8 * o)
    this.repaint()
    this.wake()
  }

  /** The skin under a garment is not drawn: it could show through in a deep bend. */
  private hide(skin: Skin, body: THREE.BufferGeometry, wardrobe: Wardrobe) {
    const cover = body.getAttribute('cover') as THREE.BufferAttribute
    skin.weld.forEach((id, i) => cover.setX(i, wardrobe.cover[id]))
    cover.needsUpdate = true
  }

  private tone(material: THREE.MeshStandardMaterial) {
    const { color, roughness, metalness } = tone(this.outfit.skin)
    material.color.set(color)
    Object.assign(material, { roughness, metalness })
  }

  private uniforms() {
    return Object.fromEntries(Object.entries(this.paint).map(([name, uniform]) => ['paint_' + name, uniform]))
  }

  /** The figure seen from behind shares its shapes and materials with the first one. It suits a still pose. */
  private mirror() {
    const loaded = this.loaded!
    if (loaded.behind) this.scene.remove(loaded.behind)
    this.draw()
    loaded.behind = loaded.group.clone()
    loaded.behind.position.x *= -1
    loaded.behind.rotation.y = Math.PI
    this.scene.add(loaded.behind)
  }

  play() {
    this.running = true
    this.wake()
  }

  pause() {
    this.running = false
    this.wake()
  }

  seek(frame: number) {
    if (!this.frames) return
    this.clock = ((Math.round(frame) % this.frames) + this.frames) % this.frames
    this.draw()
    this.wake()
  }

  /** The most telling frame, well into the effort: the one the thumbnails show. */
  showEffort() {
    const depth = this.loaded?.skin.depth
    if (!depth) return
    let best = 0
    depth.forEach((d, i) => {
      if (Math.abs(d - 0.62) < Math.abs(depth[best]! - 0.62)) best = i
    })
    this.seek(best)
  }

  /**
   * Where a point of the skin is on the picture, from 0 to 1, and whether it faces the viewer
   * (added by WE GO GYM, to hang the names of the muscles).
   */
  spot(vertex: number): { x: number; y: number; front: boolean } | null {
    if (!this.loaded) return null
    const { points, normals } = this.loaded.skin
    const at = new THREE.Vector3().fromArray(points, 3 * vertex)
    const front = new THREE.Vector3().fromArray(normals, 3 * vertex).dot(this.camera.position.clone().sub(at).normalize()) > 0.05
    at.project(this.camera)
    return { x: (at.x + 1) / 2, y: (1 - at.y) / 2, front }
  }

  /** A square picture of the current frame, on a clear background (added by WE GO GYM, for the thumbnails). */
  picture(size: number): Promise<Blob | null> {
    if (!this.loaded) return Promise.resolve(null)
    this.renderer.setPixelRatio(1)
    this.renderer.setSize(size, size, false)
    this.camera.aspect = 1
    this.camera.updateProjectionMatrix()
    this.look(this.view(this.loaded.camera))
    this.renderer.render(this.scene, this.camera)
    // read in the same task: the drawing buffer is cleared afterwards
    return new Promise((done) => this.canvas.toBlob(done, 'image/webp', 0.86))
  }

  /** Show one muscle, or all of them with 0. */
  select(muscle: number) {
    this.muscle = muscle
    this.repaint()
    this.wake()
  }

  /** Move to a mistake and mark its place. `wrong` picks the mistake or the good form. */
  compare(mistake: Mistake | null, wrong = true) {
    if (!this.loaded) return
    const place = mistake?.region !== this.mistake?.region
    this.mistake = mistake
    this.wrong = Boolean(mistake) && wrong
    const to = this.wrong ? mistake!.id : 'good'
    if (still()) {
      this.change = null
      this.weights = { [to]: 1 }
      this.draw()
    } else if (this.weights[to] !== 1) {
      this.change = { from: { ...this.weights }, to, time: 0 }
    } else {
      this.change = null
    }
    if (place) {
      const guide = mistake && this.loaded.skin.clip.header.guides?.[mistake.region]
      const view = guide ? this.view(guide) : this.home
      if (view) this.go(view)
    }
    this.repaint()
    this.wake()
  }

  setColors(accent: THREE.ColorRepresentation, background: THREE.ColorRepresentation | null) {
    this.accent.set(accent)
    this.scene.background = background === null ? null : new THREE.Color(background)
    this.repaint()
    this.wake()
  }

  dispose() {
    this.request?.abort()
    cancelAnimationFrame(this.raf)
    this.size.disconnect()
    this.controls.dispose()
    this.clear()
    for (const skin of this.skins.values()) void skin.then((t) => t.dispose())
    this.renderer.dispose()
    // the browser only keeps a few contexts alive: give this one back at once
    if (!this.canvas.isConnected) this.renderer.forceContextLoss()
  }

  private clear() {
    if (!this.loaded) return
    this.scene.remove(this.loaded.group)
    if (this.loaded.behind) this.scene.remove(this.loaded.behind)
    release(this.loaded.group)
    this.loaded = null
  }

  private texture(sex: Sex) {
    let skin = this.skins.get(sex)
    if (!skin) {
      skin = new THREE.TextureLoader().loadAsync(this.library.skin(sex)).then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace
        // The rigs count v from the top of the picture.
        texture.flipY = false
        texture.needsUpdate = true
        texture.anisotropy = 4
        return texture
      })
      skin.catch(() => this.skins.delete(sex))
      this.skins.set(sex, skin)
    }
    return skin
  }

  private skinMaterial(map: THREE.Texture) {
    const material = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide })
    this.tone(material)
    material.onBeforeCompile = (shader) => {
      for (const [name, uniform] of Object.entries(this.paint)) shader.uniforms['paint_' + name] = uniform
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float paint, cover;\nvarying float vPaint, vCover;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint; vCover = cover;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vPaint, vCover;\nuniform vec3 paint_tint;\nuniform float paint_bias, paint_gain, paint_most;',
        )
        .replace(
          '#include <map_fragment>',
          `if (vCover > 0.006) discard;
          #include <map_fragment>
          float mark = smoothstep(0.0, 1.0, clamp(paint_bias + vPaint * paint_gain, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, paint_tint, paint_most * mark);`,
        )
    }
    return material
  }

  private repaint() {
    if (!this.loaded) return
    const { skin, body } = this.loaded
    const radius = this.mistake && skin.clip.header.guides?.[this.mistake.region]?.radius
    const spot = this.mistake && radius ? paintSpot(skin, this.mistake.region, radius) : null
    const weights = spot ?? paintMuscles(skin, this.opacity, this.muscle)
    const { tint, bias, gain, most } = this.paint
    if (spot) {
      tint.value.set(this.wrong ? BAD : GOOD)
      most.value = 0.9
      bias.value = 0
      gain.value = 1.2
    } else {
      tint.value.copy(this.accent)
      most.value = 0.92
      bias.value = 0
      gain.value = 1
    }
    const paint = body.getAttribute('paint') as THREE.BufferAttribute
    skin.weld.forEach((id, i) => paint.setX(i, weights[id]))
    paint.needsUpdate = true
    this.marks = weights
    this.loaded.wardrobe.tint(weights)
  }

  private draw() {
    if (!this.loaded) return
    this.dirty = true
    const { skin, body, props, parts, rigid, mask, wardrobe } = this.loaded
    skin.pose(this.frame, this.weights)
    const position = body.getAttribute('position').array as Float32Array
    const normal = body.getAttribute('normal').array as Float32Array
    for (let i = 0; i < skin.weld.length; i++) {
      const k = 3 * skin.weld[i]
      for (let c = 0; c < 3; c++) {
        position[3 * i + c] = skin.points[k + c]
        normal[3 * i + c] = skin.normals[k + c]
      }
    }
    body.getAttribute('position').needsUpdate = true
    body.getAttribute('normal').needsUpdate = true
    for (const [joint, object] of props) {
      if (joint === null) object.position.copy(skin.bar)
      else skin.hold(joint, object.position, object.quaternion)
    }
    const bone = skin.headBone()
    wear(mask, bone.matrix, bone.spine)
    wear(wardrobe.head, bone.matrix, bone.spine)
    wardrobe.sew(skin)
    parts.forEach((part, i) => stretch(part, skin.ends, 6 * i))
    rigid.forEach((part, i) => place(part, skin.places, 7 * i))
    this.options.onFrame?.(this.frame)
  }

  private wake() {
    this.raf ||= requestAnimationFrame((time) => this.tick(time))
  }

  private tick(time: number) {
    this.raf = 0
    // A tab in the background must not jump ahead when it comes back.
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0)
    this.last = time
    let stale = false
    if (this.loaded) {
      if (this.change) {
        const change = this.change
        change.time += dt
        const t = Math.min(1, change.time / 0.6)
        this.weights = Object.fromEntries(Object.entries(change.from).map(([k, w]) => [k, w * (1 - ease(t))]))
        this.weights[change.to] = (this.weights[change.to] ?? 0) + ease(t)
        if (t === 1) {
          this.weights = { [change.to]: 1 }
          this.change = null
        }
        stale = true
      }
      if (this.move) {
        const move = this.move
        move.time += dt
        const t = ease(Math.min(1, move.time / 0.44))
        this.look({
          target: move.from.target.clone().lerp(move.to.target, t),
          from: move.from.from.clone().lerp(move.to.from, t).normalize(),
          distance: move.from.distance + (move.to.distance - move.from.distance) * t,
        })
        if (t === 1) this.move = null
      }
      if (this.running) {
        const before = this.frame
        const rush = this.loaded.skin.rushes ? (this.weights.tempo ?? 0) : 0
        this.clock = (this.clock + dt * this.fps * this.speed * (1 + rush)) % this.frames
        stale ||= before !== this.frame
      }
      if (stale) this.draw()
      if (this.running && !this.mistake && !this.move) this.controls.update(dt)
    }
    if (this.dirty || !this.running || this.move) {
      this.renderer.render(this.scene, this.camera)
      this.options.onDraw?.()
    }
    this.dirty = false
    if (this.loaded && (this.running || this.change || this.move)) this.wake()
    else this.last = 0
  }

  private view({ center, from, height, width }: Framing): View {
    let tall = Math.max(height, width / this.camera.aspect)
    const { clientWidth: w, clientHeight: h } = this.canvas
    const hidden = this.options.hidden?.()
    if (hidden && w && h) {
      const free = Math.max(40, h - hidden.top - hidden.bottom)
      tall = Math.max(height, width / (w / free)) * (h / free)
      this.camera.setViewOffset(w, h, 0, h / 2 - (hidden.top + free / 2), w, h)
    }
    return {
      target: new THREE.Vector3(...center),
      from: new THREE.Vector3(...from).normalize(),
      distance: tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))),
    }
  }

  private look({ target, from, distance }: View) {
    this.controls.target.copy(target)
    this.camera.position.copy(target).addScaledVector(from, distance)
    this.camera.lookAt(target)
  }

  private go(to: View) {
    if (still()) return this.look(to)
    const from = this.camera.position.clone().sub(this.controls.target)
    const distance = from.length()
    this.move = { from: { target: this.controls.target.clone(), from: from.normalize(), distance }, to, time: 0 }
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (!clientWidth || !clientHeight) return
    this.renderer.setSize(clientWidth, clientHeight, false)
    this.dirty = true // setting the size clears the canvas
    this.camera.aspect = clientWidth / clientHeight
    this.camera.updateProjectionMatrix()
    const header = this.loaded?.skin.clip.header
    if (header) {
      this.home = this.view(this.loaded.camera)
      const guide = this.mistake && header.guides?.[this.mistake.region]
      this.move = null
      this.look(guide ? this.view(guide) : this.home)
    }
    this.wake()
  }

  private pick(event: PointerEvent) {
    if (!this.loaded || !this.options.onMuscle) return
    const box = this.canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
      this.camera,
    )
    const { points, triangles, clip } = this.loaded.skin
    const [a, b, c, hit] = [0, 0, 0, 0].map(() => new THREE.Vector3())
    let nearest = Infinity
    let muscle = 0
    let start = 0
    clip.header.counts.forEach((size, group) => {
      for (let i = start; i < start + size; i += 3) {
        a.fromArray(points, 3 * triangles[i])
        b.fromArray(points, 3 * triangles[i + 1])
        c.fromArray(points, 3 * triangles[i + 2])
        if (!ray.ray.intersectTriangle(a, b, c, false, hit)) continue
        const distance = hit.distanceTo(ray.ray.origin)
        if (distance < nearest) {
          nearest = distance
          muscle = group
        }
      }
      start += size
    })
    this.options.onMuscle(muscle)
  }
}

function release(root: THREE.Object3D) {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    object.geometry.dispose()
    if (object instanceof THREE.InstancedMesh) object.dispose()
    for (const material of [object.material].flat() as THREE.Material[]) {
      if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose()
      material.dispose()
    }
  })
}

/** The machines come in bluish greys. Next to the plaster figure and the cream screens they are warmer (added by WE GO GYM). */
function warm(color: THREE.ColorRepresentation) {
  const c = new THREE.Color(color)
  if (c.getHex() === 0x6f93b8) return c.set(0xb7a688) // the blue mat of the floor exercises
  const [r, g, b] = [(c.getHex() >> 16) & 255, (c.getHex() >> 8) & 255, c.getHex() & 255]
  if (b < r || Math.max(r, g, b) - Math.min(r, g, b) > 70) return c
  const grey = (0.3 * r + 0.59 * g + 0.11 * b) / 255
  return c.setRGB(Math.min(1, grey * 1.04), grey, grey * 0.92, THREE.SRGBColorSpace)
}

function equipment(asset: Asset<Header>) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(asset.floats('positions'), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(asset.floats('normals'), 3))
  geometry.setIndex(new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1))
  let start = 0
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i], i)
    start += asset.header.counts[i]
    return new THREE.MeshStandardMaterial({ color: warm(color), roughness: 0.6, side: THREE.DoubleSide })
  })
  return new THREE.Mesh(geometry, materials)
}

/** Benches, bands and machines are made of cylinders, boxes and balls. */
function primitive([shape, width, depth, color]: number[]) {
  const geometry =
    shape === 0 ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24) : shape === 1 ? new THREE.BoxGeometry() : new THREE.SphereGeometry(0.5, 24, 16)
  const roughness = STEEL.includes(color) ? 0.35 : 0.72
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: warm(color), roughness }))
  mesh.scale.set(width, 1, depth)
  return mesh
}

const up = new THREE.Vector3(0, 1, 0)
const head = new THREE.Vector3()
const tail = new THREE.Vector3()

function stretch(mesh: THREE.Mesh, ends: ArrayLike<number>, at: number) {
  tail.set(ends[at], ends[at + 1], ends[at + 2])
  head.set(ends[at + 3], ends[at + 4], ends[at + 5])
  const length = tail.distanceTo(head)
  mesh.visible = length > 0.0001
  if (!mesh.visible) return
  mesh.position.lerpVectors(tail, head, 0.5)
  mesh.scale.y = length
  mesh.quaternion.setFromUnitVectors(up, head.sub(tail).divideScalar(length))
}

function place(mesh: THREE.Mesh, at: ArrayLike<number>, i: number) {
  mesh.position.set(at[i], at[i + 1], at[i + 2])
  mesh.quaternion.set(at[i + 3], at[i + 4], at[i + 5], at[i + 6]).normalize()
}

function floor(spots: [number, number, number, number][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  for (const [x, z, radius, opacity] of spots) {
    const [cx, cy, r] = [(x + 1.25) * 204.8, (z + 1.25) * 204.8, radius * 204.8]
    const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    fade.addColorStop(0, `rgba(0, 0, 0, ${opacity})`)
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, 512, 512)
  }
  const map = new THREE.CanvasTexture(canvas)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
