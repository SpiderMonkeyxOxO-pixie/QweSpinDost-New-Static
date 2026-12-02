// About page: src/content/about.json drives both the visible text and its structured data.
import { readFileSync } from 'node:fs';

const read = (file) => JSON.parse(readFileSync(new URL(`../src/content/${file}`, import.meta.url), 'utf8'));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const longDate = (iso) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function renderAbout() {
  const a = read('about.json');
  const sections = a.sections.map((s) => `<section class="game-section"><h2>${esc(s.heading)}</h2>${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}${s.list ? `<ul>${s.list.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}</section>`).join('\n');
  return `<div class="wrap about-top">
        <img src="/assets/brand/piece-badge.webp" width="512" height="512" alt="SPIN DOST logo">
        <div>
          <p class="about-answer">${esc(a.answer)}</p>
          <dl class="about-glance">${a.glance.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
        </div>
      </div>
      <dl class="wrap stats about-stats"><!-- stats --></dl>
      <article class="wrap about-article">
        ${sections}
        <section class="game-section"><h2>Questions people ask about SpinDost</h2><div class="faq-list">${a.faqs.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</div></section>
        <p>Looking for something specific? <a href="/games/">Browse the game guides</a>, <a href="/blog/">read the blogs</a> or <a href="/contact/">visit the contact page</a>.</p>
        <p class="game-note">Last updated <time datetime="${a.updated}">${longDate(a.updated)}</time>.</p>
      </article>`;
}

// Only facts shown on the page; no address, ratings or contact details that are not published there.
export function aboutSchema(origin) {
  const a = read('about.json');
  const url = `${origin}/about/`;
  const profiles = read('social.json').map((s) => s.url).filter((u) => /^https:\/\/(x\.com|www\.instagram\.com|[a-z]+\.pinterest\.com)\//.test(u));
  return {
    page: { '@type': 'AboutPage', dateModified: a.updated, about: { '@id': `${origin}/#organization` }, mainEntity: { '@id': `${origin}/#organization` } },
    graph: [
      {
        '@type': 'Organization', '@id': `${origin}/#organization`, name: 'SpinDost', alternateName: ['Spin Dost', 'SPIN DOST'], url: `${origin}/`,
        logo: `${origin}/assets/brand/piece-badge.webp`, description: a.answer, foundingDate: '2017',
        parentOrganization: { '@type': 'Organization', name: 'Yono Tech Co. Ltd.' }, ...(profiles.length && { sameAs: profiles }),
      },
      { '@type': 'FAQPage', '@id': `${url}#faq`, isPartOf: { '@id': `${url}#webpage` }, mainEntity: a.faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };
}

// FAQ page: src/content/faq.json drives the visible questions and the FAQPage markup.
const linkEmail = (html) => html.replace(/[a-z0-9._-]+@[a-z0-9-]+\.com/gi, (m) => `<a href="mailto:${m}">${m}</a>`);

export const renderFaqs = (html) => html.replace('<!-- faqs -->', () => read('faq.json')
  .map((f) => `<details name="faq"><summary>${esc(f.q)}</summary><p>${linkEmail(esc(f.a))}</p></details>`).join(''));

export const faqSchema = (origin) => ({
  '@type': 'FAQPage', '@id': `${origin}/faq/#faq`, isPartOf: { '@id': `${origin}/faq/#webpage` },
  mainEntity: read('faq.json').map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});

export const contactSchema = (origin) => ({
  '@type': 'Organization', '@id': `${origin}/#organization`, name: 'SpinDost', url: `${origin}/`,
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: 'spindostcontact@gmail.com' },
});
