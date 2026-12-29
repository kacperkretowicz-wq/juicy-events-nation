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

// ================================================================ Runda 5 (2026-12-22) — klawiatura i czytniki ekranu

// Zamknięte menu, podgląd zdjęć i showreel są tylko przezroczyste, więc bez `inert` Tab wchodził w niewidoczne linki.
// Otwarta warstwa przejmuje fokus i trzyma go w środku, a po zamknięciu oddaje go tam, skąd przyszedł.
const layerSelector = '.mega-menu, .lightbox, .showreel';
const focusableSelector = 'a[href], button:not([disabled]), video[controls]';

function manageLayer(layer) {
  let wasOpen = false;
  let returnTo = null;
  const sync = () => {
    const open = layer.classList.contains('is-open');
    if (open === wasOpen && layer.inert === !open) return;
    const active = document.activeElement;
    const focusInside = layer.contains(active);
    layer.inert = !open;
    if (open && !wasOpen) {
      if (!focusInside) {
        returnTo = active;
        layer.querySelector('button')?.focus({ preventScroll: true });
      }
    } else if (!open && wasOpen) {
      if (focusInside || document.activeElement === document.body) returnTo?.focus?.({ preventScroll: true });
      returnTo = null;
    }
    wasOpen = open;
  };
  sync();
  new MutationObserver(sync).observe(layer, { attributes: true, attributeFilter: ['class'] });
}

document.querySelectorAll(layerSelector).forEach(manageLayer);
// Podgląd zdjęć powstaje dopiero po wczytaniu czcionek.
new MutationObserver((records) => {
  records.forEach(({ addedNodes }) => addedNodes.forEach((node) => {
    if (node.nodeType === 1 && node.matches(layerSelector)) manageLayer(node);
  }));
}).observe(document.body, { childList: true });

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  const layer = document.querySelector('.lightbox.is-open, .showreel.is-open, .mega-menu.is-open');
  if (!layer) return;
  const items = [...layer.querySelectorAll(focusableSelector)];
  if (!items.length) return;
  const index = items.indexOf(document.activeElement);
  const leaving = event.shiftKey ? index <= 0 : index === -1 || index === items.length - 1;
  if (!leaving) return;
  event.preventDefault();
  items[event.shiftKey ? items.length - 1 : 0].focus();
});

// „Przejdź do treści”: przewinięcie robi skrypt strony, ale fokus zostawał w nagłówku.
document.querySelector('.skip-link')?.addEventListener('click', () => {
  document.getElementById('top')?.focus({ preventScroll: true });
});

// ================================================================ Runda 6 (2026-12-22) — mail w kontakcie

// Link mailto otwiera program pocztowy, ale na komputerze bez ustawionej poczty nie dzieje się nic.
// Po kliknięciu pokazujemy więc pod adresem drogę przez Gmaila, Outlooka w przeglądarce albo skopiowanie adresu.
const contactMail = document.querySelector('.contact__mail');
if (contactMail && !window.matchMedia('(hover: none), (pointer: coarse)').matches) {
  contactMail.addEventListener('click', () => {
    const actions = contactMail.closest('.contact__actions');
    if (!actions || actions.querySelector('.contact__alt')) return;
    const address = contactMail.getAttribute('href').replace(/^mailto:/, '').split('?')[0];
    const to = encodeURIComponent(address);
    const hint = document.createElement('p');
    hint.className = 'contact__alt';
    hint.setAttribute('role', 'status');
    hint.innerHTML = 'Poczta się nie otworzyła? Napisz przez '
      + `<a href="https://mail.google.com/mail/?view=cm&fs=1&to=${to}" target="_blank" rel="noopener noreferrer">Gmail</a> lub `
      + `<a href="https://outlook.live.com/mail/0/deeplink/compose?to=${to}" target="_blank" rel="noopener noreferrer">Outlook</a> albo `
      + '<button type="button">skopiuj adres</button>.';
    const copy = hint.querySelector('button');
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(address);
        copy.textContent = 'adres skopiowany';
      } catch {
        copy.textContent = address;
      }
    });
    actions.append(hint);
    jen.ScrollTrigger?.refresh();
  });
}

// ================================================================ Runda 12 (2026-12-29) — płynność na laptopie

// Karta graficzna przygotowuje rozmycie nagłówka od razu (na stronie głównej pod intro), a nie w trakcie przewijania.
if (!window.matchMedia('(max-width: 620px)').matches) {
  const warmup = document.createElement('div');
  warmup.className = 'je-blur-warmup';
  warmup.setAttribute('aria-hidden', 'true');
  document.body.append(warmup);
  setTimeout(() => warmup.remove(), 600);
}
