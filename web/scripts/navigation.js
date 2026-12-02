(() => {
  const menus = [...document.querySelectorAll('.projects-menu')];
  const hover = matchMedia('(hover: hover) and (pointer: fine)');
  menus.forEach(menu => {
    menu.addEventListener('pointerenter', event => {
      if (hover.matches && event.pointerType === 'mouse') menu.open = true;
    });
    menu.addEventListener('pointerleave', event => {
      if (hover.matches && event.pointerType === 'mouse') menu.open = false;
    });
    menu.querySelector('summary').addEventListener('click', event => {
      // Hover already opened the menu; do not let the same mouse click close it.
      if (hover.matches && event.detail > 0) { event.preventDefault(); menu.open = true; }
    });
  });
  document.addEventListener('click', event => {
    menus.forEach(menu => { if (!menu.contains(event.target)) menu.open = false; });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    menus.forEach(menu => {
      if (menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
    });
  });
})();
