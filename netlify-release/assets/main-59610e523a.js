import { initAgencyMotion } from "./agency-motion-da8d6229d9.js";
import { prepareHomepageMedia, playReelFromBeginning } from "./homepage-media-9cb5f8f6cd.js";
import{l as O,g as d,S as A,s as R,p as I,i as F,w as $,a as W,b as D,c as U,d as G,e as N,f as V,h as X,j as Y,k as J,m as K,n as Q,o as Z,q as ee,r as te}from"./float-85c35cacd5.js";import{i as ne,a as oe}from"./project-slideshow-Bn57oUxR.js";
// 01 (napis „Premiera Volvo ES90”) i 10 (tabliczka z tekstem) mają typografię w kadrze — poza losowaniem.
const introExcluded = new Set([1, 10]);
const introPaths = Array.from({length: 17}, (_, index) => index + 1)
  .filter(number => !introExcluded.has(number))
  .map(number => `/media/intro/${String(number).padStart(2, "0")}.webp`);
// Intro gra tylko przy „świeżym” wejściu na stronę główną (wpisany adres, link z zewnątrz, nowa karta).
// Pomijamy je przy wejściu z kotwicą sekcji (/#zespol z menu podstrony) i przy nawigacji wewnątrz serwisu
// (logo, menu, stopka, wstecz/dalej) — wtedy od razu ma się pokazać właściwe miejsce strony.
function introShouldSkip() {
  try {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id && document.getElementById(id)) return true;
    const nav = performance.getEntriesByType?.("navigation")?.[0];
    if (nav && nav.type === "back_forward") return true;
    if (document.referrer && new URL(document.referrer).origin === window.location.origin) return true;
  } catch {}
  return false;
}
const introShotTime = 160, introLogoShots = 3;
let markSiteReady;
const siteReady = new Promise(resolve => { markSiteReady = resolve; });
function shuffledIntroPaths() {
  const paths = [...introPaths];
  for (let index = paths.length - 1; index > 0; index--) {
    const swap = Math.floor(Math.random() * (index + 1));
    [paths[index], paths[swap]] = [paths[swap], paths[index]];
  }
  return paths;
}

