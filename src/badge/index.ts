/**
 * Le badge d'un grade, en 3D, qu'on fait tourner sans fin autour de son axe vertical.
 * La géométrie vient de scripts/build-badges.mjs (public/badges/<muscle>.bin) ; la lumière reprend le studio des images fixes.
 */
import * as THREE from 'three';
import { Spin } from './spin';

export interface Frame {
  /** Carré de l'image fixe : centre et demi-côté, en tangentes vues de l'œil. */
  u: number;
  w: number;
  half: number;
  /** Place que prend le badge en tournant. */
  reach: number;
  top: number;
  bottom: number;
}
interface Paint { color: string; metal: number; rough: number; coat: number; irid: number; glow: number }
interface Part { mat: string; on: number[]; orbit: boolean; at: number; verts: number; index: number }
interface Tier { steps: Record<string, Frame>; materials: Record<string, Paint>; parts: Part[] }
export interface Badges { span: number; eye: number; tiers: Tier[]; data: ArrayBuffer; start: number }

const MAGIC = 0x42474757; // « WGGB »

export function readBadges(data: ArrayBuffer): Badges {
  const view = new DataView(data);
  if (data.byteLength < 8 || view.getUint32(0, true) !== MAGIC) throw new Error('not a badge file');
  const size = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, size))) as Omit<Badges, 'data' | 'start'>;
  return { ...head, data, start: 8 + size };
}

export const tierOf = (b: Badges, step: number): Tier => b.tiers.find((t) => String(step) in t.steps)!;

/** Une pièce : positions et ombre des creux sur 16 bits, normales sur 8. */
export function partGeometry(b: Badges, p: Part): THREE.BufferGeometry {
  const at = b.start + p.at;
  const g = new THREE.BufferGeometry();
  const place = new THREE.InterleavedBuffer(new Int16Array(b.data, at, p.verts * 4), 4);
  g.setAttribute('position', new THREE.InterleavedBufferAttribute(place, 3, 0, true));
  g.setAttribute('shade', new THREE.InterleavedBufferAttribute(place, 1, 3, true));
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(b.data, at + p.verts * 8, p.verts * 4), 4), 3, 0, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.data, at + p.verts * 12, p.index), 1));
  return g;
}

function paint(m: Paint): THREE.MeshPhysicalMaterial {
  const color = new THREE.Color(`#${m.color}`);
  const mat = new THREE.MeshPhysicalMaterial({
    color, metalness: m.metal, roughness: m.rough, clearcoat: m.coat, clearcoatRoughness: 0.06,
    iridescence: m.irid > 0 ? 1 : 0, iridescenceThicknessMaximum: m.irid,
    emissive: m.glow > 0 ? color : 0x000000, emissiveIntensity: m.glow, side: THREE.DoubleSide,
  });
  // les creux, calculés d'avance, assombrissent la lumière du studio
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute float shade;\nvarying float vShade;\n#include <common>').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShade = shade;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'varying float vShade;\n#include <common>').replace('#include <aomap_fragment>', `
      float hollow = clamp(vShade, 0.0, 1.0);
      reflectedLight.indirectDiffuse *= hollow;
      reflectedLight.indirectSpecular *= mix(hollow, 1.0, 0.12);
      #ifdef USE_CLEARCOAT
        clearcoatSpecularIndirect *= hollow;
      #endif`);
  };
  return mat;
}

/** Le studio, vu seulement dans les reflets : un fond et six panneaux. */
function studio(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.4, 0.395, 0.43);
  for (const [x, y, z, w, h, light, tint] of [
    [-4, 5, 5, 2.2, 3.5, 32.2, 0xffffff], [5, 1.5, 3.5, 1, 5, 21.6, 0xeef1ff], [0, 6, 1, 5, 1.2, 15.9, 0xffffff], [-3, -3, -3, 3, 3, 5.7, 0xe1daff], [3.5, -3, 6, 3, 1, 9.5, 0xffffff], [1.5, 1.5, 9, 6, 3, 2.4, 0xfffaf0],
  ] as const) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(light), side: THREE.DoubleSide }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  }
  return scene;
}

export class BadgeSpinner {
  private readonly spin = new Spin();
  private raf = 0;
  private last = 0;
  private step = -1;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly body = new THREE.Group();
  private readonly ring = new THREE.Group();

  /** `onTurn` : appelé à chaque image dessinée. */
  constructor(readonly canvas: HTMLCanvasElement, private readonly badges: Badges, private readonly onTurn: (angle: number) => void = () => {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.setPixelRatio(Math.min(2.5, devicePixelRatio));
    const maker = new THREE.PMREMGenerator(this.renderer);
    const set = studio();
    this.scene.environment = maker.fromScene(set, 0, 0.1, 100).texture;
    set.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); } });
    maker.dispose();
    this.camera.position.z = badges.eye;
    this.scene.add(this.body, this.ring);
  }

  frame(step: number): Frame {
    return tierOf(this.badges, step).steps[String(step)]!;
  }

  /** Montre une marche, tournée de `angle`. La toile fait `width` × `height` pixels CSS et couvre tout ce que le badge balaie. */
  show(step: number, width: number, height: number, angle = 0): void {
    this.spin.grab();
    this.spin.release(0);
    this.spin.angle = angle;
    if (step !== this.step) {
      this.clear();
      const tier = tierOf(this.badges, step);
      const paints = new Map<string, THREE.MeshPhysicalMaterial>();
      for (const p of tier.parts) {
        if (!p.on.includes(step)) continue;
        if (!paints.has(p.mat)) paints.set(p.mat, paint(tier.materials[p.mat]!));
        const mesh = new THREE.Mesh(partGeometry(this.badges, p), paints.get(p.mat)!);
        mesh.scale.setScalar(this.badges.span);
        mesh.frustumCulled = false;
        (p.orbit ? this.ring : this.body).add(mesh);
      }
      this.step = step;
    }
    const f = this.frame(step);
    this.renderer.setSize(width, height, false);
    const near = 1;
    this.camera.projectionMatrix.makePerspective(-f.reach * near, f.reach * near, f.top * near, -f.bottom * near, near, 40, this.camera.coordinateSystem);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.draw();
  }

  /** Un tour complet qui s'arrête de face. */
  twirl(): void {
    this.spin.twirl();
    this.wake();
  }

  grab(): void {
    this.spin.grab();
  }

  turn(by: number): void {
    this.spin.turn(by);
    this.wake();
  }

  /** Lâché avec un élan, en radians par seconde. */
  release(speed: number): void {
    this.spin.release(speed);
    this.wake();
  }

  private readonly tick = (now: number): void => {
    this.raf = 0;
    this.spin.advance(Math.min(0.05, this.last ? (now - this.last) / 1000 : 1 / 60));
    this.last = now;
    this.draw();
    if (this.spin.moving) this.raf = requestAnimationFrame(this.tick);
    else this.last = 0;
  };

  private wake(): void {
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  private draw(): void {
    this.body.rotation.y = this.spin.angle;
    this.ring.rotation.y = this.spin.angle * 1.6; // les gemmes vont plus vite que le badge
    this.renderer.render(this.scene, this.camera);
    this.onTurn(this.spin.angle);
  }

  private clear(): void {
    for (const group of [this.body, this.ring]) {
      for (const o of group.children) {
        const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      group.clear();
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.clear();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    // le navigateur ne garde que quelques contextes : on rend celui-ci tout de suite
    if (!this.canvas.isConnected) this.renderer.forceContextLoss();
  }
}
