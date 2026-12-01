const floatingLink = document.querySelector('[data-float-cta]');

// Kółko CTA chowa się wyłącznie, gdy gra drugi (rozszerzany) showreel — .work__card.
// Stan liczymy z samego filmu, a nie tylko z kliknięcia, bo na iOS film potrafi
// wystartować inną ścieżką (natywne kontrolki, fullscreen, opóźniony play()).
const workGroup = document.querySelector('[data-work-video-group]');
const workVideo = workGroup?.querySelector('[data-work-video]');

if (floatingLink && workGroup && workVideo) {
  const film = workVideo.dataset.workFilm;
  let nativeFullscreen = false;

  const isFilmSource = () => {
    const src = workVideo.getAttribute('src') || '';
    return Boolean(film) && (src === film || src.endsWith(film));
  };

  const filmIsActive = () =>
    nativeFullscreen || workGroup.classList.contains('is-expanded') || (isFilmSource() && !workVideo.paused && !workVideo.ended);

  const sync = () => {
    floatingLink.classList.toggle('is-away', filmIsActive());
  };

  new MutationObserver(sync).observe(workGroup, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(sync).observe(workVideo, { attributes: true, attributeFilter: ['src'] });

  workGroup.querySelectorAll('[data-work-video-trigger]').forEach(button => {
    button.addEventListener('click', () => requestAnimationFrame(sync));
  });

  ['play', 'playing', 'pause', 'ended', 'emptied'].forEach(type => workVideo.addEventListener(type, sync));

  workVideo.addEventListener('webkitbeginfullscreen', () => {
    nativeFullscreen = true;
    sync();
  });
  workVideo.addEventListener('webkitendfullscreen', () => {
    nativeFullscreen = false;
    sync();
  });

  sync();
}

// ================================================================ Runda 2 (mobile, iPhone 14 Pro)

const jen = window.__jen || {};

// [2] Na dotyku żadnego wymuszonego ScrollTrigger.refresh() w trakcie przewijania palcem / bezwładności.
// refresh() przewija stronę do 0 i z powrotem — na iOS zatrzymuje to pęd przewijania w pół drogi
// (strona staje, animacja zostaje w połowie). Odświeżenie z obrazów, fontów i ResizeObserver
// odkładamy do pierwszego spokojnego momentu, także gdy GSAP nie zarejestrował gestu.
const scrollTriggerRef = jen.ScrollTrigger;
if (scrollTriggerRef && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
  const idleDelay = 180;
  let pendingRefresh = false;
  let timer = 0;
  let touching = false;
  let lastScrollAt = -Infinity;
  const refresh = scrollTriggerRef.refresh.bind(scrollTriggerRef);
  const nativeScroll = () => performance.now() - lastScrollAt < idleDelay;
  function flush() {
    timer = 0;
    if (!pendingRefresh || touching) return;
    if (nativeScroll()) {
      schedule();
      return;
    }
    pendingRefresh = false;
    refresh();
  }
  function schedule() {
    clearTimeout(timer);
    timer = window.setTimeout(flush, idleDelay);
  }
  const touchEnd = () => {
    touching = false;
    lastScrollAt = performance.now();
    if (pendingRefresh) schedule();
  };
  window.addEventListener('touchstart', () => { touching = true; }, { passive: true, capture: true });
  window.addEventListener('touchend', touchEnd, { passive: true, capture: true });
  window.addEventListener('touchcancel', touchEnd, { passive: true, capture: true });
  window.addEventListener('scroll', () => {
    if (jen.lenis?.isScrolling === 'smooth') return;
    lastScrollAt = performance.now();
    if (pendingRefresh) schedule();
  }, { passive: true });

  scrollTriggerRef.refresh = (safe) => {
    if (touching || nativeScroll()) {
      pendingRefresh = true;
      if (!touching) schedule();
      return;
    }
    if (pendingRefresh) {
      clearTimeout(timer);
      pendingRefresh = false;
    }
    return refresh(safe);
  };
}

// [6][8] Wysokość stałego nagłówka → CSS (scroll-margin-top sekcji). Skoki z menu, stopki i linków z kotwicą
// lądują pod nagłówkiem, a nie pod nim schowane.
const siteHeader = document.querySelector('[data-site-header]');
if (siteHeader) {
  const setHeaderHeight = () =>
    document.documentElement.style.setProperty('--je-header-h', `${Math.round(siteHeader.getBoundingClientRect().height)}px`);
  setHeaderHeight();
  if ('ResizeObserver' in window) new ResizeObserver(setHeaderHeight).observe(siteHeader);
}

// [7] Powrót „Wstecz” z bfcache (Safari przywraca stronę dokładnie w stanie z chwili wyjścia): przy wyjściu
// przez menu zostawała zasłona przejścia (kolorowe kafle), otwarte menu i zablokowany scroll.
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) return;
  const gsap = jen.gsap;
  const cover = document.querySelector('.page-transition');
  const cells = cover ? cover.querySelectorAll('.page-transition_cell') : [];
  if (gsap) {
    gsap.killTweensOf(cells);
    gsap.set(cells, { autoAlpha: 0 });
    if (cover) gsap.set(cover, { pointerEvents: 'none' });
  } else if (cover) {
    cells.forEach((cell) => { cell.style.opacity = '0'; cell.style.visibility = 'hidden'; });
    cover.style.pointerEvents = 'none';
  }

  const menu = document.getElementById('mega-menu');
  if (menu?.classList.contains('is-open')) {
    menu.style.transition = 'none';
    document.querySelector('.mega-menu__close')?.click(); // zamknięcie przez kod menu: aria + odblokowanie scrolla
    void menu.offsetWidth;
    requestAnimationFrame(() => { menu.style.transition = ''; });
  }
  if (!document.querySelector('.mega-menu.is-open, .showreel.is-open')) {
    document.body.style.overflow = '';
    jen.lenis?.start();
  }
  jen.ScrollTrigger?.refresh();
});

