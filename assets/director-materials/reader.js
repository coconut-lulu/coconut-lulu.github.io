'use strict';
(() => {
  if (location.protocol === 'file:') {
    document.querySelectorAll('[data-home-link]').forEach(link => {
      link.href = '../../../coco.html#director-showcase';
    });
  }
  const toc = document.querySelector('.reader-toc');
  const mobile = matchMedia('(max-width:700px)');
  const update = () => { if (toc) toc.open = !mobile.matches; };
  update();
  mobile.addEventListener('change', update);
})();
