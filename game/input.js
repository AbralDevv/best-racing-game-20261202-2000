// Unified keyboard and mouse driver controls, hotkeys, and canvas pointer steering.

export function createInputController(canvas, onHotkey) {
  const keys = new Set();
  const pointer = {
    active: false,
    steer: 0,
    throttle: 0,
    brake: 0,
  };

  function onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    const fresh = !keys.has(code);
    keys.add(code);
    if (fresh && onHotkey) {
      onHotkey(code, e);
    }
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function onBlur() {
    keys.clear();
    pointer.active = false;
    pointer.steer = 0;
    pointer.throttle = 0;
    pointer.brake = 0;
  }

  function updatePointer(e) {
    if (!pointer.active) return;
    const rect = canvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    pointer.steer = Math.max(-1, Math.min(1, nx * 1.45));
    pointer.brake = ny > 0.78 ? 0.85 : 0;
    pointer.throttle = ny > 0.78 ? 0.1 : 1.0;
  }

  function onPointerDown(e) {
    if (e.button === 2) {
      pointer.active = true;
      pointer.brake = 1.0;
      pointer.throttle = 0;
      return;
    }
    pointer.active = true;
    updatePointer(e);
  }

  function onPointerMove(e) {
    if (pointer.active) updatePointer(e);
  }

  function onPointerUp() {
    pointer.active = false;
    pointer.steer = 0;
    pointer.throttle = 0;
    pointer.brake = 0;
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    keys,
    pointer,
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    },
  };
}

export function readDriverInput(controller) {
  const k = controller.keys;
  const left = k.has('ArrowLeft') || k.has('KeyA');
  const right = k.has('ArrowRight') || k.has('KeyD');
  const gas = k.has('ArrowUp') || k.has('KeyW');
  const brakeKey = k.has('ArrowDown') || k.has('KeyS');
  const handbrake = k.has('Space');

  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let throttle = gas ? 1 : 0;
  let brake = brakeKey ? 1 : 0;

  if (controller.pointer.active && steer === 0 && throttle === 0 && brake === 0) {
    steer = controller.pointer.steer;
    throttle = controller.pointer.throttle;
    brake = controller.pointer.brake;
  }

  return { steer, throttle, brake, handbrake };
}
