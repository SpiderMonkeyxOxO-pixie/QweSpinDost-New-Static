// Data for the game comparison and the Dost Discovery wheel, written to public/data/ (generated, not committed).
// Everything is read from the verified game guides, so no figure or name is typed here.
//   /data/compare/index.json      id, name, thumbnail and guide address of every comparable game
//   /data/compare/<id>.json       one game's comparison fields, each with its own status and sources
//   /data/discovery.json          knowledge cards whose guide section exists, with the collection version
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { readGamePages, researchedOn, sectionId } from './game-pages.mjs';
import { readLearn } from './learn.mjs';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(root, 'public/data');

// One taxonomy for every game, the same groups the catalogue uses.
const categories = [
  ['Slots', (c) => /slot/i.test(c)],
  ['Fishing and shooting', (c) => /fish|shoot/i.test(c)],
  ['Crash', (c) => /crash/i.test(c)],
  ['Other formats', () => true],
];
export const categoryOf = (g) => categories.find(([, match]) => match(g.category ?? ''))[0];

export const comparable = () => readGamePages().filter((g) => g.status === 'verified' && !g.duplicateOf);
const safeUrl = (u) => (/^https:\/\//i.test(u) ? u : '');
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

// A value that itself reports two or more records ("97% or 95.34% depending on the listing").
const conflicting = (text) => /\b(by source|depending on (the )?(source|listing)|some listings say|sources? disagree)\b/i.test(text);

// Which of the guide's sources support a fact, found from evidence in the guide itself, in this order:
//   1. factSources in the guide file: { "<fact label>": [source positions] }, set by an editor
//   2. the fact names its source ("listed by SlotCatalog"), or is "developer-stated" (the developer's own site)
//   3. a sentence of the guide that contains the fact's figure (or the developer's name) and names a source
// Nothing found: the whole guide's list is shown and marked as such. A source is never guessed.
const sourceName = (title) => (title.includes(':') ? title.split(':')[0] : title.includes(',') ? title.split(',').pop() : title.replace(/\s+official site$/i, '')).trim();
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text, name) => name.length > 2 && new RegExp(`(^|[^\\w])${escapeRe(name)}($|[^\\w])`, 'i').test(text);
const sentences = (g) => [g.answer, ...g.sections.flatMap((x) => [...(x.paragraphs ?? []), ...(x.list ?? [])]), ...g.faqs.map((q) => q.a)]
  .flatMap((t) => t.split(/(?<=[.!?])\s+/));
// Figures that identify a fact: percentages, multipliers and long numbers ("96.50%", "5,000x", "x25,000", "1,024").
// Layout counts as well: "25 paylines", "1,024 ways", "6 reels", "5x3".
const figures = (value) => [...value.matchAll(/\b\d[\d,]*\s+(?:reels?|rows?|paylines?|lines|ways)\b|\b\d\s?x\s?\d\b/gi)].map((m) => m[0]).concat(figuresOnly(value));
const figuresOnly = (value) => [...value.matchAll(/x?\d[\d,]*(?:\.\d+)?\s?(?:%|x\b)|x\d[\d,]+|\b\d{1,3},\d{3}\b/gi)].map((m) => m[0].replace(/\s/g, ''));

