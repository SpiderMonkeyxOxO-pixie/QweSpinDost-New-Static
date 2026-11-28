// Verified agent statistics. Does nothing until "apiUrl" in src/content/agent-overview.json is filled in.
// Anything missing or malformed stays "Not published yet"; nothing is estimated or filled in here.
import config from '../content/agent-overview.json';

const section = document.querySelector('.overview');
const url = section?.dataset.api || config.apiUrl;

const rupees = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(value);
const amount = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const count = (v) => Number.isSafeInteger(v) && v >= 0;

function show(data) {
  const asOf = new Date(data?.asOf);
  if (data?.verified !== true || typeof data.source !== 'string' || !data.source.trim() || Number.isNaN(asOf.getTime())) return;
  const set = (name, text) => { section.querySelector(`[data-stat="${name}"]`).textContent = text; };
  // Totals up to "asOf"; the date is printed in the source line below.
  const commission = data.commissionTotalInr ?? data.commissionTodayInr;
  if (amount(commission)) set('commission', rupees(commission));
  if (count(data.agents)) set('agents', new Intl.NumberFormat('en-IN').format(data.agents));
  // Conversion is calculated here from the two real counts, never taken as a ready-made percentage.
  const { qualifiedRegistrations: joined, referralVisits: visits } = data;
  if (count(joined) && count(visits) && visits > 0 && joined <= visits) set('conversion', `${((joined / visits) * 100).toFixed(2)}%`);
  // Only agents who agreed to be named are listed, highest commission first, one at a time.
  const leaders = Array.isArray(data.leaderboard)
    ? data.leaderboard.filter((p) => p?.consent === true && typeof p.name === 'string' && amount(p.commissionInr)).sort((a, b) => b.commissionInr - a.commissionInr)
    : [];
  if (leaders.length) board(leaders);
}

// Leaderboard: one agent at a time, sliding up into the next.
function board(leaders) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const list = document.createElement('ol');
  list.className = 'overview__board';
  list.setAttribute('aria-label', 'Leaderboard');
  section.querySelector('[data-stat="leaderboard"]').replaceChildren(list);
  const row = (p) => {
    const li = document.createElement('li');
    li.innerHTML = '<span class="overview__avatar" aria-hidden="true"></span><span class="overview__name"></span><span class="overview__amount"></span>';
    // A photo is shown only when the file names one on this site; otherwise the agent's initials.
    if (typeof p.avatar === 'string' && /^\/(?!\/)/.test(p.avatar)) {
      const img = document.createElement('img');
      Object.assign(img, { src: p.avatar, alt: '', width: 80, height: 80, decoding: 'async' });
      li.children[0].append(img);
    } else {
      li.children[0].textContent = p.name.trim().split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
    }
    li.children[1].textContent = p.name;
    li.children[2].textContent = rupees(p.commissionInr);
    return li;
  };
  let index = 0;
  list.append(row(leaders[0]));
  if (leaders.length < 2) return;
  const next = () => {
    index = (index + 1) % leaders.length;
    const incoming = row(leaders[index]);
    if (still.matches || document.hidden || !list.firstChild.animate) {
      list.replaceChildren(incoming);
      return;
    }
    list.append(incoming);
    const rows = [...list.children];
    const distance = rows[1].offsetTop - rows[0].offsetTop;
    const timing = { duration: 550, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' };
    const motions = rows.map((r, i) => r.animate([
      { transform: 'translateY(0)', opacity: i === 1 ? 0 : 1 },
      { transform: `translateY(${-distance}px)`, opacity: i === 0 ? 0 : 1 },
    ], timing));
    motions.at(-1).onfinish = () => {
      rows[0].remove();
      motions.forEach((m) => m.cancel());
    };
  };
  setInterval(next, 4500);
}

// Same-site addresses only, which is also all the content security policy allows.
if (section && /^\/(?!\/)/.test(url ?? '')) {
  fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit' })
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => data && show(data))
    .catch(() => {});
}
