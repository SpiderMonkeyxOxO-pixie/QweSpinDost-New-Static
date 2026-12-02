// Google Tag Manager set-up (owner's snippet). Kept as a file because the CSP allows no inline scripts.
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());

// GTM itself starts once the page has painted its hero (owner decision, 2026-12-02). Started earlier, its
// 180 KB competed with the hero image on slow connections. src/js/main.js adds .decor-ready to <html> and fires
// "spindost:painted" at that moment (straight away on pages without a hero). Safety net: 3 s after page load.
(() => {
  const id = document.currentScript && document.currentScript.dataset.gtmId;
  if (!id) return;
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(id);
    document.head.append(script);
  };
  if (document.documentElement.classList.contains('decor-ready')) start();
  else {
    document.addEventListener('spindost:painted', start, { once: true });
    addEventListener('load', () => setTimeout(start, 3000), { once: true });
  }
})();
