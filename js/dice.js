// dice.js
// Pairs with the .dice-cube markup/CSS in index.html + style.css.
// Each face's static CSS transform positions it on the cube; BASE_ROTATION
// below is the inverse of that static transform, so applying it to the
// cube brings that face to the front. Opposite faces sum to 7 (real die).

export function rollDie() {
  return 1 + Math.floor(Math.random() * 6);
}

const BASE_ROTATION = {
  1: { rx: 0, ry: 0 },
  2: { rx: -90, ry: 0 },
  3: { rx: 0, ry: -90 },
  4: { rx: 0, ry: 90 },
  5: { rx: 90, ry: 0 },
  6: { rx: 0, ry: 180 },
};

let spinCount = 0;

export function animateDiceTo(cubeEl, value, { onDone } = {}) {
  try {
    spinCount += 1;
    const base = BASE_ROTATION[value];
    if (!base) throw new Error(`invalid die value ${value}`);
    const rx = 360 * spinCount + base.rx;
    const ry = 360 * spinCount + base.ry;
    cubeEl.style.transition = 'transform 0.75s cubic-bezier(.22,1.4,.36,1)';
    cubeEl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
    const handler = () => {
      cubeEl.removeEventListener('transitionend', handler);
      if (onDone) onDone();
    };
    cubeEl.addEventListener('transitionend', handler);
  } catch (err) {
    console.error('[Ludo] animateDiceTo failed', err);
    if (onDone) onDone();
  }
}

export function resetDiceVisual(cubeEl) {
  spinCount = 0;
  cubeEl.style.transition = 'none';
  cubeEl.style.transform = 'rotateX(0deg) rotateY(0deg)';
}
