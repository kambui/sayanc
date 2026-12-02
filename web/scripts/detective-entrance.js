(() => {
  const entrance = document.querySelector('.theatre-entrance');
  const header = document.querySelector('.masthead');
  const measure = () => document.documentElement.style.setProperty('--detective-header-height', `${header.getBoundingClientRect().height}px`);
  measure();
  new ResizeObserver(measure).observe(header);
  if (!entrance) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const button = entrance.querySelector('.unveil-button');
  let ready = false, requested = false, finished = false;
  const sync = () => entrance.classList.toggle('is-playing', ready && requested && !document.hidden);
  const finish = () => {
    finished = true;
    document.documentElement.classList.remove('curtain-waiting');
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', sync);
    entrance.remove();
  };
  const unveil = () => {
    if (requested || finished) return;
    requested = true;
    button.hidden = true;
    if (reduced.matches) finish(); else sync();
  };
  const onKey = event => {
    if (event.key === 'Tab' || event.ctrlKey || event.altKey || event.metaKey || ['Shift','Control','Alt','Meta'].includes(event.key)) return;
    if (header.contains(event.target)) return;
    event.preventDefault();
    unveil();
  };
  document.documentElement.classList.add('curtain-waiting');
  entrance.addEventListener('click', unveil);
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { if (requested && reduced.matches) finish(); });
  const texture = new Image();
  texture.src = 'images/detective/yellow-velvet.webp';
  Promise.race([texture.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 2500))])
    .then(() => { ready = true; if (!finished) sync(); });
  entrance.addEventListener('animationend', event => {
    if (event.animationName === 'entrance-finish') finish();
  });
})();