function sourcesFor(g, facts, { ownSite = false, names = [] } = {}) {
  const all = (g.sources ?? []).map((s, i) => ({ ...s, n: i + 1, id: `${g.slug}-s${i + 1}`, name: sourceName(s.title) })).filter((s) => safeUrl(s.url));
  const own = all.filter((s) => g.providerUrl && host(s.url) === host(g.providerUrl));
  // Leave out pages about a related title ("Golden Bank 2", "Boxing King Title Match"), and when one site has
  // several pages in the list, keep the one about this game.
  const otherTitle = new RegExp(`${escapeRe(g.name)}\\s+[0-9A-Z]`);
  const aboutThis = (s) => s.title.toLowerCase().includes(g.name.toLowerCase());
  const narrow = (list) => {
    const unique = [...new Set(list)].filter((s) => !otherTitle.test(s.title));
    const kept = unique.filter((s) => aboutThis(s) || !unique.some((t) => t !== s && t.name === s.name && aboutThis(t)));
    return kept.length ? kept : [...new Set(list)];
  };
  const done = (list) => ({ sourceIds: narrow(list).map((s) => s.id), sourceScope: 'field' });
  // 1. Editor's own match.
  const set = facts.flatMap(([label]) => g.factSources?.[label] ?? []);
  if (set.length) return done(all.filter((s) => set.includes(s.n)));
  // 2. The fact names its source.
  const text = facts.flat().join(' ');
  const named = all.filter((s) => mentions(text, s.name));
  const stated = (ownSite || /developer[- ](stated|listing|documentation)|official/i.test(text)) ? own : [];
  if (named.length || stated.length) return done([...named, ...stated]);
  // 3. A guide sentence that carries the figure and names a source.
  const keys = [...facts.flatMap(([, value]) => figures(value)), ...names];
  const found = [];
  for (const sentence of keys.length ? sentences(g) : []) {
    if (!keys.some((k) => sentence.toLowerCase().includes(k.toLowerCase()))) continue;
    found.push(...all.filter((s) => mentions(sentence, s.name)));
    if (/\b(developer|studio)('s)? (own )?(page|site|listing|states|lists)/i.test(sentence)) found.push(...own);
  }
  return found.length ? done(found) : { sourceIds: all.map((s) => s.id), sourceScope: 'guide' };
}

const fact = (g, test) => (g.facts ?? []).find(([label]) => test.test(label));
const qualifier = (label) => label.match(/\((.*)\)/)?.[1] ?? null;
const field = (key, value) => ({ key, ...value, checkedAt: researchedOn });

function fromFact(g, key, found, scope, options = {}) {
  if (!found) return field(key, { displayValue: null, status: 'unconfirmed', scope: null, sourceIds: [], sourceScope: null });
  const [label, value] = found;
  if (/^not (published|confirmed)/i.test(value)) {
    return field(key, { displayValue: null, status: 'unconfirmed', scope: value, sourceIds: [], sourceScope: null });
  }
  return field(key, {
    displayValue: value,
    status: conflicting(value) ? 'conflicting' : 'sourced',
    scope: scope ?? qualifier(label),
    ...sourcesFor(g, [found], options),
  });
}

// The first two sentences of the guide's own answer. A guide may set compareGameplay to replace them.
function gameplay(g) {
  const text = g.compareGameplay ?? g.answer;
  return text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).slice(0, 2).join(' ');
}

// Layout and betting facts, quoted with their labels. Nothing is added that the guide does not list.
const mechanicsLabels = /^(Grid|Reels|Reel shape|Reels and rows|Reels and paylines|Layout|Online layout.*|Screen layout|Main reels|Extra reel|Paylines|Ways.*|Win system|Wins|Bets per.*|Simultaneous bets|Balloons|Multiplier)$/;

export function compareRecord(g) {
  const all = (g.sources ?? []).map((s, i) => ({ id: `${g.slug}-s${i + 1}`, title: s.title, url: safeUrl(s.url), publishedAt: s.publishedAt ?? null })).filter((s) => s.url);
  const guideSources = all.map((s) => s.id);
  const developer = fact(g, /^(Developer|Publisher)$/);
  const type = fact(g, /^Game type$/);
  const mech = (g.facts ?? []).filter(([label]) => mechanicsLabels.test(label));
  const mechText = mech.map(([label, value]) => `${label.replace(/\s*\(.*\)/, '')}: ${value}`).join('; ');
  return {
    id: g.slug,
    name: g.name,
    developer: g.provider.replace(/\s*\(.*\)/, ''),
    category: categoryOf(g),
    thumbnailUrl: `/assets/games/thumb/${g.slug.toLowerCase()}.webp`,
    detailUrl: `/${g.slug}`,
    fields: [
      fromFact(g, 'developer', developer, developer?.[0] === 'Publisher' ? 'Credited as publisher' : null, { ownSite: true, names: [g.provider.replace(/\s*\(.*\)/, '')] }),
      field('category', {
        displayValue: categoryOf(g),
        status: 'sourced',
        scope: type ? type[1] : g.category,
        ...(type ? sourcesFor(g, [type]) : { sourceIds: guideSources, sourceScope: 'guide' }),
      }),
      field('gameplay', { displayValue: gameplay(g), status: 'sourced', scope: null, sourceIds: guideSources, sourceScope: 'guide' }),
      fromFact(g, 'rtp', fact(g, /^RTP\b/)),
      mech.length
        ? field('mechanics', {
          displayValue: mechText,
          status: mech.some(([, v]) => conflicting(v)) ? 'conflicting' : 'sourced',
          scope: null,
          ...sourcesFor(g, mech),
        })
        : field('mechanics', { displayValue: null, status: 'unconfirmed', scope: null, sourceIds: [], sourceScope: null }),
    ],
    sources: all,
  };
}

// Knowledge cards. Drafts are kept out of the normal build; dev and demo builds show them, labelled.
function discovery(includeDrafts) {
  const source = JSON.parse(readFileSync(resolve(root, 'src/content/discovery.json'), 'utf8'));
  const guides = new Map(comparable().map((g) => [g.slug, g]));
  const learn = new Map(readLearn().filter((a) => a.published).map((a) => [a.slug, a]));
  const ids = new Set();
  const cards = [];
  for (const card of source.cards) {
    if (ids.has(card.id)) throw new Error(`discovery.json: card id ${card.id} is used twice`);
    ids.add(card.id);
    const [slug, anchor] = card.guideId.split('#');
    const guide = guides.get(slug);
    const section = guide?.sections.find((s) => sectionId(s.heading) === anchor);
    const complete = card.topic && card.title && card.paragraphs?.length >= 1 && card.paragraphs.length <= 3;
    // A card never points at a page or section that does not exist.
    if (!guide || !section || !complete) {
      if (card.status === 'published') throw new Error(`discovery.json: published card ${card.id} is incomplete or its guide ${card.guideId} is not a verified guide section`);
      console.warn(`discovery.json: draft ${card.id} left out (incomplete or guide section missing)`);
      continue;
    }
    if (card.status !== 'published' && !includeDrafts) continue;
    const sources = (guide.sources ?? []).filter((s) => safeUrl(s.url));
    cards.push({
      id: card.id,
      topic: card.topic,
      title: card.title,
      paragraphs: card.paragraphs,
      // An approved Learn article on the same topic replaces the game section as the card's full guide.
      guide: learn.has(card.learnId)
        ? { url: `/learn/${card.learnId}/`, title: learn.get(card.learnId).title }
        : { url: `/${slug}#${anchor}`, title: `${guide.name}: ${section.heading}` },
      sources: (card.sourceIds ?? []).map((n) => sources[n - 1]).filter(Boolean).map((s) => ({ title: s.title, url: s.url })),
      draft: card.status !== 'published',
      updatedAt: card.updatedAt,
    });
  }
  // The version changes whenever the set of cards changes, so a stored reading order can be checked.
  const contentVersion = `${source.collectionVersion}-${createHash('sha1').update(cards.map((c) => c.id).join()).digest('hex').slice(0, 8)}`;
  return { contentVersion, cards };
}

export function writeData({ includeDrafts }) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(resolve(outDir, 'compare'), { recursive: true });
  const games = comparable();
  writeFileSync(resolve(outDir, 'compare/index.json'), JSON.stringify(games.map((g) => ({
    id: g.slug, name: g.name, thumbnailUrl: `/assets/games/thumb/${g.slug.toLowerCase()}.webp`, detailUrl: `/${g.slug}`,
  }))));
  for (const g of games) writeFileSync(resolve(outDir, `compare/${g.slug}.json`), JSON.stringify(compareRecord(g)));
  writeFileSync(resolve(outDir, 'discovery.json'), JSON.stringify(discovery(includeDrafts)));
}
