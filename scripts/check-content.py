"""Quality gate for src/content/game-pages: shape, lengths, duplicates and wording."""
import json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
want = {p.stem for p in (root / 'Assets/123/WebP').glob('*.webp')} if (root / 'Assets/123/WebP').exists() else set()
files = sorted((root / 'src/content/game-pages').glob('*.json'))
problems, seen, sentences = [], {}, {}
banned = r'play now|deposit now|bet now|(welcome|deposit|sign.?up|cash) bonus|\d+% bonus|winning (tips|strategy|tricks)|guaranteed (win|profit)|earn money|download (the )?apk|spindost (offers|hosts|provides)'
status = {}
for f in files:
    d = json.loads(f.read_text('utf-8'))
    status[f.stem] = d.get('status')
    text = ' '.join([d.get('answer', '')] + [p for s in d['sections'] for p in s.get('paragraphs', []) + s.get('list', [])] + [x for q in d['faqs'] for x in (q['q'], q['a'])])
    words = len(text.split())
    say = lambda m: problems.append(f'{f.stem}: {m}')
    if d['slug'] != f.stem: say('slug mismatch')
    if len(d['title']) > 65: say(f"title {len(d['title'])} chars")
    if not 90 <= len(d['description']) <= 165: say(f"description {len(d['description'])} chars")
    if d['status'] == 'verified':
        if not d.get('sources'): say('verified without sources')
        if words < 300: say(f'only {words} words')
    elif d.get('provider'): say('unverified but has provider')
    for m in set(x.group(0) for x in re.finditer(banned, text + ' ' + d['title'] + ' ' + d['description'], re.I)): say(f'wording "{m}"')
    for key in ('title', 'description', 'answer'):
        if d[key] in seen: say(f'{key} duplicates {seen[d[key]]}')
        seen[d[key]] = f.stem
    for s in set(re.split(r'(?<=[.?])\s+', text)):
        if len(s.split()) >= 9: sentences.setdefault(s, []).append(f.stem)
# Near-duplicate pages: shared five-word runs between any two pages.
def shingles(f):
    d = json.loads(f.read_text('utf-8'))
    w = re.findall(r'[a-z0-9]+', ' '.join([d['answer']] + [p for s in d['sections'] for p in s.get('paragraphs', [])] + [q['a'] for q in d['faqs']]).lower().replace(d['name'].lower(), ''))
    return {tuple(w[i:i + 5]) for i in range(len(w) - 4)}
sets = {f.stem: shingles(f) for f in files}
for i, a in enumerate(sorted(sets)):
    for b in sorted(sets)[i + 1:]:
        overlap = len(sets[a] & sets[b]) / max(1, min(len(sets[a]), len(sets[b])))
        if overlap > 0.12: problems.append(f'{a} and {b} share {overlap:.0%} of five-word runs')
queries = {}
for f in files:
    q = json.loads(f.read_text('utf-8')).get('primaryQuery', '').strip().lower()
    if not q: problems.append(f'{f.stem}: no primaryQuery')
    elif q in queries: problems.append(f'{f.stem}: primaryQuery duplicates {queries[q]}')
    queries[q] = f.stem
for s, who in sentences.items():
    if len(who) > 3: problems.append(f'sentence repeated on {len(who)} pages: {s[:90]}')
print(len(files), 'pages;', sum(v == 'verified' for v in status.values()), 'verified')
print('missing:', sorted(want - set(status)))
print('unverified:', sorted(k for k, v in status.items() if v != 'verified'))
print('\n'.join(problems) or 'no problems')
sys.exit(1 if problems else 0)
