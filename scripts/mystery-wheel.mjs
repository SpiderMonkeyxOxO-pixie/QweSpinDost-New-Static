// Dost Discovery: the homepage wheel, built from src/content/mystery-wheel.json. A spin reveals a short
// knowledge card from /data/discovery.json (src/content/discovery.json, via scripts/compare.mjs) with a link
// to the guide section it summarises. Nothing is won, so the wording must never promise a gift, reward or payout.
import { readFileSync } from 'node:fs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Centres of the blue lights, measured on the 1254px wheel picture, clockwise from 12 o'clock.
const lights = [
  [627, 63], [725, 71], [817, 96], [904, 138], [981, 193], [1045, 257], [1104, 335], [1147, 418], [1175, 506],
  [1188, 597], [1185, 688], [1166, 778], [1129, 865], [1077, 944], [1018, 1014], [948, 1075], [869, 1124], [778, 1161],
  [679, 1181], [570, 1181], [470, 1162], [378, 1126], [299, 1075], [229, 1014], [168, 944], [117, 865], [80, 778],
  [60, 688], [57, 597], [70, 506], [99, 418], [143, 335], [202, 257], [270, 192], [350, 137], [438, 96], [530, 71],
];

// Every second light blinks together, half a beat apart from its neighbours. Each light covers its
// painted one: a dark cap for "off", then a bright blue dot with a halo for "on".
const lightLayer = () => `<svg class="mystery-wheel__lights" viewBox="0 0 1254 1254" aria-hidden="true" focusable="false">${lights.map(([x, y], i) =>
  `<g class="mystery-wheel__light${i % 2 ? ' mystery-wheel__light--b' : ''}" transform="translate(${x} ${y})"><circle class="mystery-wheel__light-off" r="14"/><g class="mystery-wheel__light-on"><circle class="mystery-wheel__light-halo" r="26"/><circle class="mystery-wheel__light-core" r="10"/></g></g>`).join('')}</svg>`;

// Glitter points on the gift boxes picture, as percentages of its width and height, with size, delay and length.
const glitter = [
  [43, 16, 20, 0, 2.2], [40, 40, 14, 0.9, 1.8], [49, 72, 10, 1.5, 2.4], [22, 25, 14, 0.4, 2], [16, 49, 11, 1.7, 2.3],
  [7, 62, 9, 0.7, 1.7], [28, 59, 13, 1.2, 2.1], [57, 52, 12, 0.2, 1.9], [62, 29, 15, 1.4, 2.5], [67, 45, 9, 0.5, 1.6],
  [77, 39, 19, 1, 2.2], [72, 62, 11, 1.9, 2], [90, 49, 13, 0.3, 2.4], [85, 71, 9, 1.1, 1.8],
];
const sparkle = ([x, y, size, delay, length]) => `<i style="left:${x}%;top:${y}%;--s:${size}px;--d:${delay}s;--t:${length}s"></i>`;

// Only an .apk file on this site or on an https address is accepted. Anything else stops the build.
function apkLink(url) {
  if (!url) return '';
  if (!/^(https:\/\/|\/(?!\/))[^\s]+\.apk$/.test(url)) {
    throw new Error('apkUrl in src/content/mystery-wheel.json must be an https or site-relative address ending in .apk');
  }
  return url;
}

