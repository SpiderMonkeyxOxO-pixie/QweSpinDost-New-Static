// SIMULATION for design review. Loaded by the local dev server and by `npm run build:demo` (see vite.config.js),
// never by the normal build. Nothing here is real. Live figures come from src/js/agent-live.js.
import xml from './agents-sample.xml?raw';
import './agent-simulation.css';
import groups from './avatar-groups.json';

// Avatar photos are imported here, so like the rest of this file they never reach a build.
const photos = Object.fromEntries(Object.entries(import.meta.glob('./avatars/*.webp', { eager: true, query: '?url', import: 'default' }))
  .map(([path, url]) => [Number(path.match(/(\d+)\.webp$/)[1]), url]));
// Each first name has a set of photos; neighbours in the list get different photos from that set.
const photoFor = (p) => {
  const group = groups.groups.find((g) => g.names.includes(p.name.split(/\s+/)[0]));
  return group ? photos[group.photos[(p.rank - 1) % group.photos.length]] : undefined;
};

const KEY = 'spindost-agent-sim-v2';
const START = { commissionPaise: 13259000, agents: 142783, conversionHundredths: 1864 };
const VISIBLE = 1;
const section = document.querySelector('.overview');

// The data is an Excel XML sheet with a header row, then: rank, agent name, commission in rupees.
const people = [...new DOMParser().parseFromString(xml, 'application/xml').getElementsByTagName('Row')].slice(1)
  .map((row) => [...row.getElementsByTagName('Data')].map((cell) => cell.textContent.trim()))
  .map(([rank, name, amount]) => ({ rank: Number(rank), name, basePaise: Number(amount) * 100 }))
  .filter((p) => p.name && Number.isFinite(p.basePaise));

const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const money = (paise) => rupees.format(paise / 100);
const indiaDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const between = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

const fresh = () => ({ day: indiaDay(), ...START, gains: {} });
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    const ok = saved && ['commissionPaise', 'agents', 'conversionHundredths'].every((k) => Number.isSafeInteger(saved[k])) && typeof saved.gains === 'object';
    return ok ? { ...saved, agents: Math.max(saved.agents, START.agents) } : fresh();
  } catch {
    return fresh();
  }
}
const state = load();
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage is optional */ }
};
// A new reporting day in India restarts today's commission and each agent's gain for the day.
function rollOver() {
  if (state.day === indiaDay()) return false;
  Object.assign(state, { day: indiaDay(), commissionPaise: START.commissionPaise, gains: {} });
  save();
  return true;
}

if ((import.meta.env.DEV || import.meta.env.MODE === 'demo') && section && people.length) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const cell = (name) => section.querySelector(`[data-stat="${name}"]`);
  section.classList.add('is-simulated');

  const number = (name, text) => {
    const target = cell(name);
    target.innerHTML = '<span class="sim-number"></span>';
    target.firstChild.textContent = text;
    return target.firstChild;
  };
  const commission = number('commission', money(state.commissionPaise));
  const agents = number('agents', whole.format(state.agents));
  const conversion = number('conversion', `${(state.conversionHundredths / 100).toFixed(2)}%`);
  const meter = () => cell('conversion').style.setProperty('--meter', `${Math.min(state.conversionHundredths / 100, 100)}%`);
  meter();

  // Counts from the old value to the new one.
  const running = new WeakMap();
  const count = (element, from, to, format) => {
    cancelAnimationFrame(running.get(element));
    if (still.matches || document.hidden) {
      element.textContent = format(to);
      return;
    }
    const began = performance.now();
    const step = (now) => {
      const t = Math.min((now - began) / 900, 1);
      element.textContent = format(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
      if (t < 1) running.set(element, requestAnimationFrame(step));
    };
    running.set(element, requestAnimationFrame(step));
  };

  // Leaderboard: one agent at a time, sliding up and fading into the next.
  const list = document.createElement('ol');
  list.className = 'sim-board';
  list.setAttribute('aria-label', 'Leaderboard');
  cell('leaderboard').replaceChildren(list);
  let first = 0;
  const gainOf = (p) => state.gains[p.rank] ?? 0;
  const fill = (row, p) => {
    row.dataset.rank = p.rank;
    row.innerHTML = '<span class="sim-board__avatar" aria-hidden="true"></span><span class="sim-board__name"></span><span class="sim-board__amount"></span>';
    const photo = photoFor(p);
    if (photo) {
      const img = document.createElement('img');
      img.src = photo;
      img.alt = '';
      img.width = 80;
      img.height = 80;
      img.decoding = 'async';
      row.children[0].append(img);
    } else {
      row.children[0].textContent = p.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();
    }
    row.children[1].textContent = p.name;
    row.children[2].textContent = money(p.basePaise + gainOf(p));
  };
  const shown = () => Array.from({ length: VISIBLE }, (_, i) => people[(first + i) % people.length]);
  const draw = () => list.replaceChildren(...shown().map((p) => {
    const row = document.createElement('li');
    fill(row, p);
    return row;
  }));
  const rotate = () => {
    first = (first + 1) % people.length;
    if (still.matches || document.hidden || !list.firstChild.animate) {
      draw();
      return;
    }
    const next = document.createElement('li');
    fill(next, people[(first + VISIBLE - 1) % people.length]);
    list.append(next);
    const rows = [...list.children];
    const distance = rows[1].offsetTop - rows[0].offsetTop;
    const timing = { duration: 550, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' };
    const motions = rows.map((row, i) => row.animate([
      { transform: 'translateY(0)', opacity: i === VISIBLE ? 0 : 1 },
      { transform: `translateY(${-distance}px)`, opacity: i === 0 ? 0 : 1 },
    ], timing));
    motions.at(-1).onfinish = () => {
      rows[0].remove();
      motions.forEach((m) => m.cancel());
    };
  };

  const refreshDay = () => {
    if (!rollOver()) return;
    commission.textContent = money(state.commissionPaise);
    draw();
  };

  // Every rise in the total goes to exactly one agent, so the total's rise always equals the agents' gains.
  const earn = () => {
    refreshDay();
    const added = between(1500, 8500);
    const visible = shown();
    const person = visible[between(0, visible.length - 1)];
    const before = state.commissionPaise;
    state.commissionPaise += added;
    state.gains[person.rank] = gainOf(person) + added;
    save();
    count(commission, before, state.commissionPaise, money);
    const row = list.querySelector(`[data-rank="${person.rank}"]`);
    if (!row) return;
    count(row.querySelector('.sim-board__amount'), person.basePaise + gainOf(person) - added, person.basePaise + gainOf(person), money);
  };
  const join = () => {
    const before = state.agents;
    state.agents += between(1, 3);
    save();
    count(agents, before, state.agents, (v) => whole.format(v));
  };
  const convert = () => {
    const before = state.conversionHundredths;
    state.conversionHundredths += between(1, 3);
    save();
    count(conversion, before, state.conversionHundredths, (v) => `${(v / 100).toFixed(2)}%`);
    meter();
  };

  // Each figure keeps its own random timer.
  const jobs = [[earn, 15, 45], [join, 120, 300], [convert, 300, 600], [rotate, 4, 7]];
  const timers = [];
  const schedule = (index) => {
    const [run, min, max] = jobs[index];
    timers[index] = setTimeout(() => {
      run();
      schedule(index);
    }, between(min * 1000, max * 1000));
  };
  const start = () => jobs.forEach((_, i) => schedule(i));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDay(); });
  setInterval(refreshDay, 30000);

  rollOver();
  save();
  draw();
  start();
}
