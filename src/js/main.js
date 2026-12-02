import './mystery-wheel.js';
import './compare.js';
import './offer-popup.js';
import './agent-live.js';

const menu = document.getElementById('menu');
const opener = document.querySelector('[data-menu-open]');

// Without JavaScript the Menu link jumps to the footer links instead.
if (menu && opener && typeof menu.showModal === 'function') {
  opener.setAttribute('role', 'button');
  opener.setAttribute('aria-haspopup', 'dialog');

  const open = (event) => {
    event.preventDefault();
    menu.showModal();
  };
  opener.addEventListener('click', open);
  opener.addEventListener('keydown', (event) => {
    if (event.key === ' ') open(event);
  });

  menu.addEventListener('click', (event) => {
    // Close on the close button, any link, or a tap on the backdrop.
    if (event.target === menu || event.target.closest('[data-menu-close], a')) menu.close();
  });

  matchMedia('(min-width: 900px)').addEventListener('change', (query) => {
    if (query.matches && menu.open) menu.close();
  });
}

// Search has no backend yet. The query is written with textContent, never as HTML.
const status = document.querySelector('[data-search-status]');
if (status) {
  const query = new URLSearchParams(location.search).get('q')?.trim().slice(0, 80);
  if (query) {
    document.getElementById('q').value = query;
    status.textContent = `No search service is connected yet, so there are no results for “${query}”.`;
  }
}

// Homepage images below the hero (lazy images, the welcome art, the New Games light, the wheel background) wait
// until the hero, the homepage's largest paint, is on screen, so they do not share bandwidth with it. Their
// addresses sit in data-src / data-srcset / data-art (scripts/home.mjs holdLazyImages); CSS hides the wheel
// background until .decor-ready. Without script these images are not shown.
const releaseDecor = () => {
  const root = document.documentElement;
  if (root.classList.contains('decor-ready')) return;
  root.classList.add('decor-ready');
  document.dispatchEvent(new Event('spindost:painted')); // public/gtm-init.js starts Tag Manager on this
  // <source> first, so each <picture> picks its file once.
  document.querySelectorAll('source[data-srcset]').forEach((source) => {
    source.srcset = source.dataset.srcset;
    source.removeAttribute('data-srcset');
  });
  document.querySelectorAll('img[data-src]').forEach((img) => {
    if (img.dataset.srcset) img.srcset = img.dataset.srcset;
    img.src = img.dataset.src;
    img.removeAttribute('data-src');
    img.removeAttribute('data-srcset');
  });
  document.querySelectorAll('[data-art]').forEach((el) => {
    el.style.setProperty('--art', `url("${el.dataset.art}")`);
    el.classList.add('has-art');
  });
};
// Released once the hero has been painted, not merely downloaded: on a fast connection the image arrives well
// before the first paint, and anything requested before that paint competes with it.
const heroImage = document.querySelector('.slide__image');
if (!heroImage) {
  releaseDecor();
} else {
  const release = () => setTimeout(releaseDecor, 0);
  if (PerformanceObserver.supportedEntryTypes?.includes('largest-contentful-paint')) {
    new PerformanceObserver((list, observer) => {
      if (list.getEntries().some((entry) => entry.element === heroImage)) {
        observer.disconnect();
        release();
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } else if (heroImage.complete) {
    requestAnimationFrame(release); // browsers without the paint timing API: after the next frame
  } else {
    heroImage.addEventListener('load', () => requestAnimationFrame(release), { once: true });
  }
  heroImage.addEventListener('error', releaseDecor, { once: true });
  addEventListener('scroll', releaseDecor, { once: true, passive: true }); // never hold back what the visitor scrolls to
  // Safety net, in case the hero is not the largest paint (an unusual screen) or never reports one.
  addEventListener('load', () => setTimeout(releaseDecor, 2500), { once: true });
}

// Banner slides: native sideways scrolling, with arrows and a slow auto-advance on top.
const banner = document.querySelector('.banner');
if (banner) {
  const track = banner.querySelector('.banner__track');
  const controls = banner.querySelector('.banner__controls');
  const pause = controls.querySelector('[data-banner="pause"]');
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = (step) => {
    const count = track.children.length;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    track.scrollTo({ left: ((index + step + count) % count) * track.clientWidth });
  };
  const label = () => {
    pause.setAttribute('aria-label', paused ? 'Play slides' : 'Pause slides');
    pause.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
  };
  controls.hidden = false;
  label();
  controls.addEventListener('click', (event) => {
    const button = event.target.closest('[data-banner]');
    if (!button) return;
    if (button === pause) {
      paused = !paused;
      label();
    } else go(Number(button.dataset.banner));
  });
  // Rest while someone is pointing at, touching or tabbing through the slides.
  setInterval(() => {
    if (!paused && !document.hidden && !banner.matches(':hover, :focus-within')) go(1);
  }, 6000);
}

// Pause button for the floating artwork. Not offered when motion is already switched off by the device.
const floating = document.querySelector('.welcome__pause');
if (floating && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  floating.hidden = false;
  floating.addEventListener('click', () => {
    const paused = floating.closest('.welcome__art').classList.toggle('is-paused');
    floating.setAttribute('aria-pressed', String(paused));
    floating.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
  });
}

// Inquiry form: no server, so the message is handed to the visitor's own email app.
const inquiry = document.querySelector('[data-inquiry]');
if (inquiry) {
  inquiry.hidden = false;
  inquiry.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(inquiry);
    const line = (label, key) => `${label}: ${String(data.get(key) ?? '').trim()}`;
    const body = [line('Name', 'name'), line('Channel link', 'channel'), line('Email', 'email'), '', String(data.get('message')).trim()].join('\n');
    location.href = `mailto:SpindostOfficialAgent@gmail.com?subject=${encodeURIComponent('Agent inquiry')}&body=${encodeURIComponent(body)}`;
    inquiry.querySelector('[role=status]').textContent = 'Your email app should open now. If it does not, email SpindostOfficialAgent@gmail.com.';
  });
}

// Scroll and entrance animation. Skipped entirely when the device asks for reduced motion,
// and content is only hidden by script, so nothing disappears without it.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  // Only the important moments: section titles, headline artwork and figures, and the game and news cards.
  const selector = '.section-title, .welcome h2, .offers h2, .news h2, .agent h2, .inquiry h2, .welcome__art, .stats > div, .category, .card, .news-card, .agent__art, .inquiry__form, .scan-me, .agent__cloud, .newest h2, .posters';
  const targets = [...document.querySelectorAll(selector)];
  const figures = new Map(targets.filter((el) => el.matches('.stats > div')).map((el) => [el, Number(el.querySelector('dd').textContent)]));
  const countUp = (element) => {
    const figure = element.querySelector('dd');
    const end = figures.get(element);
    const start = performance.now();
    const step = (now) => {
      const t = Math.max(0, Math.min((now - start) / 1100, 1));
      figure.textContent = String(Math.round(end * (1 - (1 - t) ** 3)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // Pop in once well inside the screen; pop out near the top or bottom edge. The gap between
  // the two zones stops an element flickering when it sits on a boundary.
  const entering = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting || entry.target.classList.contains('is-in')) return;
      entry.target.classList.add('is-in');
      if (figures.has(entry.target)) countUp(entry.target);
    });
  }, { rootMargin: '-110px 0px -9% 0px' });
  const leaving = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) entry.target.classList.remove('is-in');
    });
  }, { rootMargin: '-80px 0px -3% 0px' });
  targets.forEach((element) => {
    element.style.setProperty('--order', String([...element.parentElement.children].indexOf(element) % 4));
    element.classList.add('reveal');
    entering.observe(element);
    leaving.observe(element);
  });
  // The last items of a page can never scroll further up, so show them once the end is reached.
  addEventListener('scroll', () => {
    if (innerHeight + scrollY < document.documentElement.scrollHeight - 4) return;
    targets.filter((el) => el.getBoundingClientRect().top < innerHeight).forEach((el) => el.classList.add('is-in'));
  }, { passive: true });

  document.documentElement.classList.add('animate');
}

