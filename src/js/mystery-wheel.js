// Decorative spin. Every stop opens the same popup; nothing is won, and nothing downloads without a click.
// States: idle → spinning → settling → revealing → completed → downloading (→ completed).
const root = document.querySelector('.mystery-wheel');

if (root && typeof HTMLDialogElement === 'function') {
  const find = (selector) => root.querySelector(selector);
  const wheel = find('.mystery-wheel__wheel');
  const pointer = find('.mystery-wheel__pointer');
  const spin = find('.mystery-wheel__spin');
  const particles = find('.mystery-wheel__particles');
  const status = find('[data-mystery-status]');
  const popup = find('.mystery-wheel-popup');
  const close = find('.mystery-wheel-popup__close');
  const download = find('[data-mystery-download]');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const setting = (name) => Number(root.dataset[name]);
  const segment = 360 / setting('segments');
  let angle = setting('startAngle');
  let timers = [];

  const state = (name) => { root.dataset.state = name; };
  const later = (run, ms) => timers.push(setTimeout(run, ms));

  // Share of the whole turn covered after t seconds, on a 5-second scale. Speed eases in (0–0.8s),
  // holds (0.8–1.8s) and eases out to a standstill (1.8–5s), with no jolt where the parts meet.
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

  const openPopup = () => {
    state('completed');
    if (popup.open) return;
    popup.showModal();
    popup.getBoundingClientRect(); // lets the entrance transition start from the closed style
    popup.classList.add('is-open');
    close.focus();
  };

  const stop = () => {
    wheel.style.transform = `rotate(${angle}deg)`;
    pointer.style.transform = '';
    state('revealing');
    status.textContent = 'The wheel has stopped. This wheel is just for fun and awards no prize.';
    if (!reduced.matches) burst();
    later(openPopup, reduced.matches ? 200 : 900);
  };

  const run = () => {
    const from = angle;
    // Any segment will do, since all of them are the same. Always stop on a segment's centre.
    const centre = (Math.floor(Math.random() * setting('segments')) + 0.5) * segment;
    const turn = setting('rotations') * 360 + ((((centre - from) % 360) + 360) % 360);
    angle = from + turn;

    if (reduced.matches) {
      stop();
      return;
    }

    const duration = setting('spinSeconds') * 1000;
    const angleAt = (elapsed) => from + turn * progress((elapsed / duration) * 5);
    // The browser runs the turn itself (off the main thread), so it stays smooth if the page is busy.
    const steps = 180;
    const motion = wheel.animate(
      Array.from({ length: steps + 1 }, (_, i) => ({ transform: `rotate(${angleAt((i / steps) * duration)}deg)` })),
      { duration, fill: 'forwards' },
    );
    motion.onfinish = () => {
      stop();
      motion.cancel();
    };

    // The pointer follows the same clock. A boundary passing under it flicks its tip, then it springs back.
    let passed = Math.floor(from / segment);
    let tickedAt = -1000;
    const frame = (now) => {
      if (motion.playState === 'finished' || motion.playState === 'idle') return;
      const elapsed = Math.min(Number(motion.currentTime ?? 0), duration);
      const crossed = Math.floor(angleAt(elapsed) / segment);
      if (crossed !== passed) {
        passed = crossed;
        tickedAt = now;
      }
      const since = now - tickedAt;
      const kick = -11 * Math.min(since / 18, 1) * Math.exp(-Math.max(since - 18, 0) / 60);
      pointer.style.transform = `rotate(${kick.toFixed(2)}deg)`;
      if (elapsed >= duration * 0.9 && root.dataset.state === 'spinning') state('settling');
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  // Pause button for the lights and glitter. Not needed when the device already stops motion.
  const effects = find('.mystery-wheel__effects');
  if (!reduced.matches) {
    effects.hidden = false;
    effects.addEventListener('click', () => {
      const still = root.classList.toggle('is-still');
      effects.setAttribute('aria-label', still ? 'Play wheel lights and glitter' : 'Pause wheel lights and glitter');
      effects.querySelector('use').setAttribute('href', still ? '#i-play' : '#i-pause');
    });
  }

  spin.disabled = false;
  spin.addEventListener('click', () => {
    if (root.dataset.state !== 'idle') return;
    // aria-disabled rather than disabled, so keyboard focus stays on the button.
    spin.setAttribute('aria-disabled', 'true');
    status.textContent = 'Spinning.';
    state('spinning');
    run();
  });

  let closing = false;
  const finish = () => {
    timers.forEach(clearTimeout);
    timers = [];
    closing = false;
    popup.classList.remove('is-open');
    particles.replaceChildren();
    download?.removeAttribute('aria-disabled');
    spin.removeAttribute('aria-disabled');
    status.textContent = '';
    state('idle');
    spin.focus({ preventScroll: true });
  };
  const dismiss = () => {
    if (!popup.open || closing) return;
    closing = true;
    popup.classList.remove('is-open');
    later(() => popup.close(), reduced.matches ? 120 : setting('popupMs'));
  };
  close.addEventListener('click', dismiss);
  popup.addEventListener('click', (event) => { if (event.target === popup) dismiss(); });
  popup.addEventListener('cancel', (event) => { event.preventDefault(); dismiss(); });
  popup.addEventListener('close', finish);

  // The link downloads in the browser's usual way. Repeat clicks are ignored for a few seconds.
  download?.addEventListener('click', (event) => {
    if (download.getAttribute('aria-disabled') === 'true') {
      event.preventDefault();
      return;
    }
    download.setAttribute('aria-disabled', 'true');
    state('downloading');
    find('[data-mystery-download-state]').textContent = 'Download requested. Check your browser’s downloads.';
    later(() => {
      download.removeAttribute('aria-disabled');
      state('completed');
    }, 4000);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => root.classList.toggle('is-offscreen', !entry.isIntersecting)).observe(root);
    // Fetch the popup picture shortly before the wheel comes into view.
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      new Image().src = popup.querySelector('img').getAttribute('src');
      near.disconnect();
    }, { rootMargin: '400px' });
    near.observe(root);
  }
}
