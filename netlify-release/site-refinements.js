const wordmark = document.querySelector('.site-footer__wordmark');
const floatingLink = document.querySelector('[data-float-cta]');

if (wordmark && floatingLink && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    floatingLink.classList.toggle('is-over-wordmark', entry.isIntersecting);
  });

  observer.observe(wordmark);
}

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
// (strona staje, animacja zostaje w połowie). Wywołania z kodu strony (doładowane obrazki, ResizeObserver,
// load / fonts) zamieniamy wtedy na wbudowane „bezpieczne” odświeżenie GSAP, które czeka na koniec przewijania.
const scrollTriggerRef = jen.ScrollTrigger;
if (scrollTriggerRef && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
  let touching = false;
  let lastScrollAt = 0;
  const touchEnd = () => {
    touching = false;
    lastScrollAt = performance.now();
  };
  window.addEventListener('touchstart', () => { touching = true; }, { passive: true, capture: true });
  window.addEventListener('touchend', touchEnd, { passive: true, capture: true });
  window.addEventListener('touchcancel', touchEnd, { passive: true, capture: true });
  window.addEventListener('scroll', () => { lastScrollAt = performance.now(); }, { passive: true });

  const refresh = scrollTriggerRef.refresh.bind(scrollTriggerRef);
  scrollTriggerRef.refresh = (safe) => {
    const programmatic = jen.lenis?.isScrolling === 'smooth';
    const userScrolling = touching || (!programmatic && performance.now() - lastScrollAt < 180);
    return refresh(Boolean(safe) || userScrolling);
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
