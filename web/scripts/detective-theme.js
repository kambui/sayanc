(() => {
  'use strict';
  const host = document.querySelector('.theme-pull');
  if (!host) return;
  const button = host.querySelector('button'), canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d'), root = document.documentElement;
  const slot = document.querySelector('.theme-pull-slot');
  document.body.appendChild(host);
  function placeChain() {
    const mobile = matchMedia('(max-width:991px)').matches;
    const rect = (mobile ? document.querySelector('.masthead') : slot).getBoundingClientRect();
    host.style.left = ((mobile ? rect.right - 44 : rect.left) + window.scrollX) + 'px';
    host.style.top = ((mobile ? rect.bottom - 100 : rect.top) + window.scrollY) + 'px';
  }
  new ResizeObserver(placeChain).observe(document.querySelector('.masthead'));
  window.addEventListener('resize', placeChain);
  placeChain();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const texture = new Image();
  texture.src = 'images/detective/pull-chain.png';
  let loaded = false, frame = 0, last = 0, quiet = 0, remaining = 240;
  let returning = null;
  let drag = null, target = {x: 90, y: 226};
  const count = 25, length = 9;
  const nodes = Array.from({length: count}, (_, i) => ({x: 90, y: 10 + i * length, px: 90, py: 10 + i * length}));
  function setTheme(dark) {
    root.dataset.detectiveTheme = dark ? 'dark' : 'light';
    button.setAttribute('aria-pressed', String(dark));
    button.setAttribute('aria-label', `Pull down to switch to ${dark ? 'light' : 'dark'} theme`);
    try { sessionStorage.setItem('detective-theme', dark ? 'dark' : 'light'); } catch (_) {}
  }
  function toggle() { setTheme(root.dataset.detectiveTheme !== 'dark'); }
  setTheme(false);
  window.addEventListener('pagehide', () => setTheme(false));
  window.addEventListener('pageshow', event => { if (event.persisted) setTheme(false); });
  function render() {
    ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, 180, 420);
    ctx.strokeStyle = '#74603b'; ctx.lineWidth = 1.3; ctx.beginPath();
    nodes.forEach((n, i) => i ? ctx.lineTo(n.x, n.y) : ctx.moveTo(n.x, n.y)); ctx.stroke();
    for (const n of nodes) {
      if (loaded) ctx.drawImage(texture, 528, 58, 29, 28, n.x - 4, n.y - 4, 8, 8);
      else { ctx.fillStyle = '#a38a51'; ctx.beginPath(); ctx.arc(n.x, n.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
    }
    const end = nodes[count - 1], previous = nodes[count - 2];
    ctx.save(); ctx.translate(end.x, end.y); ctx.rotate(Math.atan2(end.y - previous.y, end.x - previous.x) - Math.PI / 2);
    if (loaded) ctx.drawImage(texture, 500, 1296, 85, 153, -12, 0, 24, 43);
    else { ctx.fillStyle = '#a38a51'; ctx.fillRect(-10, 0, 20, 40); }
    ctx.restore();
    if (loaded) ctx.drawImage(texture, 471, 0, 141, 35, 72, 0, 36, 9);
    button.style.transform = `translate(${end.x - 90}px, ${end.y - 226}px)`;
  }
  function step(time) {
    frame = 0;
    if (returning && !drag) {
      const progress = Math.min(1, (time - returning.start) / 650);
      const ease = 1 - Math.pow(1 - progress, 3);
      nodes.forEach((n, i) => {
        n.x = n.px = returning.nodes[i].x + (90 - returning.nodes[i].x) * ease;
        n.y = n.py = returning.nodes[i].y + (10 + i * length - returning.nodes[i].y) * ease;
      });
      render();
      if (progress < 1 && !document.hidden) frame = requestAnimationFrame(step);
      else { returning = null; last = 0; }
      return;
    }
    const dt = Math.min((time - (last || time - 16.67)) / 16.67, 1.5); last = time;
    let energy = 0;
    for (let i = 1; i < count; i++) {
      const n = nodes[i], vx = (n.x - n.px) * .94, vy = (n.y - n.py) * .94;
      n.px = n.x; n.py = n.y; n.x += vx * dt; n.y += vy * dt + .3 * dt * dt;
      energy += Math.abs(vx) + Math.abs(vy);
    }
    // Extra segment length represents the switch's short spring travel while pulled.
    const stretch = drag ? Math.max(0, target.y - 226) / (count - 1) : 0;
    for (let pass = 0; pass < 10; pass++) {
      nodes[0].x = 90; nodes[0].y = 10;
      if (drag) Object.assign(nodes[count - 1], target);
      for (let i = 1; i < count; i++) {
        const a = nodes[i - 1], b = nodes[i], dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1, correction = (dist - length - stretch) / dist;
        if (i === 1) { b.x -= dx * correction; b.y -= dy * correction; }
        else { a.x += dx * correction * .5; a.y += dy * correction * .5; b.x -= dx * correction * .5; b.y -= dy * correction * .5; }
      }
    }
    render(); quiet = energy < .12 && !drag ? quiet + 1 : 0;
    if (quiet < 25 && (drag || --remaining > 0) && !document.hidden) frame = requestAnimationFrame(step); else { last = 0; if (!drag) reset(); }
  }
  function wake() { quiet = 0; remaining = 240; if (!frame && !document.hidden) frame = requestAnimationFrame(step); }
  function reset() { nodes.forEach((n, i) => Object.assign(n, {x:90, px:90, y:10+i*length, py:10+i*length})); render(); }
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    returning = null;
    event.preventDefault(); button.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, x: event.clientX, y: event.clientY, pull: 0};
    target = {x: nodes[count-1].x, y: nodes[count-1].y}; host.classList.add('dragging'); wake();
  });
  button.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dy = Math.max(0, Math.min(75, event.clientY - drag.y));
    target = {x: 90 + Math.max(-60, Math.min(60, event.clientX - drag.x)), y: 226 + dy};
    drag.pull = dy;
    if (reduced.matches) { nodes[count-1].x = target.x; nodes[count-1].y = target.y; render(); } else wake();
  });
  function release(event, cancelled = false) {
    if (!drag || event.pointerId !== drag.id) return;
    const activate = !cancelled && drag.pull >= 28;
    drag = null; host.classList.remove('dragging');
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    if (activate) toggle();
    if (reduced.matches) reset();
    else {
      returning = {start: performance.now(), nodes: nodes.map(n => ({x:n.x, y:n.y}))};
      wake();
    }
  }
  button.addEventListener('pointerup', event => release(event));
  button.addEventListener('pointercancel', event => release(event, true));
  button.addEventListener('lostpointercapture', event => release(event, true));
  button.addEventListener('click', event => { if (event.detail === 0) toggle(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; drag = null; host.classList.remove('dragging'); }
    else if (!reduced.matches) wake(); else reset();
  });
  texture.onload = () => { loaded = true; render(); };
  texture.onerror = render;
  render();
})();
