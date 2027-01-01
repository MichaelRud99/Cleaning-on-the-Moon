import * as THREE from 'three';
import { W, H, MAXDUST, MAX_BOTS } from '../game/config';
import { State, radius } from '../game/state';

export interface GridPoint {
  x: number;
  y: number;
}

export interface View {
  pick(clientX: number, clientY: number): GridPoint | null;
  draw(s: State, cursor: GridPoint | null): void;
  resize(): void;
  canvas: HTMLCanvasElement;
}

export function heightAt(x: number, z: number): number {
  return (
    0.55 * Math.sin(x * 0.32) * Math.cos(z * 0.27) +
    0.35 * Math.sin(x * 0.11 + z * 0.19) +
    0.15 * Math.sin(x * 0.9) * Math.sin(z * 0.8)
  );
}

export function createView(host: HTMLElement): View {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);
  const el = renderer.domElement;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070c);

  const camera = new THREE.PerspectiveCamera(45, 1.6, 0.1, 200);
  camera.position.set(0, 32, 28);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-20, 14, 10);
  scene.add(sun);

  const data = new Uint8Array(W * H * 4);
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const geo = new THREE.PlaneGeometry(W, H, W, H);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  scene.add(terrain);

  const botMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.7, 0.7, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x44aaff }),
    MAX_BOTS,
  );
  botMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  botMesh.frustumCulled = false;
  botMesh.count = 0;
  scene.add(botMesh);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffaa00,
      side: THREE.DoubleSide,
      transparent: true,
      depthTest: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 10;
  ring.visible = false;
  scene.add(ring);

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const dummy = new THREE.Object3D();

  function resize(): void {
    const w = Math.max(200, Math.min(host.clientWidth, 960));
    const h = Math.round(w * 0.62);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  function pick(clientX: number, clientY: number): GridPoint | null {
    const r = el.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(terrain, false)[0];
    if (!hit) return null;
    return { x: hit.point.x + W / 2, y: hit.point.z + H / 2 };
  }

  function draw(s: State, cursor: GridPoint | null): void {
    for (let gy = 0; gy < H; gy++) {
      const row = H - 1 - gy;
      for (let gx = 0; gx < W; gx++) {
        const v = s.grid[gy * W + gx] / MAXDUST;
        const c = (60 + v * 160) | 0;
        const i = (row * W + gx) * 4;
        data[i] = c;
        data[i + 1] = c;
        data[i + 2] = Math.max(0, c - 8);
        data[i + 3] = 255;
      }
    }
    tex.needsUpdate = true;

    const n = Math.min(s.bots.length, MAX_BOTS);
    botMesh.count = n;
    for (let i = 0; i < n; i++) {
      const b = s.bots[i];
      const x = b.x - W / 2;
      const z = b.y - H / 2;
      dummy.position.set(x, heightAt(x, z) + 0.45, z);
      dummy.updateMatrix();
      botMesh.setMatrixAt(i, dummy.matrix);
    }
    botMesh.instanceMatrix.needsUpdate = true;

    if (cursor) {
      const x = cursor.x - W / 2;
      const z = cursor.y - H / 2;
      ring.position.set(x, heightAt(x, z) + 0.1, z);
      ring.scale.setScalar(radius(s));
      ring.visible = true;
    } else {
      ring.visible = false;
    }

    renderer.render(scene, camera);
  }

  return { pick, draw, resize, canvas: el };
}
