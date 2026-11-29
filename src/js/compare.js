// Game comparison: pick up to two games from any card, then read their sourced details side by side.
// Three separate pieces of state, so closing the panel can never clear the selection:
//   selected  up to two game ids, in the order picked (kept in sessionStorage for this tab only)
//   panel     open or closed
//   records   loading, ready or failed, per game
// Data comes from /data/compare/<id>.json (scripts/compare.mjs). Only the two chosen games are fetched.
const toggles = () => [...document.querySelectorAll('[data-compare]')];
const KEY = 'spindost-compare';
const MAX = 2;

if (toggles().length && typeof HTMLDialogElement === 'function') {
  // Session storage may be blocked; the feature then works for this page only.
  const store = {
    memory: [],
    read() {
      try { return JSON.parse(sessionStorage.getItem(KEY) ?? '[]'); } catch { return this.memory; }
    },
    write(ids) {
      this.memory = ids;
      try {
        if (ids.length) sessionStorage.setItem(KEY, JSON.stringify(ids));
        else sessionStorage.removeItem(KEY);
      } catch { /* in-memory only */ }
    },
  };

  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const names = new Map(toggles().map((b) => [b.dataset.compare, b.querySelector('.visually-hidden')?.textContent.trim() ?? b.dataset.compare]));
  const nameOf = (id) => names.get(id) ?? id.replace(/-/g, ' ');
  const records = new Map(); // id → { state: 'loading' | 'ready' | 'error', data }
  let selected = [];
  let notice = '';
  let noticeTimer;
  let opener = null;
  let lastToggle = null;

  // Bottom bar and panel are added by script, so pages without it show plain cards.
  document.body.insertAdjacentHTML('beforeend', `
<div class="compare-bar" role="region" aria-label="Game comparison" hidden>
  <div class="compare-bar__inner wrap">
    <ul class="compare-bar__picks"></ul>
    <p class="compare-bar__hint"></p>
    <div class="compare-bar__actions">
      <button type="button" class="button compare-bar__open">Compare 2 games</button>
      <button type="button" class="compare-bar__clear">Clear all</button>
    </div>
  </div>
</div>
<p class="visually-hidden" role="status" data-compare-status></p>
<dialog class="compare-panel" aria-labelledby="compare-title">
  <div class="compare-panel__head">
    <h2 id="compare-title" tabindex="-1">Compare games</h2>
    <button type="button" class="compare-panel__close" aria-label="Close comparison"><svg aria-hidden="true"><use href="#i-close"/></svg></button>
  </div>
  <div class="compare-panel__body"></div>
  <div class="compare-panel__foot">
    <p>Published figures from each guide's sources. They are not live, can differ between operators and do not predict results. 18+ only.</p>
    <button type="button" class="compare-panel__clear">Clear all</button>
  </div>
</dialog>`);

  const bar = document.querySelector('.compare-bar');
  const picks = bar.querySelector('.compare-bar__picks');
  const hint = bar.querySelector('.compare-bar__hint');
  const openButton = bar.querySelector('.compare-bar__open');
  const status = document.querySelector('[data-compare-status]');
  const panel = document.querySelector('.compare-panel');
  const body = panel.querySelector('.compare-panel__body');

  const announce = (text) => {
    status.textContent = '';
    // A fresh text node each time, so repeated messages are read again.
    requestAnimationFrame(() => { status.textContent = text; });
  };
  const say = (text) => {
    notice = text;
    clearTimeout(noticeTimer);
    if (text) noticeTimer = setTimeout(() => { notice = ''; render(); }, 8000);
    announce(text);
  };

  // ---------- Rendering ----------
  function renderToggles() {
    for (const b of toggles()) {
      const on = selected.includes(b.dataset.compare);
      b.setAttribute('aria-pressed', String(on));
      b.hidden = false;
    }
  }

  function renderBar() {
    const count = selected.length;
    bar.hidden = !count && !notice;
    picks.innerHTML = selected.map((id) => `<li><span>${esc(nameOf(id))}</span><button type="button" class="compare-bar__remove" data-remove="${esc(id)}" aria-label="Remove ${esc(nameOf(id))} from comparison"><svg aria-hidden="true"><use href="#i-close"/></svg></button></li>`).join('');
    hint.textContent = notice || (count === 1 ? 'Select one more game' : count === 2 ? '' : '');
    hint.hidden = !hint.textContent;
    openButton.hidden = count < MAX;
    bar.querySelector('.compare-bar__clear').hidden = !count;
    // Room under the page so the bar never covers the last card.
    document.documentElement.style.setProperty('--compare-bar-space', bar.hidden ? '0px' : `${bar.offsetHeight}px`);
  }

  const labels = { developer: 'Developer', category: 'Game type', gameplay: 'Basic gameplay', rtp: 'RTP', mechanics: 'Main mechanics' };
  const date = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  function sourcesBlock(record, f) {
    if (!f.sourceIds.length) return '';
    const list = f.sourceIds.map((sid) => record.sources.find((s) => s.id === sid)).filter(Boolean);
    // Game type and gameplay summarise the whole guide; other details are matched to their own source when
    // the guide shows which one supports them.
    const note = f.sourceScope !== 'guide' ? ''
      : ['category', 'gameplay'].includes(f.key)
        ? '<p>Summarised from the guide, which draws on all of these sources.</p>'
        : '<p>Sources for the whole guide. This detail has not yet been matched to one of them.</p>';
    return `<details class="compare-sources"><summary>Sources (${list.length})<span class="visually-hidden"> for ${esc(labels[f.key])}, ${esc(record.name)}</span></summary>
      <ul>${list.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener nofollow">${esc(s.title)}</a>${s.publishedAt ? ` <span>${esc(s.publishedAt)}</span>` : ''}</li>`).join('')}</ul>
      ${f.scope ? `<p>Scope: ${esc(f.scope)}</p>` : ''}${note}</details>`;
  }

  function valueCell(record, f) {
    let value;
    if (f.status === 'unconfirmed') value = `<p class="compare-state">Not confirmed</p><p class="compare-small">${f.scope ? esc(f.scope) : 'No reliable source found yet.'}</p>`;
    else if (f.status === 'not_applicable') value = '<p class="compare-state">Not applicable</p>';
    else {
      value = `<p>${esc(f.displayValue)}</p>`;
      if (f.status === 'conflicting') value += '<p class="compare-small compare-small--differ">Sources differ. The figures above are each taken from a different listing.</p>';
      else if (f.scope && f.key !== 'category') value += `<p class="compare-small">${esc(f.scope)}</p>`;
      else if (f.key === 'category' && f.scope) value += `<p class="compare-small">Guide: ${esc(f.scope)}</p>`;
    }
    return value + sourcesBlock(record, f);
  }

  function renderPanel() {
    if (!panel.open) return;
    const slots = [0, 1].map((i) => selected[i]);
    const state = slots.map((id) => (id ? records.get(id)?.state ?? 'loading' : 'empty'));
    const head = slots.map((id) => {
      if (!id) return '<th scope="col" role="columnheader" class="compare-slot compare-slot--empty"><button type="button" class="button compare-add">Add another game</button></th>';
      const thumb = records.get(id)?.data?.thumbnailUrl;
      return `<th scope="col" role="columnheader" class="compare-slot">
        ${thumb ? `<img src="${esc(thumb)}" width="176" height="176" alt="" decoding="async">` : ''}
        <span class="compare-slot__name">${esc(nameOf(id))}</span>
        <button type="button" class="compare-slot__remove" data-remove="${esc(id)}">Remove<span class="visually-hidden"> ${esc(nameOf(id))}</span></button>
      </th>`;
    }).join('');

    if (state.includes('error')) {
      body.innerHTML = `<table class="compare-table" role="table"><caption class="visually-hidden">Selected games</caption><thead><tr role="row"><th role="columnheader" class="compare-table__corner"><span class="visually-hidden">Detail</span></th>${head}</tr></thead></table>
        <div class="compare-error" role="alert"><p>The comparison details could not be loaded. Your selection is kept.</p><button type="button" class="button compare-retry">Try again</button></div>`;
      return;
    }
    if (state.includes('loading')) {
      body.innerHTML = '<p class="compare-loading" role="status">Loading comparison…</p>';
      return;
    }
    const recs = slots.map((id) => (id ? records.get(id).data : null));
    const keys = ['developer', 'category', 'gameplay', 'rtp', 'mechanics'];
    const row = (label, cells) => `<tr role="row"><th scope="row" role="rowheader">${label}</th>${cells.map((c) => `<td role="cell">${c}</td>`).join('')}</tr>`;
    const rows = keys.map((key) => row(esc(labels[key]), recs.map((r) => (r ? valueCell(r, r.fields.find((f) => f.key === key)) : '<p class="compare-small">No game selected</p>'))));
    rows.push(row('Last checked', recs.map((r) => {
      if (!r) return '';
      const dates = [...new Set(r.fields.map((f) => f.checkedAt))];
      return `<p>${dates.map((d) => `<time datetime="${esc(d)}">${esc(date(d))}</time>`).join(', ')}</p>`;
    })));
    rows.push(row('Complete guide', recs.map((r) => (r ? `<a class="compare-guide" href="${esc(r.detailUrl)}" aria-label="Read full guide: ${esc(r.name)}">Read full guide</a>` : ''))));
    body.innerHTML = `<table class="compare-table" role="table"><caption class="visually-hidden">Details of ${slots.filter(Boolean).map(nameOf).map(esc).join(' and ')}</caption>
      <thead><tr role="row"><th role="columnheader" class="compare-table__corner"><span class="visually-hidden">Detail</span></th>${head}</tr></thead>
      <tbody>${rows.join('')}</tbody></table>`;
  }

  function render() {
    renderToggles();
    renderBar();
    renderPanel();
  }

  // ---------- Data ----------
  async function load(id) {
    const known = records.get(id);
    if (known && known.state !== 'error') return;
    records.set(id, { state: 'loading' });
    try {
      const response = await fetch(`/data/compare/${encodeURIComponent(id)}.json`);
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      if (data.id !== id || !Array.isArray(data.fields)) throw new Error('bad record');
      names.set(id, data.name);
      records.set(id, { state: 'ready', data });
    } catch {
      records.set(id, { state: 'error' });
    }
    if (selected.includes(id)) render();
  }
  const loadSelected = () => selected.forEach(load);

  // ---------- Actions ----------
  const save = () => store.write(selected);

  function openPanel(from) {
    opener = from ?? document.activeElement;
    if (!panel.open) {
      panel.showModal();
      body.scrollTop = 0;
    }
    loadSelected();
    render();
    panel.querySelector('#compare-title').focus();
  }

  function closePanel(focusTarget) {
    if (panel.open) panel.close();
    const target = [focusTarget, opener, lastToggle, toggles().find((b) => b.offsetParent)]
      .find((el) => el?.isConnected && !el.hidden && el.offsetParent !== null);
    target?.focus({ preventScroll: !focusTarget });
  }

  function toggle(id, button) {
    lastToggle = button;
    if (selected.includes(id)) {
      selected = selected.filter((x) => x !== id);
      notice = '';
      announce(`${nameOf(id)} removed from comparison.`);
    } else if (selected.length >= MAX) {
      say('Compare up to 2 games. Remove one first.');
      render();
      return;
    } else {
      selected = [...selected, id];
      notice = '';
      announce(selected.length === 1 ? `${nameOf(id)} selected. Select one more game.` : `${nameOf(id)} selected.`);
      // Opens by itself only when this choice brings the count from one to two.
      if (selected.length === MAX) {
        save();
        notice = '';
        render();
        openPanel(button);
        return;
      }
    }
    save();
    render();
  }

  function remove(id) {
    selected = selected.filter((x) => x !== id);
    save();
    notice = '';
    announce(`${nameOf(id)} removed from comparison.`);
    render();
  }

  function clearAll() {
    selected = [];
    save();
    notice = '';
    announce('Comparison cleared.');
    const wasOpen = panel.open;
    render();
    if (wasOpen) closePanel();
    else (lastToggle?.isConnected ? lastToggle : toggles()[0])?.focus({ preventScroll: true });
  }

  document.addEventListener('click', (event) => {
    const t = event.target.closest('[data-compare]');
    if (t) {
      event.preventDefault();
      toggle(t.dataset.compare, t);
    }
  });

  bar.addEventListener('click', (event) => {
    const removeButton = event.target.closest('[data-remove]');
    if (removeButton) {
      const index = selected.indexOf(removeButton.dataset.remove);
      remove(removeButton.dataset.remove);
      // Keep focus inside the bar: the next remove button, or the first card's compare control.
      const next = picks.querySelectorAll('[data-remove]')[Math.max(0, index - 1)];
      (next ?? lastToggle ?? toggles()[0])?.focus({ preventScroll: true });
    } else if (event.target.closest('.compare-bar__open')) openPanel(openButton);
    else if (event.target.closest('.compare-bar__clear')) clearAll();
  });

  panel.addEventListener('click', (event) => {
    if (event.target === panel) return closePanel();
    const removeButton = event.target.closest('[data-remove]');
    if (removeButton) {
      remove(removeButton.dataset.remove);
      // The panel stays open with an empty slot.
      if (selected.length) panel.querySelector('.compare-add')?.focus();
      else closePanel();
      return;
    }
    if (event.target.closest('.compare-add')) {
      // Back to the list to pick another game; the remaining choice stays.
      const card = document.querySelector(`[data-compare="${CSS.escape(selected[0] ?? '')}"]`);
      return closePanel(card ?? toggles().find((b) => b.offsetParent));
    }
    if (event.target.closest('.compare-retry')) {
      selected.forEach((id) => records.get(id)?.state === 'error' && records.delete(id));
      loadSelected();
      render();
      return;
    }
    if (event.target.closest('.compare-panel__close')) closePanel();
    if (event.target.closest('.compare-panel__clear')) clearAll();
  });
  // Escape closes like the close button; the selection stays.
  panel.addEventListener('cancel', (event) => { event.preventDefault(); closePanel(); });

  addEventListener('resize', renderBar, { passive: true });

  // ---------- Restore (no automatic opening) ----------
  async function restore() {
    const stored = store.read();
    const ids = Array.isArray(stored) ? [...new Set(stored.filter((x) => typeof x === 'string'))].slice(0, MAX) : [];
    if (!ids.length) return render();
    selected = ids;
    render();
    try {
      const response = await fetch('/data/compare/index.json');
      if (!response.ok) throw new Error(String(response.status));
      const index = await response.json();
      index.forEach((g) => names.set(g.id, g.name));
      const valid = selected.filter((id) => index.some((g) => g.id === id));
      if (valid.length !== selected.length) {
        selected = valid;
        save();
        say(`${ids.length - valid.length === 1 ? 'A game you picked earlier is' : 'Games you picked earlier are'} no longer available and ${ids.length - valid.length === 1 ? 'was' : 'were'} removed.`);
      }
    } catch { /* keep the stored choice; it is checked again when details load */ }
    render();
  }
  restore();
}