export function mysteryWheel() {
  const c = JSON.parse(readFileSync(new URL('../src/content/mystery-wheel.json', import.meta.url), 'utf8'));
  const { wheel, stand, pointer, gifts } = c.images;
  const url = apkLink(c.apkUrl);
  const icon = '<svg aria-hidden="true"><use href="#i-android"/></svg>';
  const download = url
    ? `<a class="button mystery-wheel-popup__download" href="${esc(url)}" download rel="noopener" data-mystery-download>${icon}Download Android APK</a>`
    : `<button type="button" class="button mystery-wheel-popup__download" disabled>${icon}Download Android APK</button>`;

  return `<div class="mystery-wheel-spotlights" aria-hidden="true"><span><i></i></span><span><i></i></span><span><i></i></span><span><i></i></span></div>
<div class="discovery-head">
  <h2 class="mystery-wheel-title" id="discovery-title">Dost Discovery</h2>
  <p class="mystery-wheel__note" id="mystery-wheel-note">Random knowledge cards. No prizes.</p>
  <p class="discovery-message" data-discovery-message role="status" hidden></p>
  <div class="discovery-head__links">
    <a class="discovery-browse" href="/games/">Browse game guides</a>
    <button type="button" class="discovery-lite" aria-pressed="false" hidden><span class="discovery-lite__switch" aria-hidden="true"></span>Lite mode</button>
  </div>
</div>
<div class="mystery-wheel" data-state="loading" data-spin-seconds="${Number(c.spinSeconds)}" data-rotations="${Number(c.rotations)}" data-segments="${Number(c.segments)}" data-start-angle="${Number(c.startAngle)}" data-popup-ms="${Number(c.popupMs)}" style="--mystery-wheel-start:${Number(c.startAngle)}deg;--mystery-wheel-popup-time:${Number(c.popupMs)}ms">
  <div class="mystery-wheel__stage" aria-hidden="true">
    <span class="mystery-wheel__aura"></span>
    <img class="mystery-wheel__stand" src="${esc(stand)}" width="1100" height="458" alt="" loading="lazy" decoding="async">
    <div class="mystery-wheel__disc">
      <div class="mystery-wheel__wheel">
        <img class="mystery-wheel__art" src="${esc(wheel)}" width="1000" height="1000" alt="" loading="lazy" decoding="async">
        ${lightLayer()}
      </div>
      <span class="mystery-wheel__rim"></span>
      <span class="mystery-wheel__segment"></span>
    </div>
    <img class="mystery-wheel__pointer" src="${esc(pointer)}" width="320" height="292" alt="" loading="lazy" decoding="async">
    <div class="mystery-wheel__gifts">
      <img src="${esc(gifts)}" width="1200" height="400" alt="" loading="lazy" decoding="async">
      <span class="mystery-wheel__glitter">${glitter.map(sparkle).join('')}</span>
    </div>
    <button type="button" class="mystery-wheel__spin" tabindex="-1" disabled></button>
    <span class="mystery-wheel__particles"></span>
  </div>
  <div class="mystery-wheel__bar">
    <button type="button" class="button discovery-start" aria-describedby="mystery-wheel-note" disabled>Discover a tip</button>
    <button type="button" class="button discovery-retry" hidden>Try again</button>
    <button type="button" class="mystery-wheel__effects" aria-label="Pause wheel lights and glitter" hidden><svg aria-hidden="true"><use href="#i-pause"/></svg></button>
  </div>
  <p class="visually-hidden" role="status" data-mystery-status></p>
  <dialog class="mystery-wheel-popup discovery-card" aria-labelledby="discovery-card-title">
    <button type="button" class="mystery-wheel-popup__close" aria-label="Close"></button>
    <div class="mystery-wheel-popup__panel">
      <p class="discovery-card__topic" data-card-topic></p>
      <h2 class="discovery-card__title" id="discovery-card-title" tabindex="-1" data-card-title></h2>
      <div class="discovery-card__body" data-card-body></div>
      <p class="discovery-card__draft" data-card-draft hidden>Draft for review: this card has not been approved for publication yet.</p>
      <a class="button discovery-card__guide" href="/games/" data-card-guide>Read the full guide</a>
      <button type="button" class="button discovery-card__next">Discover another tip</button>
      <p class="mystery-wheel-popup__text">Random knowledge cards. No prize is awarded by this wheel.</p>
      ${download}
      <p class="mystery-wheel-popup__state" data-mystery-download-state role="status">${url ? 'Downloads the SpinDost Android APK file.' : 'Not available yet. The Android app is still in development.'}</p>
      <p class="mystery-wheel-popup__small">APK files are for Android devices only and do not install on iPhone or iPad. For adults 18 and over.</p>
    </div>
  </dialog>
</div>`;
}
