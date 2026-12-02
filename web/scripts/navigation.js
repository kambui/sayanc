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

// One accessible mobile menu on every portfolio page.
(() => {
 const header=document.querySelector('#header-nav > .container, .header-inner, .masthead');
 const panel=document.querySelector('#navbarSupportedContent, .header-inner nav, .masthead .header-links');
 if(!header || !panel)return;
 header.classList.add('mobile-header');panel.classList.add('mobile-menu');panel.id='site-mobile-menu';
 let toggle=header.querySelector('.navbar-toggler');
 if(!toggle){toggle=document.createElement('button');header.insertBefore(toggle,panel);}
 toggle.removeAttribute('data-bs-toggle');toggle.removeAttribute('data-bs-target');
 toggle.className='mobile-menu-toggle';toggle.type='button';toggle.innerHTML='<span></span><span></span><span></span>';
 toggle.setAttribute('aria-label','Open navigation');toggle.setAttribute('aria-controls',panel.id);toggle.setAttribute('aria-expanded','false');
 const media=matchMedia('(max-width:991px)');
 function close(){header.classList.remove('menu-open');toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-label','Open navigation');}
 toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';header.classList.toggle('menu-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');});
 document.addEventListener('keydown',e=>{if(e.key==='Escape' && header.classList.contains('menu-open')){close();toggle.focus();}});
 document.addEventListener('click',e=>{if(!header.contains(e.target))close();});
 panel.addEventListener('click',e=>{if(e.target.closest('a'))close();});media.addEventListener('change',close);
 if(document.querySelector('.theme-pull')) {
  const theme=document.createElement('button');theme.type='button';theme.className='mobile-theme-toggle';
  const refresh=()=>{theme.textContent=document.documentElement.dataset.detectiveTheme==='dark'?'Switch to light theme':'Switch to dark theme';};
  theme.addEventListener('click',()=>{document.querySelector('.pull-handle').click();refresh();});panel.appendChild(theme);refresh();
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-detective-theme']});
 }
})();
