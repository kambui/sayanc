(() => {
  'use strict';
  const frame = document.querySelector('.hero-portrait');
  if (!frame) return;
  const enabled = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const reset = () => {
    frame.style.removeProperty('--portrait-x');
    frame.style.removeProperty('--portrait-y');
  };
  frame.addEventListener('pointermove', (event) => {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    const rect = frame.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1));
    const y = Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1));
    // Movement remains within the enlarged photograph so no empty edges appear.
    frame.style.setProperty('--portrait-x', `${x * rect.width * 0.025}px`);
    frame.style.setProperty('--portrait-y', `${y * rect.height * 0.025}px`);
  });
  frame.addEventListener('pointerleave', reset);
  frame.addEventListener('pointercancel', reset);
  window.addEventListener('blur', reset);
  enabled.addEventListener('change', reset);
})();
