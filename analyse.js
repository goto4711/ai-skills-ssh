/* Topics for a set of passages, calculated in the browser. No server, no chatbot.
   Latent Dirichlet allocation with Gibbs sampling. The start is random but fixed by a number, so the same settings give the same result. */
window.Topics = (() => {
  const STOP = new Set(('a about above after again against all almost also although always am among an and another any anything are around as at away back be became because become been before began behind being below between both but by came can cannot come comes could day days did do does doing done down during each either else even ever every few first for found from further gave get give given gives go goes going good got great had half has have having he her here hers herself him himself his how however i if in indeed instead into is it its itself just kind know known last least left less let like little long look made make makes making man many may me men might mine more most much must my myself near never new next no nor not nothing now of off often old on once one only or other others our out over own part people per perhaps place put quite rather s said same saw say says see seem seemed seen several shall she should show since six small so some something soon still such t take taken tell than that the their them themselves then there therefore these they thing things think this those though thought three through thus time times to together told too took toward two under until up upon us use used very want was way we well went were what when where whether which while who whom whose why will with within without work would year years yet you your yours ten five four twenty hundred thousand second third don e m mr mrs miss dr ii iii th st d').split(' '));
  const words = s => (s.toLowerCase().replace(/[’']s\b/g, '').match(/[a-z]{3,}/g) || []);
  const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  /* texts: list of strings. out: words that the reader takes out. stop: leave out small words or not */
  const prepare = (texts, { stop = true, out = [], least = 4, most = .2 } = {}) => {
    const all = new Set(texts.flatMap(words)), one = w => w.endsWith('ies') && all.has(w.slice(0, -3) + 'y') ? w.slice(0, -3) + 'y' : w.length > 4 && w.endsWith('s') && !w.endsWith('ss') && all.has(w.slice(0, -1)) ? w.slice(0, -1) : w;   /* soldiers and soldier count as one word */
    const gone = new Set(out.map(one)), docs = texts.map(t => words(t).filter(w => !(stop && STOP.has(w))).map(one).filter(w => !gone.has(w))), df = new Map();
    docs.forEach(d => new Set(d).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
    const vocab = [...df].filter(([, n]) => n >= least && (!stop || n <= most * texts.length)).map(([w]) => w).sort(), id = new Map(vocab.map((w, i) => [w, i]));
    return { vocab, docs: docs.map(d => d.map(w => id.get(w)).filter(i => i !== undefined)) };
  };
  const run = ({ vocab, docs }, K, { seed = 1, rounds = 800, alpha = .03, beta = .1 } = {}) => {
    const V = vocab.length, D = docs.length, nw = new Float64Array(V * K), nd = new Float64Array(D * K), nt = new Float64Array(K), rnd = random(seed), p = new Float64Array(K);
    const z = docs.map((d, i) => d.map(w => { const k = Math.floor(rnd() * K); nw[w * K + k]++; nd[i * K + k]++; nt[k]++; return k; }));
    for (let r = 0; r < rounds; r++) for (let i = 0; i < D; i++) { const d = docs[i], zi = z[i];
      for (let j = 0; j < d.length; j++) { const w = d[j]; let k = zi[j], sum = 0; nw[w * K + k]--; nd[i * K + k]--; nt[k]--;
        for (let q = 0; q < K; q++) { sum += (nw[w * K + q] + beta) / (nt[q] + V * beta) * (nd[i * K + q] + alpha); p[q] = sum; }
        const u = rnd() * sum; k = 0; while (p[k] < u && k < K - 1) k++;
        zi[j] = k; nw[w * K + k]++; nd[i * K + k]++; nt[k]++; } }
    const share = docs.map((d, i) => [...Array(K).keys()].map(k => (nd[i * K + k] + alpha) / (d.length + K * alpha)));
    const top = [...Array(K).keys()].map(k => [...Array(V).keys()].map(w => [vocab[w], nw[w * K + k]]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 25));
    /* the largest topic first */
    const size = [...Array(K).keys()].map(k => share.reduce((s, d) => s + d[k], 0) / D), order = [...Array(K).keys()].sort((a, b) => size[b] - size[a]);
    return { K, size: order.map(k => size[k]), top: order.map(k => top[k]), share: share.map(d => order.map(k => d[k])) };
  };
  return { prepare, run, words, STOP };
})();

/* The page Analyse: settings, topics with names, the two visuals, and the word counter */
window.Analyse = (() => {
  const $ = i => document.getElementById(i), make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const svg = (tag, o) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(o).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const pc = v => Math.round(v * 100) + '%', changed = () => document.dispatchEvent(new Event('change'));
  /* One hue from light to dark */
  const shade = v => { const a = [238, 242, 247], b = [39, 66, 103], t = Math.min(1, v); return 'rgb(' + a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',') + ')'; };
  /* Passages of about 130 words. In your own text a line that starts with # is the title of a part */
  const split = raw => {
    const chapters = [], passages = []; let c = -1;
    const add = t => { let cur = ''; t.split(/(?<=[.!?]["”’]?)\s+/).forEach(s => { cur = (cur + ' ' + s).trim(); if (cur.split(' ').length >= 120) { passages.push([c, 0, cur]); cur = ''; } }); if (cur.split(' ').length >= 30) passages.push([c, 0, cur]); };
    const parts = raw.split(/^#\s*(.+)$/m);
    if (parts.length > 2) for (let i = 1; i < parts.length; i += 2) { chapters.push([parts[i].trim().slice(0, 60), 0]); c++; add(parts[i + 1].replace(/\s+/g, ' ').trim()); }
    else { c = 0; add(raw.replace(/\s+/g, ' ').trim()); const n = Math.min(10, Math.floor(passages.length / 3)); passages.forEach((p, i) => { p[0] = Math.floor(i / passages.length * n); }); for (let i = 0; i < n; i++) chapters.push(['Part ' + (i + 1), 0]); }
    return { chapters, passages, own: true };
  };
  const start = () => {
    const BOOK = window.BOOK; let text = BOOK, result = null, last = null, seed = 1, names = {}, chosen = 0, here = null;
    const used = { k: 6, stop: true, out: [] }, K = () => used.k, stop = () => used.stop, out = () => used.out, take = () => { used.k = +$('k').value; used.stop = $('small').value === 'out'; used.out = Topics.words($('out').value); };   /* the settings of the last calculation, not of the fields */
    const title = c => text.own && /^Part \d/.test(text.chapters[c][0]) ? text.chapters[c][0] : (c + 1) + ' ' + text.chapters[c][0];
    const key = () => [text.own ? 'own' : 'book', K(), stop() ? 1 : 0, out().join('+'), seed].join('|');
    const name = k => (names[key()] || {})[k] || '', label = k => 'Topic ' + (k + 1) + (name(k) ? ', ' + name(k) : '');
    const pageLink = p => text.own ? null : Object.assign(make('a', 'page ' + p), { href: 'https://archive.org/details/warlibrariesalli00koch/page/' + p + '/mode/1up', target: '_blank', rel: 'noopener' });
    const where = j => { const p = text.passages[j], s = make('span', '', 'small muted'); s.append('From “' + text.chapters[p[0]][0] + '”'); if (!text.own) s.append(', around ', pageLink(p[1])); s.append('. '); return s; };
    const share = () => text.chapters.map((_, c) => { const d = result.share.filter((_, j) => text.passages[j][0] === c); return [...Array(result.K).keys()].map(k => d.reduce((a, x) => a + x[k], 0) / (d.length || 1)); });
    const settings = () => text.passages.length + ' passages, ' + result.vocab + ' different words, ' + result.K + ' topics, start number ' + seed + (stop() ? ', without small words' : ', with small words') + (out().length ? ', also without ' + out().join(', ') : '');

    const topics = () => {
      const list = $('topics'); list.replaceChildren(...result.top.map((t, k) => {
        const li = make('li'), h = make('div', '', 'th'), w = t.slice(0, 10).map(x => x[0]);
        h.append(make('b', 'Topic ' + (k + 1)), make('span', pc(result.size[k]) + ' of the text', 'small muted'));
        const inp = make('input'); inp.type = 'text'; inp.autocomplete = 'off'; inp.placeholder = 'your name for it'; inp.value = name(k); inp.setAttribute('aria-label', 'Name of topic ' + (k + 1));
        inp.addEventListener('input', () => { const n = names[key()] = names[key()] || {}; if (inp.value.trim()) n[k] = inp.value.trim(); else delete n[k]; visuals(); });
        li.append(h, make('p', w.join(', '), 'words'));
        if (last && last.K === result.K) { const best = Math.max(...last.top.map(u => { const s = new Set(u.slice(0, 10).map(x => x[0])); return w.filter(x => s.has(x)).length; })); li.append(make('p', best + ' of these 10 words were also together in your last result.', 'small muted')); }
        const d = make('details'), s = make('summary', 'Read three passages in which it is strongest'); d.append(s);
        d.addEventListener('toggle', () => { if (!d.open || d.childElementCount > 1) return; result.share.map((x, j) => [x[k], j]).sort((a, b) => b[0] - a[0]).slice(0, 3).forEach(([, j]) => { const p = make('p', '', 'pass'); p.append(where(j), text.passages[j][2]); d.append(p); }); });
        li.append(inp, d); return li;
      }));
    };
    /* Visual 1: all topics in all chapters */
    const map = m => {
      const t = $('map'), hr = make('tr'); hr.append(make('th', text.own ? 'Part' : 'Chapter')); result.top.forEach((_, k) => { const th = make('th', String(k + 1)); th.scope = 'col'; th.title = label(k); hr.append(th); });
      const say = (c, k, v) => { $('mapsay').textContent = label(k) + ' makes up ' + pc(v) + ' of “' + text.chapters[c][0] + '”.'; };
      t.replaceChildren(hr, ...m.map((r, c) => { const tr = make('tr'), th = make('th', title(c)); th.scope = 'row'; tr.append(th, ...r.map((v, k) => { const td = make('td', v >= .25 ? String(Math.round(v * 100)) : ''); td.style.background = shade(v); td.style.color = v > .64 ? '#FFFFFF' : '#1F1D21'; td.tabIndex = 0; td.setAttribute('aria-label', label(k) + ', ' + pc(v)); ['mouseenter', 'focus', 'click'].forEach(e => td.addEventListener(e, () => say(c, k, v))); return td; })); return tr; }));
      $('mapsay').textContent = 'The page writes the percentage into a field from 25% on. Point at another field to see its percentage.';
      $('key').textContent = result.top.map((w, k) => (k + 1) + ' ' + (name(k) || w.slice(0, 3).map(x => x[0]).join(', '))).join(' · ');
    };
    /* Visual 2a: one topic as bars, in the order of the book or by size */
    const bars = m => {
      const rows = m.map((r, c) => [c, r[chosen]]); if ($('order').value === 'size') rows.sort((a, b) => b[1] - a[1]);
      $('bars').replaceChildren(...rows.map(([c, v]) => { const d = make('div', '', 'hb'), i = make('i'), b = make('b'); b.style.width = (v * 100) + '%'; i.append(b); d.append(make('span', title(c)), i, make('span', pc(v))); return d; }));
    };
    /* Visual 2b: the same topic as a line through the text */
    const line = () => {
      const W = Math.min(760, Math.max(300, $('line').clientWidth || 760)), H = 232, L = 46, T = 14, B = 46, n = text.passages.length, w = +$('smooth').value, v = result.share.map(d => d[chosen]), x = j => L + (j + .5) / n * (W - L - 6), y = s => T + (1 - s) * (H - T - B);
      const s = v.map((_, j) => { const a = v.slice(Math.max(0, j - w), j + w + 1); return a.reduce((p, q) => p + q, 0) / a.length; }), g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label(chosen) + ' from the beginning to the end of the text' });
      text.chapters.forEach((ch, c) => { const js = text.passages.map((p, j) => p[0] === c ? j : -1).filter(j => j >= 0); if (!js.length) return; const a = x(js[0] - .5), b = x(js[js.length - 1] + .5); if (c % 2) g.append(svg('rect', { x: a, y: T, width: b - a, height: H - T - B, fill: '#F4F4F5' })); const tx = svg('text', { x: (a + b) / 2, y: H - 27, 'text-anchor': 'middle', 'font-size': 13, fill: '#555555' }); tx.textContent = c + 1; if (W > 600 || c % 2 === 0) g.append(tx); });
      [0, .5, 1].forEach(q => { g.append(svg('line', { x1: L, x2: W - 6, y1: y(q), y2: y(q), stroke: '#D5D9DF', 'stroke-width': 1 })); const tx = svg('text', { x: L - 6, y: y(q) + 4, 'text-anchor': 'end', 'font-size': 13, fill: '#555555' }); tx.textContent = pc(q); g.append(tx); });
      const pts = s.map((q, j) => x(j).toFixed(1) + ',' + y(q).toFixed(1)); g.append(svg('polygon', { points: `${x(0)},${y(0)} ${pts.join(' ')} ${x(n - 1)},${y(0)}`, fill: '#3F6391', 'fill-opacity': .14 }), svg('polyline', { points: pts.join(' '), fill: 'none', stroke: '#3F6391', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
      const cap = svg('text', { x: (L + W) / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 13, fill: '#555555' }); cap.textContent = text.own ? 'Parts of the text' : 'Chapters of the book'; g.append(cap);
      const hair = svg('line', { y1: T, y2: H - B, stroke: '#BC0031', 'stroke-width': 1.5, visibility: 'hidden' }), dot = svg('circle', { r: 5, fill: '#BC0031', stroke: '#FFFFFF', 'stroke-width': 2, visibility: 'hidden' }); g.append(hair, dot);
      const show = (j, read) => { here = j; hair.setAttribute('x1', x(j)); hair.setAttribute('x2', x(j)); dot.setAttribute('cx', x(j)); dot.setAttribute('cy', y(s[j])); [hair, dot].forEach(e => e.setAttribute('visibility', 'visible')); const p = $('linesay'); p.replaceChildren(where(j), 'The topic makes up ' + pc(v[j]) + ' of this passage' + (w ? ', and ' + pc(s[j]) + ' on average with the passages around it' : '') + '. '); if (read) p.append(make('span', text.passages[j][2], 'pass')); else p.append('Click to read it.'); };
      const at = e => { const r = g.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - 6) * n - .5))); };
      g.tabIndex = 0; g.addEventListener('mousemove', e => show(at(e))); g.addEventListener('click', e => show(at(e), true));
      g.addEventListener('keydown', e => { const q = { ArrowRight: 1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (q) { e.preventDefault(); show(Math.max(0, Math.min(n - 1, (here === null ? 0 : here) + q)), true); } else if (e.key === 'Enter') show(here || 0, true); });
      $('line').replaceChildren(g); $('linesay').textContent = 'Point at the line to see where you are, and click to read the passage.'; here = null;
    };
    const visuals = () => {
      if (!result) return; const m = share(), s = $('topic'); s.replaceChildren(...result.top.map((w, k) => { const o = make('option', label(k) + (name(k) ? '' : ' (' + w.slice(0, 3).map(x => x[0]).join(', ') + ')')); o.value = k; return o; })); s.value = chosen; map(m); bars(m); line();
      $('result').textContent = 'Settings: ' + settings() + '.\nText: ' + (text.own ? 'my own text' : 'Theodore Wesley Koch, War Libraries and Allied Studies (New York, 1918)') + '.\n\n' + result.top.map((w, k) => label(k) + ' (' + pc(result.size[k]) + '): ' + w.slice(0, 10).map(x => x[0]).join(', ') + '\n   strongest in ' + m.map((r, c) => [r[k], c]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, c]) => text.chapters[c][0] + ' ' + pc(v)).join(', ')).join('\n');
    };
    const calculate = (keep) => { take();
      $('calcsay').textContent = 'The page is calculating …'; $('calc').disabled = $('again').disabled = true;
      setTimeout(() => {
        const d = Topics.prepare(text.passages.map(p => p[2]), { stop: stop(), out: out(), least: text.own ? 2 : 4, most: text.own && text.passages.length < 60 ? .5 : .2 }), r = Topics.run(d, K(), { seed }); r.vocab = d.vocab.length;
        last = keep ? result : null; result = r; chosen = Math.min(chosen, r.K - 1); $('calc').disabled = $('again').disabled = false; $('calcsay').textContent = 'Calculated from ' + settings() + '.'; $('after').hidden = false; $('needs').hidden = true; topics(); visuals(); changed();
      }, 30);
    };
    $('calc').addEventListener('click', () => { seed = 1; chosen = 0; calculate(false); }); $('again').addEventListener('click', () => { seed++; calculate(true); });
    $('topic').addEventListener('change', () => { chosen = +$('topic').value; visuals(); }); ['order', 'smooth'].forEach(i => $(i).addEventListener('change', () => result && visuals()));
    /* Own text: nothing of it is saved or sent */
    $('use').addEventListener('click', () => { const t = split($('own').value); if (t.passages.length < 20) { $('usesay').textContent = 'This gives only ' + t.passages.length + ' passages. The page needs at least 20, which is about 2,500 words.'; return; } text = t; seed = 1; chosen = 0; $('usesay').textContent = 'The page now uses your text, with ' + t.passages.length + ' passages.'; calculate(false); });
    $('back').addEventListener('click', () => { text = BOOK; seed = 1; chosen = 0; $('usesay').textContent = 'The page uses the book again.'; calculate(false); });
    /* How often does a word really occur in the eight passages? */
    const eight = [...document.querySelectorAll('#eight li')].map(l => l.textContent.trim()), all = eight.map(t => t.toLowerCase().match(/[a-zé]+/g));
    const counter = () => { const w = $('word').value.toLowerCase().replace(/[^a-zé]+/g, ' ').trim(), p = $('wordsay'); if (!w) { p.textContent = 'Type a word, and the page counts it.'; return; } const n = all.map(d => (' ' + d.join('  ') + ' ').split(' ' + w.replace(/ /g, '  ') + ' ').length - 1), sum = n.reduce((a, b) => a + b, 0), other = [...new Set(all.flat().filter(x => x !== w && (x.startsWith(w) || w.startsWith(x) && w.length - x.length < 3) && Math.min(x.length, w.length) > 3))];
      p.textContent = sum ? '“' + w + '” occurs ' + (sum === 1 ? 'once' : sum + ' times') + ', in ' + n.map((c, i) => c ? 'ABCDEFGH'[i] + (c > 1 ? ' (' + c + ')' : '') : '').filter(Boolean).join(', ') + '.' + (other.length ? ' There is also ' + other.map(x => '“' + x + '”').join(', ') + '.' : '') : '“' + w + '” does not occur.' + (other.length ? ' There is only ' + other.map(x => '“' + x + '”').join(', ') + '.' : ''); };
    $('word').addEventListener('input', counter); counter();
    $('prompt').textContent = $('prompt').textContent.replace('[PASSAGES]', () => eight.map((t, i) => 'ABCDEFGH'[i] + '. ' + t).join('\n'));
    document.querySelectorAll('button[data-copy]').forEach(b => b.addEventListener('click', () => { const s = b.nextElementSibling, no = () => { s.textContent = 'Select the text and copy it by hand.'; }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText($(b.dataset.copy).textContent).then(() => { s.textContent = 'Copied.'; setTimeout(() => { s.textContent = ''; }, 2500); }, no); else no(); }));
    Notes.start({ unit: 'analyse', title: 'Analyse', parts: { names: { at: $('topics'), get: () => result && !text.own || Object.keys(names).length ? { names, seed: text.own ? 1 : seed, chosen, done: !!result && !text.own } : [], set: d => { if (d.names && typeof d.names === 'object') names = Object.fromEntries(Object.entries(d.names).filter(([, v]) => v && typeof v === 'object')); if (Number.isInteger(d.seed) && d.seed > 0 && d.seed < 1000) seed = d.seed; if (Number.isInteger(d.chosen)) chosen = Math.max(0, d.chosen); if (d.done) setTimeout(() => calculate(false)); }, lines: () => result && !text.own && Object.keys(names[key()] || {}).length ? [['Our topics', $('result').textContent]] : [] } } });
  };
  return { start, split };
})();
