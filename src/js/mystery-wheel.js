// Dost Discovery. A spin reveals one short knowledge card with a link to the guide section it summarises.
// Nothing is won and nothing downloads without a click. Order of work on every accepted start:
//   lock the start control → pick and keep the card → play the spin (about 2s) → show that same card.
// The card is never drawn again after the animation, so the motion has no say in what appears.
// States: loading → idle → (preparing →) spinning → settling → revealing → completed → idle
//         plus error (retry offered) and empty (no published cards: the wheel is switched off).
const root = document.querySelector('.mystery-wheel');

if (root && typeof HTMLDialogElement === 'function') {
  const find = (selector) => root.querySelector(selector);
  const wheel = find('.mystery-wheel__wheel');
  const pointer = find('.mystery-wheel__pointer');
  const hub = find('.mystery-wheel__spin');
  const start = find('.discovery-start');
  const retry = find('.discovery-retry');
  const message = document.querySelector('[data-discovery-message]');
  const particles = find('.mystery-wheel__particles');
  const status = find('[data-mystery-status]');
  const popup = find('.mystery-wheel-popup');
  const close = find('.mystery-wheel-popup__close');
  const next = find('.discovery-card__next');
  const download = find('[data-mystery-download]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Lite mode: no spin, no lights or glitter. On by itself when the device asks for reduced motion.
  const liteButton = document.querySelector('.discovery-lite');
  const LITE_KEY = 'spindost-lite';
  const still = () => reduced.matches || root.classList.contains('is-lite');
  const setting = (name) => Number(root.dataset[name]);
  const segment = 360 / setting('segments');
  const KEY = 'spindost-discovery';
  let angle = setting('startAngle');
  let timers = [];
  let motion = null;
  let frameId = 0;
  let collection = null; // { contentVersion, cards }
  let loading = null;
  let current = null; // the card kept for the running operation
  let wantsSpin = false;

  const state = (name) => { root.dataset.state = name; };
  const is = (...names) => names.includes(root.dataset.state);
  const later = (run, ms) => timers.push(setTimeout(run, ms));
  const stopTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const note = (text) => { message.textContent = text; message.hidden = !text; };

  // ---------- Content ----------
  // Small same-origin file, fetched when the wheel nears the screen or on the first press.
  function prepare() {
    if (collection) return Promise.resolve(collection);
    if (loading) return loading;
    loading = fetch('/data/discovery.json')
      .then((response) => {
        if (!response.ok) throw new Error(String(response.status));
        return response.json();
      })
      .then((data) => {
        const cards = (Array.isArray(data.cards) ? data.cards : [])
          .filter((c) => c.id && c.topic && c.title && c.paragraphs?.length && c.guide?.url?.startsWith('/'));
        collection = { contentVersion: String(data.contentVersion), cards };
        ready();
        return collection;
      })
      .catch(() => {
        loading = null;
        failed();
        return null;
      });
    return loading;
  }

  function ready() {
    retry.hidden = true;
    if (!collection.cards.length) {
      // No published card: the wheel is switched off and the guides link remains.
      state('empty');
      start.disabled = true;
      hub.disabled = true;
      note('No tips are published yet. Browse the game guides instead.');
      return;
    }
    if (is('loading', 'error', 'preparing')) state('idle');
    start.disabled = false;
    hub.disabled = false;
    note('');
    if (wantsSpin) {
      wantsSpin = false;
      begin();
    }
  }

  function failed() {
    wantsSpin = false;
    state('error');
    start.disabled = true;
    hub.disabled = true;
    retry.hidden = false;
    note('The tips could not be loaded.');
    status.textContent = 'The tips could not be loaded. Try again, or browse the game guides.';
  }

  // ---------- Shuffle bag, kept for this tab ----------
  // Every card appears once per round; a new round never opens with the card that closed the last one.
  const storage = {
    read() { try { return JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); } catch { return null; } },
    write(value) { try { sessionStorage.setItem(KEY, JSON.stringify(value)); } catch { /* this page only */ } },
  };
  let bag = null;

  function loadBag() {
    if (bag) return bag;
    const ids = new Set(collection.cards.map((c) => c.id));
    const saved = storage.read();
    // Cards removed or replaced since the order was saved are dropped.
    bag = saved && Array.isArray(saved.queue)
      ? { version: collection.contentVersion, queue: saved.queue.filter((id) => ids.has(id)), last: ids.has(saved.last) ? saved.last : null }
      : { version: collection.contentVersion, queue: [], last: null };
    return bag;
  }

  function shuffle(list) {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function draw() {
    const { cards } = collection;
    if (cards.length === 1) return cards[0]; // nothing to shuffle
    const b = loadBag();
    if (!b.queue.length) {
      b.queue = shuffle(cards.map((c) => c.id));
      if (b.queue[0] === b.last) {
        const swap = 1 + Math.floor(Math.random() * (b.queue.length - 1));
        [b.queue[0], b.queue[swap]] = [b.queue[swap], b.queue[0]];
      }
    }
    const id = b.queue.shift();
    b.last = id;
    storage.write(b);
    return cards.find((c) => c.id === id);
  }

  // ---------- Card ----------
  function fill(card) {
    find('[data-card-topic]').textContent = card.topic;
    find('[data-card-title]').textContent = card.title;
    find('[data-card-body]').replaceChildren(...card.paragraphs.map((text) => {
      const p = document.createElement('p');
      p.textContent = text;
      return p;
    }));
    find('[data-card-draft]').hidden = !card.draft;
    const guide = find('[data-card-guide]');
    guide.href = card.guide.url;
    guide.setAttribute('aria-label', `Read the full guide: ${card.guide.title}`);
  }

  // ---------- Motion ----------
  // Share of the whole turn covered at t on a 5-unit scale: eases in, holds, eases out to a standstill.
  const progress = (t) => {
    const [rise, hold, fall] = [0.8, 1, 3.2];
    const total = rise / 2 + hold + fall / 2;
    if (t <= rise) {
      const x = t / rise;
      return (rise * (x ** 3 - x ** 4 / 2)) / total;
    }
    if (t <= rise + hold) return (rise / 2 + t - rise) / total;
    const u = Math.min((t - rise - hold) / fall, 1);
    return (rise / 2 + hold + fall * (u - u ** 3 + u ** 4 / 2)) / total;
  };

  const burst = () => {
    for (let i = 0; i < 14; i += 1) {
      const dot = document.createElement('i');
      const direction = (i / 14) * 2 * Math.PI;
      dot.style.setProperty('--x', `${Math.round(Math.cos(direction) * (70 + (i % 3) * 25))}px`);
      dot.style.setProperty('--y', `${Math.round(Math.sin(direction) * (70 + (i % 3) * 25))}px`);
      particles.append(dot);
    }
    later(() => particles.replaceChildren(), 1000);
  };

  function stopMotion() {
    cancelAnimationFrame(frameId);
    if (motion) {
      motion.onfinish = null;
      motion.cancel();
      motion = null;
    }
    wheel.style.transform = `rotate(${angle}deg)`;
    pointer.style.transform = '';
  }

  function openCard() {
    if (!is('revealing')) return;
    state('completed');
    if (!popup.open) popup.showModal();
    popup.getBoundingClientRect(); // lets the entrance transition start from the closed style
    popup.classList.add('is-open');
    find('[data-card-title]').focus();
  }

  // Shows the card that was kept when the spin began. Runs once per operation, whichever signal comes first.
  function reveal() {
    if (!is('spinning', 'settling')) return;
    stopTimers();
    stopMotion();
    state('revealing');
    fill(current);
    status.textContent = `Tip: ${current.title}`;
    if (!still()) burst();
    later(openCard, still() ? 0 : 500);
  }

  function spin() {
    const from = angle;
    // All segments carry the same picture, so any centre will do; it says nothing about the card.
    const centre = (Math.floor(Math.random() * setting('segments')) + 0.5) * segment;
    const turn = setting('rotations') * 360 + ((((centre - from) % 360) + 360) % 360);
    angle = from + turn;
    const duration = setting('spinSeconds') * 1000;
    const angleAt = (elapsed) => from + turn * progress((elapsed / duration) * 5);
    const steps = 120;
    motion = wheel.animate(
      Array.from({ length: steps + 1 }, (_, i) => ({ transform: `rotate(${angleAt((i / steps) * duration)}deg)` })),
      { duration, fill: 'forwards' },
    );
    motion.onfinish = reveal;
    // Fallback if the finish event never arrives (for example in a background tab): never spin forever.
    later(reveal, duration + 1500);

    let passed = Math.floor(from / segment);
    let tickedAt = -1000;
    const frame = (now) => {
      if (!motion || !is('spinning', 'settling')) return;
      const elapsed = Math.min(Number(motion.currentTime ?? 0), duration);
      const crossed = Math.floor(angleAt(elapsed) / segment);
      if (crossed !== passed) {
        passed = crossed;
        tickedAt = now;
      }
      const since = now - tickedAt;
      const kick = -11 * Math.min(since / 18, 1) * Math.exp(-Math.max(since - 18, 0) / 60);
      pointer.style.transform = `rotate(${kick.toFixed(2)}deg)`;
      if (elapsed >= duration * 0.9 && is('spinning')) state('settling');
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
  }

  // One accepted press = one card. Presses while busy are ignored.
  function begin() {
    if (!is('idle')) return;
    start.setAttribute('aria-disabled', 'true');
    hub.setAttribute('aria-disabled', 'true');
    current = draw();
    state('spinning');
    // Reduced motion, or only one card: show it at once.
    if (still() || collection.cards.length === 1) {
      reveal();
      return;
    }
    spin();
  }

  function press() {
    if (is('loading', 'error')) {
      if (is('error')) return;
      // Pressed before the tips arrived: say so, then carry on once they are ready.
      state('preparing');
      wantsSpin = true;
      note('Preparing tips…');
      prepare();
      return;
    }
    begin();
  }

  // ---------- Controls ----------
  start.addEventListener('click', press);
  hub.addEventListener('click', press);
  retry.addEventListener('click', () => {
    retry.hidden = true;
    state('loading');
    note('Preparing tips…');
    prepare();
  });

  // Closing stops everything and returns to the wheel. Nothing starts by itself.
  let closing = false;
  let thenSpin = false;
  const finish = () => {
    stopTimers();
    stopMotion();
    closing = false;
    popup.classList.remove('is-open');
    particles.replaceChildren();
    download?.removeAttribute('aria-disabled');
    start.removeAttribute('aria-disabled');
    hub.removeAttribute('aria-disabled');
    current = null;
    state('idle');
    start.focus({ preventScroll: true });
    if (thenSpin) {
      thenSpin = false;
      begin();
    }
  };
  const dismiss = () => {
    if (!popup.open || closing) return;
    closing = true;
    popup.classList.remove('is-open');
    later(() => popup.close(), still() ? 0 : setting('popupMs'));
  };
  close.addEventListener('click', dismiss);
  // "Discover another tip" is its own press: close this card, then start one new operation.
  next.addEventListener('click', () => {
    thenSpin = true;
    dismiss();
  });
  popup.addEventListener('click', (event) => { if (event.target === popup) dismiss(); });
  popup.addEventListener('cancel', (event) => { event.preventDefault(); dismiss(); });
  popup.addEventListener('close', finish);

  // Back from another tab mid-spin: show the card already kept, never a new one.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && is('spinning', 'settling') && (!motion || motion.playState === 'finished')) reveal();
  });

  // The link downloads in the browser's usual way. Repeat clicks are ignored for a few seconds.
  download?.addEventListener('click', (event) => {
    if (download.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      return;
    }
    download.setAttribute('aria-disabled', 'true');
    find('[data-mystery-download-state]').textContent = 'Download requested. Check your browser’s downloads.';
    later(() => download.removeAttribute('aria-disabled'), 4000);
  });

  // Pause button for the lights and glitter. Not needed when the device already stops motion.
  const effects = find('.mystery-wheel__effects');
  const setLite = (on, save) => {
    root.classList.toggle('is-lite', on);
    liteButton.setAttribute('aria-pressed', String(on));
    effects.hidden = on;
    if (save) {
      try {
        if (on) sessionStorage.setItem(LITE_KEY, '1');
        else sessionStorage.removeItem(LITE_KEY);
      } catch { /* this page only */ }
    }
  };
  if (!reduced.matches) {
    effects.hidden = false;
    effects.addEventListener('click', () => {
      const still = root.classList.toggle('is-still');
      effects.setAttribute('aria-label', still ? 'Play wheel lights and glitter' : 'Pause wheel lights and glitter');
      effects.querySelector('use').setAttribute('href', still ? '#i-play' : '#i-pause');
    });
  }
  // Lite mode switch. In lite mode the pause button is not needed: nothing moves.
  if (liteButton && !reduced.matches) {
    liteButton.hidden = false;
    let saved = false;
    try { saved = sessionStorage.getItem(LITE_KEY) === '1'; } catch { /* none */ }
    setLite(saved, false);
    liteButton.addEventListener('click', () => setLite(liteButton.getAttribute('aria-pressed') !== 'true', true));
  }

  // The start button works from the first press: before the tips load it shows a preparing state.
  start.disabled = false;
  hub.disabled = false;

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => root.classList.toggle('is-offscreen', !entry.isIntersecting)).observe(root);
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      prepare();
      near.disconnect();
    }, { rootMargin: '400px' });
    near.observe(root);
  } else prepare();
}
