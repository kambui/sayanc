(() => {
  const phone = document.querySelector('.contact-phone');
  if (!phone) return;
  const output = document.querySelector('.phone-number');
  const valid = ['9674232927', '412972286'];
  let digits = '', timer, finished = false, generation = 0;
  const sounds = {};
  for (const name of ['tap', 'right', 'wrong']) {
    sounds[name] = new Audio('audio/phone/' + name + '.mp3');
    sounds[name].preload = 'auto';
  }
  function play(name) {
    const audio = sounds[name]; audio.pause(); audio.currentTime = 0;
    audio.play().catch(() => {});
  }
  function stopResult() { for (const name of ['right', 'wrong']) { sounds[name].pause(); sounds[name].currentTime = 0; } }
  function check() {
    const turn = generation;
    timer = setTimeout(() => {
      if (turn !== generation) return;
      play(valid.includes(digits) ? 'right' : 'wrong'); finished = true;
    }, 1000);
  }
  phone.querySelectorAll('.phone-key').forEach(button => {
    button.addEventListener('click', () => {
      clearTimeout(timer); generation++; stopResult(); play('tap');
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        button.getAnimations().forEach(animation => animation.cancel());
        button.animate([{transform:'scale(1)'},{transform:'scale(.88)',offset:.35},{transform:'scale(1.08)',offset:.7},{transform:'scale(1)'}],{duration:240,easing:'ease-out'});
      }
      const digit = button.dataset.digit;
      if (digit === '*') { digits = ''; finished = false; output.textContent = 'Dial either phone number'; return; }
      if (finished) { digits = ''; finished = false; }
      if (digit === '#') { check(); return; }
      digits = (digits + digit).slice(-10); output.textContent = digits;
      if (valid.includes(digits) || !valid.some(number => number.startsWith(digits))) check();
    });
  });
})();
