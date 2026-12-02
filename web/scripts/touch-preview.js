// A deliberate hold previews desktop image effects without opening the link.
(() => {
  const selector = '.portfolio-link-card, .credential, .print, .portrait-sweep, .service-icon-link';
  let active = null;
  let timer;
  let blocked = null;
  let blockedUntil = 0;
  function clear() {
    clearTimeout(timer);
    if (active) { active.element.classList.remove('touch-preview'); active.element.dispatchEvent(new Event('previewend')); }
    active = null;
  }
  document.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' || !event.isPrimary) return;
    clear();
    const element = event.target.closest(selector);
    if (!element) return;
    blocked = null;
    active = { element, id: event.pointerId, x: event.clientX, y: event.clientY, held: false };
    timer = setTimeout(() => {
      if (!active) return;
      active.held = true;
      element.classList.add('touch-preview'); element.dispatchEvent(new Event('previewstart')); 
    }, 350);
  }, { passive: true });
  document.addEventListener('pointermove', event => {
    if (active && event.pointerId === active.id && Math.hypot(event.clientX-active.x,event.clientY-active.y)>12) clear();
  }, { passive: true });
  document.addEventListener('pointerup', event => {
    if (!active || event.pointerId !== active.id) return;
    if (active.held) { blocked = active.element; blockedUntil = Date.now()+700; }
    clear();
  }, { passive: true });
  document.addEventListener('pointercancel', clear, { passive: true });
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  document.addEventListener('contextmenu', event => {
    if (active && active.element.contains(event.target)) event.preventDefault();
  });
  document.addEventListener('click', event => {
    if (blocked && Date.now()<blockedUntil && blocked.contains(event.target)) {
      event.preventDefault(); event.stopImmediatePropagation(); blocked=null;
    }
  }, true);
})();
