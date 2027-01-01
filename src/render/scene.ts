import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { R, N, PAD_R, DUST_MAX, MAX_BOTS } from '../game/config';
import { State, radius } from '../game/state';
import { flags, sweepPoint } from '../game/sim';

export interface DrawOpts {
  sweeping: boolean;
  moving: boolean;
  showRing: boolean;
}

export interface View {
  canvas: HTMLCanvasElement;
  resize(): void;
  draw(s: State, dt: number, o: DrawOpts): void;
  snapCamera(s: State): void;
}

const MODEL_URL = `${import.meta.env.BASE_URL}models/astronaut.glb`;
const CLEAN = [72, 74, 82];
const DUST = [196, 192, 184];

function buildPlaceholder(): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.7, 4, 12), white);
  body.position.y = 0.85;
  g.add(body);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), white);
  helmet.position.y = 1.55;
  g.add(helmet);
  const visor = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.2, metalness: 0.6 }),
  );
  visor.scale.set(1, 0.9, 0.6);
  visor.position.set(0, 1.57, 0.2);
  g.add(visor);
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.6, 0.25),
    new THREE.MeshStandardMaterial({ color: 0x8a8f99, roughness: 0.8 }),
  );
  pack.position.set(0, 1.0, -0.38);
  g.add(pack);
  return g;
}

function buildShuttle(): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x555b66, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.0, 3.4, 32), white);
  body.position.y = 2.3;
  g.add(body);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 32), red);
  nose.position.y = 5.1;
  g.add(nose);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.4, 0.25), dark);
    leg.position.set(Math.cos(a) * 1.9, 0.7, Math.sin(a) * 1.9);
    g.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.1, 16), dark);
    foot.position.set(Math.cos(a) * 1.9, 0.05, Math.sin(a) * 1.9);
    g.add(foot);
  }
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.7, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x66ccff, emissive: 0x2a88cc, emissiveIntensity: 0.8 }),
  );
  door.position.set(0, 1.6, 1.9);
  g.add(door);
  return g;
}

