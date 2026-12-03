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