// RTP rows move only once this script has put a pause button on the page.
const rtp = document.querySelector('.rtp');
if (rtp && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const pause = rtp.querySelector('.rtp__pause');
  pause.hidden = false;
  rtp.classList.add('is-running');
  pause.addEventListener('click', () => {
    const paused = rtp.classList.toggle('is-paused');
    pause.setAttribute('aria-label', paused ? 'Play RTP carousel' : 'Pause RTP carousel');
    pause.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
  });
}

// New games carousel: native swiping, with arrow buttons on top.
const posters = document.querySelector('.posters');
if (posters) {
  const track = posters.querySelector('.posters__track');
  const [previous, next] = posters.querySelectorAll('[data-posters]');
  const update = () => {
    previous.disabled = track.scrollLeft < 4;
    next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
  };
  [previous, next].forEach((button) => {
    button.hidden = false;
    button.addEventListener('click', () => track.scrollBy({ left: Number(button.dataset.posters) * track.clientWidth }));
  });
  track.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  // Measuring now would force a layout of the whole page before its first paint; the carousel starts at the
  // beginning, so "previous" is off until the first measurement, taken after the page has painted.
  previous.disabled = true;
  requestAnimationFrame(() => setTimeout(update, 0));

  // Moves on by one card every three seconds and returns to the start after the last one.
  const section = posters.closest('.newest');
  const pause = section.querySelector('.posters__pause');
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false;
  let touchedAt = 0;
  const label = () => {
    pause.setAttribute('aria-label', paused ? 'Play carousel' : 'Pause carousel');
    pause.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause');
    section.classList.toggle('is-still', paused);
  };
  pause.hidden = false;
  label();
  pause.addEventListener('click', () => {
    paused = !paused;
    label();
  });
  ['pointerdown', 'touchstart', 'wheel'].forEach((type) => posters.addEventListener(type, () => { touchedAt = Date.now(); }, { passive: true }));
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    section.classList.toggle('is-lit', visible); // the glow only animates while on screen
  }).observe(track);
  setInterval(() => {
    const busy = posters.matches(':hover') || posters.contains(document.activeElement) || Date.now() - touchedAt < 4000;
    if (paused || !visible || busy || document.hidden) return;
    const card = track.firstElementChild;
    const step = card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap);
    const atEnd = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
    track.scrollTo({ left: atEnd ? 0 : track.scrollLeft + step });
  }, 3000);
}
