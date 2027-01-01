export const input = { mx: 0, mz: 0, sweep: false };

const keys = new Set<string>();
let joyX = 0;
let joyZ = 0;
let mouseSweep = false;
let btnSweep = false;

window.addEventListener('keydown', (e: KeyboardEvent) => {
  keys.add(e.code);
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
window.addEventListener('keyup', (e: KeyboardEvent) => {
  keys.delete(e.code);
});
window.addEventListener('blur', () => keys.clear());

export function initInput(canvas: HTMLCanvasElement): void {
  const joy = document.getElementById('joy') as HTMLDivElement;
  const knob = document.getElementById('knob') as HTMLDivElement;
  const btn = document.getElementById('sweepBtn') as HTMLButtonElement;
  let joyId = -1;

  const upd = (e: PointerEvent): void => {
    const r = joy.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const max = r.width * 0.38;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const l = Math.hypot(dx, dy);
    if (l > max) {
      dx = (dx / l) * max;
      dy = (dy / l) * max;
    }
    joyX = dx / max;
    joyZ = dy / max;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  };
  const end = (): void => {
    joyId = -1;
    joyX = 0;
    joyZ = 0;
    knob.style.transform = 'translate(0px, 0px)';
  };

  joy.addEventListener('pointerdown', (e: PointerEvent) => {
    e.preventDefault();
    joyId = e.pointerId;
    joy.setPointerCapture(e.pointerId);
    upd(e);
  });
  joy.addEventListener('pointermove', (e: PointerEvent) => {
    if (e.pointerId === joyId) upd(e);
  });
  joy.addEventListener('pointerup', (e: PointerEvent) => {
    if (e.pointerId === joyId) end();
  });
  joy.addEventListener('pointercancel', end);

  btn.addEventListener('pointerdown', (e: PointerEvent) => {
    e.preventDefault();
    btnSweep = true;
    btn.setPointerCapture(e.pointerId);
  });
  const btnEnd = (): void => {
    btnSweep = false;
  };
  btn.addEventListener('pointerup', btnEnd);
  btn.addEventListener('pointercancel', btnEnd);

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button === 0) mouseSweep = true;
  });
  window.addEventListener('pointerup', (e: PointerEvent) => {
    if (e.pointerType === 'mouse') mouseSweep = false;
  });
}

export function pollInput(): void {
  let mx = joyX;
  let mz = joyZ;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
  input.mx = Math.max(-1, Math.min(1, mx));
  input.mz = Math.max(-1, Math.min(1, mz));
  input.sweep = keys.has('Space') || mouseSweep || btnSweep;
}
