// Offer popups. Each button names its dialog in aria-controls and stays hidden until this script can open it.
const images = {
  'voucher-popup': ['board', 'free-game-voucher', 'deposit-voucher', 'promo-code'],
  'signin-popup': ['board', 'sign-in-surprise'],
  'referral-popup': ['board', 'referral-rewards'],
  'vip-popup': ['board', 'vip-level-up'],
  'freebies-popup': ['board', 'mystery-bonus', 'lucky-gullak', 'lucky-wheel'],
};

document.querySelectorAll('[data-offer-open]').forEach((opener) => {
  const popup = document.getElementById(opener.getAttribute('aria-controls'));
  if (!popup || typeof popup.showModal !== 'function') return;
  const close = popup.querySelector('.offer-popup__close');
  const scroller = popup.querySelector('.offer-popup__scroll');
  let timer;

  opener.hidden = false;
  opener.closest('li').classList.add('is-clickable');
  opener.addEventListener('click', () => {
    if (popup.open) return;
    popup.showModal();
    scroller.scrollTop = 0;
    popup.getBoundingClientRect(); // lets the entrance transition start from the closed style
    popup.classList.add('is-open');
    close.focus();
  });

  const dismiss = () => {
    if (!popup.open || !popup.classList.contains('is-open')) return;
    popup.classList.remove('is-open');
    timer = setTimeout(() => popup.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 120 : 260);
  };
  close.addEventListener('click', dismiss);
  popup.addEventListener('click', (event) => { if (event.target === popup) dismiss(); });
  popup.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismiss();
  });
  popup.addEventListener('close', () => {
    clearTimeout(timer);
    popup.classList.remove('is-open');
    opener.focus({ preventScroll: true });
  });

  // Fetch the artwork shortly before the button comes into view, so the reveal is not empty.
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      (images[popup.id] ?? []).forEach((name) => { new Image().src = `/assets/popup/${name}.webp`; });
      near.disconnect();
    }, { rootMargin: '400px' });
    near.observe(opener.closest('li'));
  }
});