export function createView(host: HTMLElement): View {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020308);

  const camera = new THREE.PerspectiveCamera(50, 1.7, 0.1, 1000);
  const camOff = new THREE.Vector3(0, 8.5, 9.5);

  scene.add(new THREE.AmbientLight(0xffffff, 0.45));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-50, 35, 25);
  scene.add(sun);

  const starPos = new Float32Array(1200 * 3);
  for (let i = 0; i < 1200; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const q = Math.sqrt(1 - u * u);
    starPos[i * 3] = Math.cos(a) * q * 400;
    starPos[i * 3 + 1] = Math.abs(u) * 400 + 20;
    starPos[i * 3 + 2] = Math.sin(a) * q * 400;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false }),
    ),
  );
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(14, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x2a6fd6 }),
  );
  earth.position.set(-200, 120, -280);
  scene.add(earth);

  const data = new Uint8Array(N * N * 4);
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const groundGeo = new THREE.CircleGeometry(R, 128);
  groundGeo.rotateX(-Math.PI / 2);
  scene.add(new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })));

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R * 0.96, 4, 96),
    new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 1 }),
  );
  base.position.y = -2.02;
  scene.add(base);

  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(PAD_R, 64),
    new THREE.MeshStandardMaterial({ color: 0x454b55, roughness: 0.9 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.03;
  scene.add(pad);
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(PAD_R - 0.3, PAD_R, 64),
    new THREE.MeshBasicMaterial({ color: 0xffd24a }),
  );
  padRing.rotation.x = -Math.PI / 2;
  padRing.position.y = 0.04;
  scene.add(padRing);

  scene.add(buildShuttle());

  const heroRoot = new THREE.Group();
  scene.add(heroRoot);
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35 }),
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.05;
  heroRoot.add(blob);
  const placeholder = buildPlaceholder();
  heroRoot.add(placeholder);

  let mixer: THREE.AnimationMixer | null = null;
  const actions: Record<string, THREE.AnimationAction> = {};
  let current: THREE.AnimationAction | null = null;

  function play(name: string): void {
    const next = actions[name] ?? actions.idle;
    if (!next || next === current) return;
    next.reset().fadeIn(0.2).play();
    if (current) current.fadeOut(0.2);
    current = next;
  }

  new GLTFLoader().load(
    MODEL_URL,
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = new THREE.Vector3();
      box.getSize(size);
      model.scale.multiplyScalar(size.y > 0 ? 1.8 / size.y : 1);
      box.setFromObject(model);
      const c = new THREE.Vector3();
      box.getCenter(c);
      model.position.x -= c.x;
      model.position.z -= c.z;
      model.position.y -= box.min.y;
      heroRoot.remove(placeholder);
      heroRoot.add(model);
      if (gltf.animations.length > 0) {
        mixer = new THREE.AnimationMixer(model);
        for (const clip of gltf.animations) {
          const n = clip.name.toLowerCase();
          const key = n.includes('idle') ? 'idle' : n.includes('walk') ? 'walk' : n.includes('run') ? 'run' : '';
          if (key && !actions[key]) actions[key] = mixer.clipAction(clip);
        }
        if (!actions.idle) actions.idle = mixer.clipAction(gltf.animations[0]);
        play('idle');
      }
    },
    undefined,
    () => {
      /* модель не найдена: остаётся заглушка */
    },
  );

  const botMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.8, 0.4, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x44aaff }),
    MAX_BOTS,
  );
  botMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  botMesh.frustumCulled = false;
  botMesh.count = 0;
  scene.add(botMesh);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffaa00,
    side: THREE.DoubleSide,
    transparent: true,
    depthTest: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 10;
  scene.add(ring);

  const dummy = new THREE.Object3D();
  const desired = new THREE.Vector3();
  const look = new THREE.Vector3();
  let clock = 0;

  function resize(): void {
    const w = Math.max(240, Math.min(host.clientWidth, 1100));
    const h = Math.round(w * 0.6);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  function snapCamera(s: State): void {
    camera.position.set(s.hero.x + camOff.x, camOff.y, s.hero.z + camOff.z);
    camera.lookAt(s.hero.x, 1.2, s.hero.z);
  }
  snapCamera({ hero: { x: 0, z: 2, ang: 0 } } as State);

  function refreshDust(s: State): void {
    for (let j = 0; j < N; j++) {
      const row = N - 1 - j;
      for (let i = 0; i < N; i++) {
        const t = s.dust[j * N + i] / DUST_MAX;
        const k = (row * N + i) * 4;
        data[k] = CLEAN[0] + (DUST[0] - CLEAN[0]) * t;
        data[k + 1] = CLEAN[1] + (DUST[1] - CLEAN[1]) * t;
        data[k + 2] = CLEAN[2] + (DUST[2] - CLEAN[2]) * t;
        data[k + 3] = 255;
      }
    }
    tex.needsUpdate = true;
  }

  function draw(s: State, dt: number, o: DrawOpts): void {
    clock += dt;
    if (flags.dirty) {
      refreshDust(s);
      flags.dirty = false;
    }

    heroRoot.position.set(s.hero.x, 0, s.hero.z);
    heroRoot.rotation.y = s.hero.ang;
    heroRoot.visible = s.introDone || s.hero.z > 1.6;
    placeholder.position.y = o.moving ? Math.abs(Math.sin(clock * 10)) * 0.08 : 0;
    if (mixer) {
      play(o.moving ? (actions.walk ? 'walk' : actions.run ? 'run' : 'idle') : 'idle');
      mixer.update(dt);
    }

    const n = Math.min(s.bots.length, MAX_BOTS);
    botMesh.count = n;
    for (let i = 0; i < n; i++) {
      dummy.position.set(s.bots[i].x, 0.3, s.bots[i].z);
      dummy.updateMatrix();
      botMesh.setMatrixAt(i, dummy.matrix);
    }
    botMesh.instanceMatrix.needsUpdate = true;

    ring.visible = o.showRing;
    if (o.showRing) {
      const p = sweepPoint(s);
      ring.position.set(p.x, 0.08, p.z);
      ring.scale.setScalar(radius(s));
      ringMat.opacity = o.sweeping ? 0.95 : 0.35;
    }

    desired.set(s.hero.x + camOff.x, camOff.y, s.hero.z + camOff.z);
    camera.position.lerp(desired, 1 - Math.exp(-6 * dt));
    look.set(s.hero.x, 1.2, s.hero.z);
    camera.lookAt(look);

    renderer.render(scene, camera);
  }

  return { canvas: renderer.domElement, resize, draw, snapCamera };
}
