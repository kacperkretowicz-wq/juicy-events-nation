export function initAgencyMotion({ gsap, ScrollTrigger, reduced }) {
  const section = document.querySelector('[data-agency]');
  if (!section) return;

  const track = section.querySelector('[data-agency-act]');
  const stage = section.querySelector('[data-agency-stage]');
  const media = section.querySelector('[data-agency-media]');
  const mediaInner = section.querySelector('[data-agency-media-inner]');
  const logo = section.querySelector('[data-agency-logo]');
  const intro = section.querySelector('[data-agency-intro]');
  const headline = section.querySelector('[data-agency-headline]');
  const light = section.querySelector('[data-agency-layer="light"]');
  const dark = section.querySelector('[data-agency-layer="dark"]');
  const edge = section.querySelector('[data-agency-edge]');
  const header = document.querySelector('[data-site-header]');
  const headerLogo = header?.querySelector('.site-header__logo img');

  if (reduced || !track || !stage || !media || !headline) {
    if (logo) logo.style.display = 'none';
    if (intro) intro.style.display = 'none';
    gsap.set([headline, headerLogo].filter(Boolean), { autoAlpha: 1 });
    return;
  }

  const mobile = matchMedia('(max-width: 820px)');
  const logoEnd = .48;
  const unit = gsap.utils.clamp(0, 1);
  const fly = gsap.parseEase('power2.inOut');
  const fade = gsap.parseEase('power1.out');
  let distance = { x: 0, y: 0, scale: 1 };
  let layerTop = 0;
  let stageHeight = 0;
  let headlineHeight = 0;
  let lift = 0;

  function measure() {
    if (logo && headerLogo) {
      const current = Object.fromEntries(['x', 'y', 'scaleX', 'scaleY']
        .map(property => [property, gsap.getProperty(logo, property)]));
      gsap.set(logo, { x: 0, y: 0, scale: 1 });
      const from = logo.getBoundingClientRect();
      const to = headerLogo.getBoundingClientRect();
      const frame = stage.getBoundingClientRect();
      if (from.width && to.width) {
        distance = { x: to.left - (from.left - frame.left), y: to.top - (from.top - frame.top), scale: to.width / from.width };
      }
      gsap.set(logo, current);
    }

    layerTop = headline.offsetTop + (dark?.offsetTop ?? 0);
    stageHeight = stage.clientHeight;
    headlineHeight = headline.offsetHeight;
    const textViewport = stageHeight - (parseFloat(getComputedStyle(stage).paddingBottom) || 0);
    const textTop = Math.max((header?.offsetHeight ?? 0) + 24, textViewport * .48 - (light?.offsetHeight ?? 0) / 2);
    lift = mobile.matches ? Math.max(0, headline.offsetTop - textTop) : 0;
  }

  function render(progress) {
    const opening = unit(progress / logoEnd);
    const flying = fly(opening);
    const docking = fade(unit((opening - .7) / .3));
    const wipe = unit((progress - logoEnd) / (1 - logoEnd));
    const up = -lift * fade(wipe);
    const entry = 12 * (1 - flying);

    if (logo) gsap.set(logo, { x: distance.x * flying, y: distance.y * flying, scale: 1 + (distance.scale - 1) * flying, autoAlpha: 1 - docking });
    if (headerLogo) gsap.set(headerLogo, { autoAlpha: docking });
    if (intro) gsap.set(intro, { autoAlpha: 1 - fade(opening) });
    gsap.set(headline, { autoAlpha: opening, yPercent: entry, y: up });
    if (mediaInner) gsap.set(mediaInner, { yPercent: 8 * progress });

    const visible = (1 - wipe) * 100;
    const edgeY = (1 - wipe) * stageHeight;
    media.style.clipPath = `inset(0 0 ${100 - visible}% 0)`;
    media.dataset.toneVisible = String(edgeY);
    if (edge) edge.style.top = `${visible}%`;
    if (dark) {
      // The wipe and both text layers use the same coordinate system, including the text's movement.
      const textY = layerTop + up + headlineHeight * entry / 100;
      dark.style.clipPath = `inset(${Math.max(0, edgeY - textY)}px 0 0 0)`;
    }
  }

  if (logo) gsap.set(logo, { transformOrigin: 'left top' });
  section.classList.add('has-agency-motion');
  measure();
  render(0);
  ScrollTrigger.create({
    trigger: track,
    start: 'top top',
    end: () => `+=${Math.max(1, track.offsetHeight - stage.offsetHeight)}`,
    scrub: true,
    invalidateOnRefresh: true,
    onUpdate: self => render(self.progress),
    onRefresh: self => {
      measure();
      render(self.progress);
    },
  });
}