function fe() {
  const intro = document.querySelector('[data-hero-intro]');
  if (!intro) return;
  let photo = intro.querySelector('[data-hero-intro-img]');
  const logo = intro.querySelector('[data-hero-intro-logo]');
  const marks = [intro.querySelector('[data-hero-intro-j]'), intro.querySelector('[data-hero-intro-e]')];
  const heroVideo = document.querySelector('[data-agency-video]');

  if (new URLSearchParams(window.location.search).has('reduced') || !photo || !logo || marks.includes(null) || introShouldSkip()) {
    intro.remove();
    document.dispatchEvent(new CustomEvent('jen:intro-loaded'));
    document.dispatchEvent(new CustomEvent('jen:intro-done'));
    return;
  }

  document.body.style.overflow = 'hidden';
  intro.style.touchAction = 'none';
  O.stop();

  let finished = false;
  let revealed = false;
  let shown = 0;
  let timer = null;
  let blink = null;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  // Każde ujęcie to osobny <img>: na ekran trafia dopiero wczytane i zdekodowane, więc zmiana nigdy nie czeka na sieć.
  const queue = shuffledIntroPaths().map(path => {
    const image = new Image();
    image.className = photo.className;
    image.alt = '';
    image.fetchPriority = 'high';
    const shot = { image, loaded: false, decoding: false, ready: false };
    shot.settled = new Promise(resolve => {
      image.onload = () => { shot.loaded = true; resolve(); };
      image.onerror = resolve;
    });
    shot.load = () => { image.src = path; return shot.settled; };
    return shot;
  });
  // Po cztery naraz: pierwsze zdjęcia są gotowe od razu, a reszta dochodzi w trakcie pokazu.
  const toLoad = [...queue];
  const loadNext = async () => {
    for (let shot = toLoad.shift(); shot; shot = toLoad.shift()) await shot.load();
  };
  for (let lane = 0; lane < 4; lane++) loadNext();
  const total = queue.length;
  const allLoaded = Promise.all(queue.map(shot => shot.settled));
  // Film w tle rusza z pobieraniem dopiero po zdjęciach intro, żeby nie zabierał im łącza.
  allLoaded.then(() => document.dispatchEvent(new CustomEvent('jen:intro-loaded')));

  function decodeAhead() {
    queue.filter(shot => shot.loaded).slice(0, 3).forEach(shot => {
      if (shot.decoding) return;
      shot.decoding = true;
      const ready = () => { shot.ready = true; };
      shot.image.decode().then(ready, ready);
    });
  }
  // Zdjęcia ruszają, gdy reszta zdąży dojść w trakcie pokazu: na szybkim łączu od razu, na wolnym po krótkiej chwili.
  const loadStart = performance.now();
  const enoughLoaded = new Promise(resolve => {
    let count = 0;
    queue.forEach(shot => shot.settled.then(() => {
      count += 1;
      decodeAhead();
      const perPhoto = (performance.now() - loadStart) / count;
      if (count === total || (count >= 4 && (total - count) * perPhoto < (total - 2) * introShotTime)) resolve();
    }));
  });

  // Układ przelicza się jeszcze pod ostatnim zdjęciem, a nie w trakcie odsłaniania strony.
  // Blokada body i Lenis muszą zejść w tym samym kroku: gdy zostaje sama blokada na <html>, obszarem przewijania
  // staje się body, a sekcje sticky (hero i „Nie boimy się…”) przyklejają się do niego zamiast do okna.
  function prepareReveal() {
    if (revealed) return;
    revealed = true;
    document.body.style.overflow = '';
    O.start();
    document.dispatchEvent(new CustomEvent('jen:intro-done'));
  }

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    blink?.kill();
    window.removeEventListener('keydown', finish);
    prepareReveal();
    document.dispatchEvent(new CustomEvent('jen:intro-loaded'));
    intro.classList.add('is-done');
    heroVideo?.dispatchEvent(new CustomEvent('jen:intro-done'));
    const removeIntro = () => {
      if (!intro.isConnected) return;
      intro.remove();
      document.dispatchEvent(new Event('jen:intro-removed'));
    };
    intro.addEventListener('transitionend', event => { if (event.target === intro) removeIntro(); });
    setTimeout(removeIntro, 350);
  }

  function nextShot(waited = 0) {
    if (finished) return;
    const index = queue.findIndex(shot => shot.ready);
    if (index < 0) {
      if (!queue.length || waited >= 160) finish();
      else timer = setTimeout(nextShot, 20, waited + 20);
      return;
    }
    const [{ image }] = queue.splice(index, 1);
    image.style.opacity = '1';
    photo.replaceWith(image);
    photo = image;
    shown += 1;
    if (shown === introLogoShots) d.to(logo, { opacity: 0, duration: .1, ease: 'power1.out' });
    if (!queue.length) prepareReveal();
    decodeAhead();
    timer = setTimeout(nextShot, introShotTime);
  }

  function blinkMarks() {
    return new Promise(resolve => {
      d.set(photo, { opacity: 0 });
      d.set(logo, { opacity: 1 });
      d.set(marks, { opacity: 1 });
      blink = d.timeline({ defaults: { ease: 'none' } })
        .to({}, { duration: .42 })
        .to(marks, { opacity: 0, duration: .055, repeat: 6, yoyo: true, ease: 'steps(1)' })
        .set(marks, { opacity: 1 })
        .call(resolve);
    });
  }

  // Logo stoi nieruchomo, dopóki strona się nie zbuduje: mignięcia i zdjęcia nie konkurują wtedy z resztą skryptów.
  (async () => {
    await Promise.race([Promise.all([siteReady, queue[0].settled]), wait(1500)]);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (finished) return;
    await blinkMarks();
    await Promise.race([enoughLoaded, wait(2000)]);
    if (finished) return;
    if (queue.filter(shot => shot.loaded).length < Math.min(4, total)) finish();
    else nextShot();
  })();

  intro.addEventListener('click', finish);
  window.addEventListener('keydown', finish);
}
function he(){initAgencyMotion({gsap:d,ScrollTrigger:A,reduced:R})}
let T=null;function j(e){T&&T!==e&&(T.muted=!0,T.dispatchEvent(new CustomEvent("jen:audio-released"))),T=e}function B(e){T===e&&(T=null)}function me(restorePreview) {
  const media = document.querySelector('[data-agency-media]');
  const video = media?.querySelector('[data-agency-video]');
  if (!video || !restorePreview) return;

  const n = media.querySelector('[data-agency-reel-cta]');
  const idle = n?.querySelector('.agency__reel-cta-idle');
  const exit = n?.querySelector('.agency__reel-cta-exit');
  const keyButton = document.querySelector('[data-agency-reel-key]');
  const title = document.querySelector('[data-agency-intro] .agency__intro-title');
  const source = video.dataset.filmSrc;
  const poster = video.getAttribute('poster');
  let playAttempt = null;

  function showTitle(show) {
    if (!title) return;
    d.to(title, {
      autoAlpha: show ? 1 : 0,
      duration: R ? .01 : show ? .8 : 1.8,
      ease: show ? 'power2.out' : 'power1.out',
      overwrite: true,
    });
  }

  function closeFilm() {
    if (!playAttempt) return;
    playAttempt = null;
    n?.classList.remove('is-playing');
    exit?.setAttribute('hidden', '');
    idle?.removeAttribute('hidden');
    keyButton?.setAttribute('aria-label', 'Odtwórz showreel');
    B(video);
    if (poster) video.setAttribute('poster', poster);
    restorePreview();
    showTitle(true);
  }

  function toggleFilm() {
    if (n) {
      n.classList.add('is-flash');
      window.setTimeout(() => n.classList.remove('is-flash'), 260);
    }

    if (playAttempt) {
      closeFilm();
      return;
    }
    if (!source) return;

    j(video);
    const attempt = playReelFromBeginning(video, source);
    playAttempt = attempt;
    attempt.catch(() => {
      if (playAttempt === attempt) closeFilm();
    });
    n?.classList.add('is-playing');
    idle?.setAttribute('hidden', '');
    exit?.removeAttribute('hidden');
    keyButton?.setAttribute('aria-label', 'Zamknij showreel');
    showTitle(false);
  }

  media.addEventListener('click', toggleFilm);
  keyButton?.addEventListener('click', toggleFilm);
  video.addEventListener('jen:audio-released', closeFilm);
  video.addEventListener('ended', closeFilm);
  const e = media;
  if (!n || R || window.matchMedia('(hover: none), (pointer: coarse)').matches) return;
  let m=0,v=0,x=0,y=0,l=null;const a=()=>{x+=(m-x)*.22,y+=(v-y)*.22,n.style.transform=`translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`,l=requestAnimationFrame(a)},q=k=>{const P=e.getBoundingClientRect();m=x=k.clientX-P.left,v=y=k.clientY-P.top,e.classList.add("is-cursor-active"),l||(l=requestAnimationFrame(a))},b=()=>{e.classList.remove("is-cursor-active"),l&&cancelAnimationFrame(l),l=null};e.addEventListener("mouseenter",q),e.addEventListener("mousemove",k=>{const P=e.getBoundingClientRect();m=k.clientX-P.left,v=k.clientY-P.top}),e.addEventListener("mouseleave",b)}function ye({section:e,items:t,dwell:n=.72,onChange:c}){if(!e||t.length<2)return;const f=t.map(y=>y.querySelector("[data-pinned-select]")),p=t.map(y=>y.querySelector("[data-pinned-body]")),u=window.matchMedia("(max-width: 980px)");let g=-1,s=null,r=null,o=[];const i=y=>{y!==g&&(g=y,t.forEach((l,a)=>l.classList.toggle("is-active",a===y)),f.forEach((l,a)=>l==null?void 0:l.setAttribute("aria-expanded",String(a===y))),y>=0&&(c==null||c(y)))},S=()=>p.forEach((y,l)=>{y&&t[l].style.setProperty("--panel-h",`${y.scrollHeight}px`)}),E=t.map((y,l)=>()=>{const a=f[l];if(y.classList.contains("is-active")){y.classList.remove("is-active"),a==null||a.setAttribute("aria-expanded","false");return}t.forEach((b,k)=>{var P;b.classList.toggle("is-active",k===l),(P=f[k])==null||P.setAttribute("aria-expanded",String(k===l))}),S(),c==null||c(l)}),L=()=>{e.classList.add("is-accordion"),g=-1,t.forEach((y,l)=>{var a,q;y.classList.remove("is-active"),(a=f[l])==null||a.setAttribute("aria-expanded","false"),(q=f[l])==null||q.addEventListener("click",E[l])}),S(),window.addEventListener("resize",S)},w=()=>{e.classList.remove("is-accordion"),window.removeEventListener("resize",S),t.forEach((y,l)=>{var a;(a=f[l])==null||a.removeEventListener("click",E[l])})},h=()=>{i(0),r=A.create({trigger:e,start:"top top",end:()=>`+=${Math.round(window.innerHeight*n*t.length)}`,pin:!0,anticipatePin:1,scrub:!0,invalidateOnRefresh:!0,onUpdate:({progress:l})=>{const a=Math.min(t.length-1,Math.floor(l*t.length));i(a)}});const y=l=>{if(!r)return;const a=r.end-r.start,q=r.start+a*(l+.5)/t.length;O.scrollTo(q,{duration:.9})};o=t.map((l,a)=>()=>y(a)),f.forEach((l,a)=>l==null?void 0:l.addEventListener("click",o[a]))},m=()=>{o.forEach((y,l)=>{var a;(a=f[l])==null||a.removeEventListener("click",y)}),o=[],r==null||r.kill(),r=null},v=()=>{const y=R||u.matches?"accordion":"pin";y!==s&&(s==="accordion"&&w(),s==="pin"&&m(),s=y,y==="accordion"?L():h(),A.refresh())},x=()=>{u.removeEventListener("change",v),s==="accordion"&&w(),s==="pin"&&m(),s=null};return v(),u.addEventListener("change",v),{destroy:x}}
