(() => {
  const body = document.body;
  const landing = body.classList.contains('landing');
  const mobile = matchMedia('(max-width: 768px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const strip = document.querySelector('main');
  const slides = Array.from(strip.children);
  const menu = document.querySelector('.menu');
  const nav = document.querySelector('nav');
  const previous = document.querySelector('.previous');
  const next = document.querySelector('.next');
  const base = location.pathname;
  const dialog = document.createElement('dialog');
  let current = 0;
  let timer;
  let fade;
  let startX;
  let startY;

  function toggleMenu(open) {
    menu.setAttribute('aria-expanded', open);
    strip.inert = open;
    document.querySelector('.brand').inert = open;
    if (open) nav.querySelector('a').focus({ preventScroll: true });
    else if (mobile.matches) menu.focus({ preventScroll: true });
  }

  menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true');

  function autoplay() {
    clearTimeout(timer);
    if (landing && !reduced.matches && !document.hidden) {
      timer = setTimeout(() => show(current + 1), 3000);
    }
  }

  function guide(left) {
    clearTimeout(fade);
    const back = !previous.hidden && (left || next.hidden);
    previous.classList.toggle('visible', back);
    next.classList.toggle('visible', !back);
    fade = setTimeout(() => {
      previous.classList.remove('visible');
      next.classList.remove('visible');
    }, 3000);
  }

  function position(animate) {
    if (mobile.matches) {
      strip.style.transform = '';
      strip.style.transition = '';
      return;
    }
    const fits = strip.offsetWidth <= innerWidth - parseFloat(getComputedStyle(strip).left);
    previous.hidden = !dialog.open && (fits || current === 0);
    next.hidden = !dialog.open && (fits || current === slides.length - 1);
    strip.style.transition = animate && !reduced.matches ? 'transform .45s ease' : '';
    strip.style.transform = 'translateX(-' + (fits ? 0 : slides[current].offsetLeft) + 'px)';
    strip.classList.toggle('fits', fits);
    slides.forEach((slide, i) => { slide.inert = !fits && i < current; });
  }

  function show(index, updateURL = false) {
    if (!landing && !dialog.open && (index < 0 || index >= slides.length)) return;
    const prior = current;
    current = (index + slides.length) % slides.length;
    const slide = slides[current];
    slides.forEach((item, i) => item.classList.toggle('active', i === current));
    if (landing) {
      slides.forEach((item, i) => { item.inert = i !== current; });
      body.dataset.tone = slide.dataset.tone;
      autoplay();
    } else {
      if (updateURL) history.replaceState(null, '', base + slide.id + '/');
      position(updateURL);
      if (dialog.open) {
        const image = slide.querySelector('img');
        const large = dialog.querySelector('img');
        large.src = image.src;
        large.alt = image.alt;
        if (prior !== current && !reduced.matches) {
          const distance = current > prior ? '100vw' : '-100vw';
          large.animate([{ transform: 'translateX(' + distance + ')' }, { transform: 'none' }],
                        { duration: 350, easing: 'ease-out' });
        }
      }
    }
    guide(index < prior);
  }

  function openArtwork(index) {
    dialog.append(previous, next);
    dialog.showModal();
    show(index, true);
  }

  function handleRoute() {
    // Static artwork URLs land on the gallery fragment. Restore the shareable path.
    const index = slides.findIndex(slide => slide.id === location.hash.slice(1));
    if (index < 0) return;
    show(index);
    history.replaceState(null, '', base + slides[index].id + '/');
    if (mobile.matches) {
      document.fonts.ready.then(() => slides[index].scrollIntoView());
    } else {
      window.scrollTo(0, 0);
    }
  }

  if (landing) {
    document.addEventListener('visibilitychange', autoplay);
    reduced.addEventListener('change', autoplay);
    strip.addEventListener('focusin', () => clearTimeout(timer));
    strip.addEventListener('focusout', autoplay);
  } else {
    dialog.setAttribute('aria-label', 'Enlarged artwork');
    dialog.innerHTML = '<img alt=""><button class="close" aria-label="Close">×</button>';
    dialog.addEventListener('click', event => {
      if (event.target === dialog || event.target.closest('.close')) dialog.close();
    });
    dialog.addEventListener('close', () => {
      body.append(previous, next);
      position(false);
      guide(false);
    });
    body.append(dialog);

    slides.forEach((slide, i) => {
      slide.querySelector('.picture').onclick = event => {
        event.preventDefault();
        if (!mobile.matches) show(i, true);
      };
      slide.querySelector('.expand').onclick = () => openArtwork(i);
    });
    window.addEventListener('hashchange', handleRoute);
    window.addEventListener('resize', () => position(false));
  }

  previous.onclick = () => show(current - 1, true);
  next.onclick = () => show(current + 1, true);
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') guide(event.clientX < innerWidth / 2);
  });
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (menu.getAttribute('aria-expanded') === 'true') {
      if (event.key === 'Escape') toggleMenu(false);
      return;
    }
    if (mobile.matches && !landing) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      show(current + (event.key === 'ArrowRight' ? 1 : -1), true);
    }
  });

  // Let vertical swipes scroll the mobile gallery and its captions naturally.
  document.addEventListener('touchstart', event => {
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', event => {
    if (strip.inert || (mobile.matches && !landing)) return;
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy))) show(current + (dx < 0 ? 1 : -1), true);
  });
  mobile.addEventListener('change', () => {
    if (dialog.open) dialog.close();
    toggleMenu(false);
    slides.forEach(slide => { slide.inert = false; });
    show(current);
    if (!landing && mobile.matches) slides[current].scrollIntoView();
  });
  body.classList.add('ready');
  show(0);
  if (!landing) handleRoute();
})();
