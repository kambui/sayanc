(() => {
  'use strict';
  const frame = document.querySelector('.hero-portrait');
  if (!frame) return;
  const enabled = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const layers = [...frame.querySelectorAll('.portrait-layer')];
  Promise.all(layers.map(image => image.decode())).then(() => {
    if (layers.length === 2) frame.classList.add('layers-ready');
  }).catch(() => {}); // Keep the original portrait if either layer cannot load.
  const reset = () => {
    for (const layer of ['subject', 'background']) {
      for (const axis of ['x', 'y']) frame.style.removeProperty(`--${layer}-${axis}`);
    }
  };
  frame.addEventListener('pointermove', (event) => {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    const rect = frame.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    // Background travels four times farther than the subject; overscan covers edges.
    for (const [layer, distance] of [['subject', 0.008], ['background', 0.032]]) {
      frame.style.setProperty(`--${layer}-x`, `${x * rect.width * distance}px`);
      frame.style.setProperty(`--${layer}-y`, `${y * rect.height * distance}px`);
    }
  });
  frame.addEventListener('pointerleave', reset);
  frame.addEventListener('pointercancel', reset);
  window.addEventListener('blur', reset);
  enabled.addEventListener('change', reset);
})();
