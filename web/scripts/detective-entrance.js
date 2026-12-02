(() => {
  const entrance = document.querySelector('.theatre-entrance');
  if (!entrance) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) { entrance.remove(); return; }
  let ready = false;
  const sync = () => entrance.classList.toggle('is-playing', ready && !document.hidden);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { if (reduced.matches) entrance.remove(); });
  const texture = new Image();
  texture.src = 'images/detective/yellow-velvet.webp';
  // Never wait on the photo gallery or let a failed texture hold the page closed.
  Promise.race([texture.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 2500))])
    .then(() => { ready = true; sync(); });
  entrance.addEventListener('animationend', event => {
    if (event.animationName === 'entrance-finish') {
      document.removeEventListener('visibilitychange', sync);
      entrance.remove();
    }
  });
})();
