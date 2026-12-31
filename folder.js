// Opens the folder on the home page. Without JavaScript the folder is simply shown open.
{
  const stage = document.querySelector('.stage');
  const button = stage.querySelector('.toggle');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const set = open => {
    stage.classList.toggle('open', open);
    button.setAttribute('aria-expanded', open);
    button.textContent = open ? 'Close the folder' : 'Open the folder';
    stage.nextElementSibling.textContent = open ? 'Illustrations of things you can ask' : 'Tap the folder to open it';
    if (open) tilt(0, 0);
  };
  const tilt = (x, y) => {
    stage.style.setProperty('--tx', x.toFixed(1));
    stage.style.setProperty('--ty', y.toFixed(1));
  };
  button.hidden = false;
  button.addEventListener('click', () => set(!stage.classList.contains('open')));
  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || still.matches || stage.classList.contains('open')) return;
    const r = stage.getBoundingClientRect();
    tilt(((e.clientX - r.left) / r.width - .5) * 18, -((e.clientY - r.top) / r.height - .5) * 12);
  });
  stage.addEventListener('pointerleave', () => tilt(0, 0));
  set(false);
}