// Błysk na nagłówku trwa ok. 2,7 s. Kończymy cały jego przebieg, bo inaczej stare zakończenie ucina następny błysk.
function stopHeadingGlow(title, fade) {
  const tweens = d.getTweensOf(title);
  new Set(tweens.map(tween => tween.parent)).forEach(parent => {
    if (parent && parent !== d.globalTimeline) parent.kill();
  });
  d.killTweensOf(title);
  if (fade && tweens.length) {
    d.to(title, {
      '--glow-intensity': 0,
      duration: .3,
      ease: 'power1.out',
      onComplete: () => title.classList.add('is-text-glow-done'),
    });
  }
}

function ge(section, items, onChange) {
  const triggers = [];
  const clicks = [];
  const compact = () => window.matchMedia('(max-width: 980px)').matches;
  const titles = items.map(item => item.querySelector('.expertise-item__head h3'));
  let active = -1;
  let lit = -1;

  function activate(index) {
    if (index === active) return;
    active = index;
    items.forEach((item, position) => {
      const selected = position === index;
      item.classList.toggle('is-active', selected);
      item.querySelector('[data-pinned-select]')?.setAttribute('aria-expanded', String(selected));
      if (!selected && titles[position]) stopHeadingGlow(titles[position], true);
    });
    onChange(index);
  }

  // Błyska tylko pozycja, do której ktoś dojechał, i za każdym razem, gdy do niej wraca.
  function reach(index) {
    activate(index);
    if (lit === index || !titles[index]) return;
    lit = index;
    stopHeadingGlow(titles[index]);
    I(titles[index]);
  }
  const leave = index => { if (lit === index) lit = -1; };

  section.classList.add('is-scroll');
  items.forEach((item, index) => {
    triggers.push(A.create({
      trigger: item,
      start: compact() ? 'top 62%' : 'top 58%',
      end: compact() ? 'bottom 52%' : 'bottom 42%',
      onEnter: () => reach(index),
      onEnterBack: () => reach(index),
      onLeave: () => leave(index),
      onLeaveBack: () => leave(index),
    }));
    const head = item.querySelector('[data-pinned-select]');
    const onClick = event => {
      event.preventDefault();
      reach(index);
      O.scrollTo(item, { offset: window.innerHeight * (compact() ? -.3 : -.34), duration: .85 });
    };
    head?.addEventListener('click', onClick);
    clicks.push({ head, onClick });
  });
  activate(0);

  return () => {
    section.classList.remove('is-scroll');
    triggers.forEach(trigger => trigger.kill());
    clicks.forEach(({ head, onClick }) => head?.removeEventListener('click', onClick));
  };
}
function we(){const e=document.querySelector("[data-expertise]");if(!e)return;const t=[...e.querySelectorAll("[data-expertise-item]")],n=e.querySelector("[data-expertise-current]"),c=o=>{n&&(n.textContent=String(o+1).padStart(2,"0"))};let f=null,p=null;const u=window.matchMedia("(max-width: 980px)"),g=()=>{if(f==null||f(),f=null,p==null||p.destroy(),p=null,R){p=ye({section:e,items:t,onChange:c}),A.refresh();return}f=ge(e,t,c),A.refresh()};let s=null;let jeW=window.innerWidth;const r=()=>{window.innerWidth!==jeW&&(jeW=window.innerWidth,clearTimeout(s),s=setTimeout(()=>A.refresh(),200))};g(),window.addEventListener("resize",r),u.addEventListener("change",g)}const C=16/9;function ve(restorePreview) {
  const group = document.querySelector('[data-work-video-group]');
  const video = group?.querySelector('[data-work-video]');
  const card = group?.querySelector('.work__card');
  const buttons = group?.querySelectorAll('[data-work-video-trigger]');
  if (!video || !card || !buttons.length || !restorePreview) return;

  const source = video.dataset.workFilm;
  const poster = video.dataset.latePoster;
  const floatingLink = document.querySelector('[data-float-cta]');
  let playAttempt = null;
  let resizeAnimation = null;

  function expandedSize() {
    const width = Math.min(group.clientWidth, window.innerHeight * .8 / C);
    return { width, height: width * C };
  }

  function animateSize(from, to, onComplete) {
    resizeAnimation?.kill();
    d.set(card, from);
    resizeAnimation = d.fromTo(card, from, {
      ...to,
      duration: R ? .01 : .9,
      ease: 'expo.inOut',
      onComplete: () => { A.refresh(); onComplete?.(); },
    });
  }

  function setExpanded(expanded) {
    group.classList.toggle('is-expanded', expanded);
    floatingLink?.classList.toggle('is-away', expanded);
    floatingLink?.toggleAttribute('inert', expanded);
    buttons.forEach(button => button.setAttribute('aria-expanded', String(expanded)));
  }

  function openFilm() {
    if (!source) return;
    j(video);
    const attempt = playReelFromBeginning(video, source);
    playAttempt = attempt;
    attempt.catch(() => {
      if (playAttempt === attempt) video.controls = true;
    });
    const from = { width: card.offsetWidth, height: card.offsetHeight };
    setExpanded(true);
    animateSize(from, expandedSize());
  }

  function closeFilm() {
    if (!playAttempt) return;
    playAttempt = null;
    B(video);
    video.controls = false;
    resizeAnimation?.kill();
    const from = { width: card.offsetWidth, height: card.offsetHeight };
    setExpanded(false);
    d.set(card, { clearProps: 'width,height' });
    const width = card.offsetWidth;
    d.set(card, from);
    if (poster) video.setAttribute('poster', poster);
    restorePreview();
    animateSize(from, { width, height: width * (4 / 3) }, () => {
      d.set(card, { clearProps: 'width,height' });
    });
  }

  buttons.forEach(button => button.addEventListener('click', event => {
    event.stopPropagation();
    if (video.controls && event.target === video) return;
    if (playAttempt) closeFilm();
    else openFilm();
  }));
  video.addEventListener('ended', closeFilm);
  video.addEventListener('jen:audio-released', closeFilm);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeFilm();
  });
  window.addEventListener('resize', () => {
    if (playAttempt && !resizeAnimation?.isActive()) d.set(card, expandedSize());
  });
}
const M=0,_=100;function Se(){const e=document.querySelector("[data-mission]"),t=[...e==null?void 0:e.querySelectorAll("[data-mission-word]")],n=e==null?void 0:e.querySelector("[data-mission-rotator]"),c=e==null?void 0:e.querySelector("[data-mission-note]");if(!e||t.length<3||!n)return;let f={active:0,t:0};const p=window.matchMedia("(max-width: 620px)"),u=()=>p.matches?{left:"50%",xPercent:-50,transformOrigin:"center bottom"}:{left:0,xPercent:0,transformOrigin:"left bottom"},g=(o,i)=>{f={active:o,t:i};const S=u();t.forEach((E,L)=>{let w=0,h=M;L<o?(w=-_*(o-L+i),h=M):L===o?o===t.length-1?(w=0,h=1):(w=-_*i,h=1-(1-M)*i):L===o+1?(w=_*(1-i),h=M+(1-M)*i):(w=_*(L-o-i),h=M),d.set(E,{...S,yPercent:w,opacity:h})})},s=()=>{const o=n.closest(".mission__line"),i=o==null?void 0:o.querySelector(".mission__lead");n.style.width="",o&&(o.style.fontSize=""),d.set(t,{position:"relative",yPercent:0,opacity:1});const S=(o==null?void 0:o.getBoundingClientRect().width)??0,E=parseFloat(getComputedStyle(o).columnGap)||0,L=()=>Math.max(...t.map(m=>m.getBoundingClientRect().width));let w=parseFloat(getComputedStyle(o).fontSize),h=L();if(p.matches){let v=Math.max(120,S);for(;h>v&&w>32;)w*=.97,o&&(o.style.fontSize=`${w}px`),h=L(),v=Math.max(120,(o==null?void 0:o.getBoundingClientRect().width)??S);n.style.width=`${Math.ceil(h)}px`}else{let m=(i==null?void 0:i.getBoundingClientRect().width)??0,v=Math.max(80,S-m-E);for(;h>v&&w>28;)w*=.97,o&&(o.style.fontSize=`${w}px`),h=L(),m=(i==null?void 0:i.getBoundingClientRect().width)??0,v=Math.max(80,S-m-E)}d.set(t,{position:"absolute"}),g(f.active,f.t)};if(R){s(),t.forEach((o,i)=>{d.set(o,{position:"absolute",yPercent:0,opacity:i===0?1:M})}),c&&d.set(c,{opacity:1,yPercent:0});return}s();let jeMW=window.innerWidth;window.addEventListener("resize",()=>{window.innerWidth!==jeMW&&(jeMW=window.innerWidth,s())}),g(0,0),c&&d.set(c,{opacity:0,yPercent:12});
  const step = 1 / (t.length - 1);
  const clamp = d.utils.clamp(0, 1);
  const screen = e.querySelector('.mission__pin');

  function renderMission({ progress }) {
    const active = Math.min(t.length - 1, Math.floor(progress / step));
    const elapsed = active === t.length - 1 ? 0 : clamp((progress - active * step) / step);
    const transition = clamp((elapsed - .3) / .4);
    g(active, transition * transition * (3 - 2 * transition));
    if (c) {
      const opacity = clamp((progress - .82) / .18);
      d.set(c, { opacity, yPercent: 12 * (1 - opacity) });
    }
  }

  A.create({
    trigger: e,
    start: 'top top',
    end: () => '+=' + Math.max(1, e.offsetHeight - (screen?.offsetHeight ?? innerHeight)),
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: renderMission,
    onRefresh: renderMission,
  });
}
function Ee(){const e=document.querySelector("[data-showreel-toggle]");e==null||e.querySelector("[data-showreel-toggle-video]")}async function Le(){const e=document.querySelector("[data-marquee]"),t=e==null?void 0:e.querySelector("[data-marquee-track]");if(!e||!t)return;let n=[];try{const c=await fetch("/media/clients/clients.json",{cache:"no-store"});c.ok&&(n=await c.json())}catch{n=[]}!Array.isArray(n)||!n.length||(t.innerHTML="",n.forEach(({name:c,file:f})=>{if(!f)return;const p=document.createElement("li");p.className="clients__item";const u=document.createElement("img");u.src=`/media/clients/${f}`,u.alt=c||"",u.width=240,u.height=120,u.loading="lazy",u.decoding="async",p.append(u),t.append(p)}))}const {restoreHeroPreview,restoreWorkPreview}=prepareHomepageMedia();F();fe();me(restoreHeroPreview);ve(restoreWorkPreview);$().then(()=>{W(),D(),U(),G(),he(),Le().finally(N),we(),V(),X(),ne(),oe(),Se(),Y(),J(),K(),Ee(),Q(),document.documentElement.classList.add("is-loaded"),Z(),ee({refresh:!1}),te(),markSiteReady()});