// [5] Kółko CTA chowa się nad całą stopką (wcześniej tylko nad czerwonym logo) — inaczej zasłaniało linki
// w stopce na telefonie. Poza stopką i drugim showreelem zostaje widoczne wszędzie.
const siteFooter = document.querySelector('.site-footer');
if (siteFooter && floatingLink && 'IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    floatingLink.classList.toggle('is-over-footer', entry.isIntersecting);
  }).observe(siteFooter);
}

// Measure only nearby headings and keep the live CTA hit area clear of their text.
if (floatingLink && 'IntersectionObserver' in window) {
  const narrow = matchMedia('(max-width: 980px), (pointer: coarse)');
  const nearby = new Set();
  let pending = 0;

  function updateHeadingClearance() {
    pending = 0;
    if (!narrow.matches) {
      floatingLink.classList.remove('is-over-heading');
      return;
    }

    const circle = floatingLink.getBoundingClientRect();
    const overlaps = rect => rect.width > 0 && rect.height > 0 &&
      rect.left < circle.right + 8 && rect.right > circle.left - 8 &&
      rect.top < circle.bottom + 8 && rect.bottom > circle.top - 8;
    const blocked = [...nearby].some(heading => {
      if (!overlaps(heading.getBoundingClientRect())) return false;
      if (getComputedStyle(heading).visibility === 'hidden') return false;
      const text = document.createRange();
      text.selectNodeContents(heading);
      return [...text.getClientRects()].some(overlaps);
    });
    floatingLink.classList.toggle('is-over-heading', blocked);
  }

  function scheduleHeadingClearance() {
    if (!pending) pending = requestAnimationFrame(updateHeadingClearance);
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) nearby.add(entry.target);
      else nearby.delete(entry.target);
    }
    scheduleHeadingClearance();
  }, { rootMargin: '64px 0px' });
  document.querySelectorAll('main :is(h1, h2, h3, .eyebrow, .section-label, .case-nav__title)')
    .forEach(heading => observer.observe(heading));
  window.addEventListener('scroll', scheduleHeadingClearance, { passive: true });
  window.addEventListener('resize', scheduleHeadingClearance, { passive: true });
  narrow.addEventListener('change', scheduleHeadingClearance);
  document.fonts?.ready.then(scheduleHeadingClearance);
}
