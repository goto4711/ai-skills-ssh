/* Topics for a set of passages, calculated in the browser. No server, no chatbot.
   Latent Dirichlet allocation with Gibbs sampling. The start is random but fixed by a number, so the same settings give the same result. */
window.Topics = (() => {
  const STOP = new Set(('a about above after again against all almost also although always am among an and another any anything are around as at away back be became because become been before began behind being below between both but by came can cannot come comes could day days did do does doing done down during each either else even ever every few first for found from further gave get give given gives go goes going good got great had half has have having he her here hers herself him himself his how however i if in indeed instead into is it its itself just kind know known last least left less let like little long look made make makes making man many may me men might mine more most much must my myself near never new next no nor not nothing now of off often old on once one only or other others our out over own part people per perhaps place put quite rather s said same saw say says see seem seemed seen several shall she should show since six small so some something soon still such t take taken tell than that the their them themselves then there therefore these they thing things think this those though thought three through thus time times to together told too took toward two under until up upon us use used very want was way we well went were what when where whether which while who whom whose why will with within without work would year years yet you your yours ten five four twenty hundred thousand second third don e m mr mrs miss dr ii iii th st d').split(' '));
  const words = s => (s.toLowerCase().replace(/[’']s\b/g, '').match(/[a-zà-öø-ÿ]{3,}/g) || []);
  const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  /* texts: list of strings. out: words that the reader takes out. stop: leave out small words or not */
  const prepare = (texts, { stop = true, out = [], least = 4, most = .2 } = {}) => {
    const all = new Set(texts.flatMap(words)), one = w => w.endsWith('ies') && all.has(w.slice(0, -3) + 'y') ? w.slice(0, -3) + 'y' : w.length > 4 && w.endsWith('s') && !w.endsWith('ss') && all.has(w.slice(0, -1)) ? w.slice(0, -1) : w;   /* soldiers and soldier count as one word */
    const gone = new Set(out.map(one)), docs = texts.map(t => words(t).filter(w => !(stop && STOP.has(w))).map(one).filter(w => !gone.has(w))), df = new Map();
    docs.forEach(d => new Set(d).forEach(w => df.set(w, (df.get(w) || 0) + 1)));
    const vocab = [...df].filter(([, n]) => n >= least && (!stop || n <= most * texts.length)).map(([w]) => w).sort(), id = new Map(vocab.map((w, i) => [w, i]));
    return { vocab, docs: docs.map(d => d.map(w => id.get(w)).filter(i => i !== undefined)) };
  };
  const begin = ({ vocab, docs }, K, { seed = 1, alpha = .03, beta = .1 } = {}) => {
    const V = vocab.length, D = docs.length, nw = new Float64Array(V * K), nd = new Float64Array(D * K), nt = new Float64Array(K), rnd = random(seed), p = new Float64Array(K);
    const z = docs.map((d, i) => d.map(w => { const k = Math.floor(rnd() * K); nw[w * K + k]++; nd[i * K + k]++; nt[k]++; return k; }));
    /* one round: every word leaves its topic and chooses again */
    const round = () => { for (let i = 0; i < D; i++) { const d = docs[i], zi = z[i];
      for (let j = 0; j < d.length; j++) { const w = d[j]; let k = zi[j], sum = 0; nw[w * K + k]--; nd[i * K + k]--; nt[k]--;
        for (let q = 0; q < K; q++) { sum += (nw[w * K + q] + beta) / (nt[q] + V * beta) * (nd[i * K + q] + alpha); p[q] = sum; }
        const u = rnd() * sum; k = 0; while (p[k] < u && k < K - 1) k++;
        zi[j] = k; nw[w * K + k]++; nd[i * K + k]++; nt[k]++; } } };
    const result = () => {
      const share = docs.map((d, i) => [...Array(K).keys()].map(k => (nd[i * K + k] + alpha) / (d.length + K * alpha)));
      const top = [...Array(K).keys()].map(k => [...Array(V).keys()].map(w => [vocab[w], nw[w * K + k]]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 25));
      /* the largest topic first */
      const size = [...Array(K).keys()].map(k => share.reduce((s, d) => s + d[k], 0) / D), order = [...Array(K).keys()].sort((a, b) => size[b] - size[a]);
      return { K, vocab: V, size: order.map(k => size[k]), top: order.map(k => top[k]), share: share.map(d => order.map(k => d[k])) };
    };
    return { round, result };
  };
  /* 800 rounds for the book, fewer for a large collection */
  const rounds = ({ docs }, K) => Math.max(100, Math.min(800, Math.round(4e8 / (docs.reduce((s, d) => s + d.length, 1) * K))));
  const run = (data, K, o = {}) => { const m = begin(data, K, o); for (let r = o.rounds || rounds(data, K); r > 0; r--) m.round(); return m.result(); };
  return { prepare, begin, rounds, run, words, STOP };
})();
/* The page Analyse: count words, then a map, pictures or topics. Everything is calculated in the browser. */
window.Analyse = (() => {
  const $ = i => document.getElementById(i), make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const svg = (tag, o, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(o).forEach(([k, v]) => e.setAttribute(k, v)); if (text) e.textContent = text; return e; };
  const pc = v => Math.round(v * 100) + '%', num = v => v.toLocaleString('en-GB'), one = v => v.toFixed(1), changed = () => document.dispatchEvent(new Event('change'));
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1], times = n => n === 1 ? 'once' : n === 2 ? 'twice' : num(n) + ' times';
  /* One hue from light to dark */
  const shade = v => { const a = [238, 242, 247], b = [39, 66, 103], t = Math.min(1, v); return 'rgb(' + a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',') + ')'; };

  /* ---------- Texts ---------- */
  const SIZE = 120, LETTER = 'a-zà-öø-ÿ', tokens = s => s.toLowerCase().replace(/[’']s(?![a-zà-ÿ])/g, '').match(new RegExp('[' + LETTER + ']+', 'g')) || [];
  const cut = (raw, c, out) => { let cur = ''; raw.replace(/\s+/g, ' ').trim().split(/(?<=[.!?]["”’]?)\s+/).forEach(s => { cur = (cur + ' ' + s).trim(); if (cur.split(' ').length >= SIZE) { out.push([c, 0, cur]); cur = ''; } }); if (cur) out.push([c, 0, cur]); };
  /* Most files are UTF-8, but older programs save plain text in another way */
  const decode = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } };
  /* Every file is one part. One file alone is divided into ten parts of the same length */
  const collection = files => {
    const chapters = [], passages = [];
    if (files.length === 1) { cut(files[0][1], 0, passages); const n = Math.max(1, Math.min(10, Math.floor(passages.length / 3))); passages.forEach((p, i) => { p[0] = Math.floor(i / passages.length * n); }); for (let i = 0; i < n; i++) chapters.push(['Part ' + (i + 1), 0]); }
    else files.forEach(([name, raw], c) => { chapters.push([name.replace(/\.txt$/i, '').slice(0, 60), 0]); cut(raw, c, passages); });
    return { chapters, passages, own: true, count: files.length };
  };

  /* ---------- Places in twenty captions of the book: latitude, longitude, where it is ---------- */
  const CAPTIONS = [
    ['Interior of A. L. A. Library, Camp Sheridan', [[32.43, -86.28, 'Montgomery, Alabama']], 'The caption does not say which Camp Sheridan it is. In 1918 a large training camp in Montgomery, Alabama, had this name.'],
    ['A. L. A. Camp Library at the Great Lakes Naval Training Station, Camp Perry, Illinois', [[42.31, -87.85, 'Great Lakes, Illinois']], 'There is also a Camp Perry in Ohio.'],
    ['Studying French in the Camp at Gettysburg', [[39.83, -77.23, 'Gettysburg, Pennsylvania']]],
    ['A Corner in the Library of the Canadian Soldiers’ College, Seaford, Sussex, England', [[50.77, .1, 'Seaford, England']], 'The soldiers are Canadian, but the college is in England.'],
    ['Book Campaign Conducted from the Steps of the New York Public Library', [[40.75, -73.98, 'New York']]],
    ['Reading Room in the American University Union, Rue Richelieu, Paris', [[48.87, 2.34, 'Paris']]],
    ['A. L. A. Library War Service Dispatch Office, Hoboken, N. J.', [[40.74, -74.03, 'Hoboken, New Jersey']]],
    ['In Aix-les-Bains, the Recreation Center of the American Expeditionary Force in France', [[45.69, 5.91, 'Aix-les-Bains, France']]],
    ['Camps Library Headquarters, Horseferry Road, London', [[51.495, -.13, 'London']]],
    ['The Book Line at a British Army Post', [], 'The caption does not say where the post was. “British” tells us whose army it is, and not where the soldiers are.'],
    ['Newspapers Being Delivered to the Inhabitants of Bapaume and Noyon Shortly after their Recapture', [[50.1, 2.85, 'Bapaume, France'], [49.58, 3, 'Noyon, France']]],
    ['General View of Field Hospital, ——, France', [], 'The name of the place was left out of the caption.'],
    ['American Base Hospital No. 6, Somewhere in France', [[44.8, -.59, 'Talence, near Bordeaux']], 'The caption hides the place. This hospital was in Talence near Bordeaux, but you only know that from another source.', true],
    ['Reading Room in Base Hospital No. 1, Gun Hill Road, Bronx, N. Y.', [[40.88, -73.87, 'the Bronx, New York']]],
    ['An Everyday Scene on the Porches of the Hospital Wards at Vancouver Barracks', [[45.63, -122.66, 'Vancouver, Washington State']], 'These barracks are in the United States, and not in the larger Vancouver in Canada.'],
    ['A. L. A. Truck Stopping at a Ward of the Base Hospital, Camp Kearny', [[32.87, -117.14, 'San Diego, California']]],
    ['French Prisoners of War in Barracks at Darmstadt', [[49.87, 8.65, 'Darmstadt, Germany']], 'The prisoners are French, but the barracks are in Germany.'],
    ['Periodicals for the Soldiers Guarding the Arsenal at Watertown, Massachusetts', [[42.36, -71.16, 'Watertown, Massachusetts']]],
    ['American Navy Officers Reading in the Ward Room of a Destroyer at Sea', [], 'The caption does not say on which sea the ship was.'],
    ['Ruins of Louvain', [[50.88, 4.7, 'Louvain (Leuven), Belgium']]],
  ];
  const km = (a, b, c, d) => { const r = Math.PI / 180, h = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(Math.min(1, h))); };
  const degree = s => { const m = /^\s*([+\-−–]?)\s*(\d{1,3}(?:[.,]\d+)?)\s*°?\s*([NSEWO]?)\s*$/i.exec(s || ''); if (!m) return null; const v = +m[2].replace(',', '.'); return m[1] && m[1] !== '+' || /[SW]/i.test(m[3]) ? -v : v; };
  /* Some chats lose the ends of the lines when you copy, so a new number after a position begins a new line */
  /* Reads the lines of a table, with semicolons, tabs, upright lines or commas between the parts */
  const table = raw => raw.replace(/(\d°? ?[NSEWO]?)[ \t]+(?=\d{1,3}\s*;\s*[^\s\d+\-−–])/g, '$1\n').split('\n').map(l => l.trim().replace(/^\|/, '').replace(/\|$/, '')).filter(l => l && !/^[\s|:\-]+$/.test(l)).map(l => {
    const sep = [';', '|', '\t', ','].find(x => l.split(x).length >= 4); if (!sep) return null;
    let c = l.split(sep).map(x => x.trim().replace(/^["*`]+|["*`]+$/g, '')); const both = /^([^,]+\d),\s*([+\-−–]?\d.*)$/.exec(c[c.length - 1]); if (sep !== ',' && both && degree(both[1]) !== null && degree(both[2]) !== null) c.splice(-1, 1, both[1], both[2]);
    const n = /^\D{0,9}(\d+)\D{0,2}$/.exec(c[0]); if (!n) return null;
    let at = null; for (let i = c.length - 1; i > 1 && !at; i--) { const a = degree(c[i - 1]), b = degree(c[i]); if (a !== null && b !== null && Math.abs(a) <= 90 && Math.abs(b) <= 180) at = [a, b]; }
    return { n: +n[1], place: c[1], more: c.slice(2).filter(x => x && degree(x) === null).slice(0, 2), at };
  }).filter(Boolean);

  /* ---------- Pictures of the book ---------- */
  const PICTURES = [[19, 'Book campaign, New York Public Library'], [23, 'Dispatch office, Hoboken, N. J.'], [24, 'Cases of books ready for overseas shipment'], [31, 'Newspapers in the trenches'], [34, 'The book line at a British army post'], [37, 'Books in the trenches'], [47, 'Cheerful reading'], [59, 'A bugler reading by flashlight in his tent'], [62, 'Reading by the fireside'], [65, 'American navy officers reading'], [77, 'Singing soldiers'], [84, 'Ruins of Louvain']];
  /* Light: the average grey, from 0 for black to 100 for white. Contrast: how far the points are from this average */
  const light = img => { const s = Math.min(1, 400 / Math.max(img.naturalWidth, img.naturalHeight)), c = make('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * s)); c.height = Math.max(1, Math.round(img.naturalHeight * s)); const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; let a = 0, b = 0, n = d.length / 4; for (let i = 0; i < d.length; i += 4) { const g = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; a += g; b += g * g; } a /= n; return [a / 2.55, Math.sqrt(Math.max(0, b / n - a * a)) / 1.275]; };

  const start = () => {
    const BOOK = window.BOOK; let text = BOOK, words, parts;
    const title = c => text.own ? text.chapters[c][0] : (c + 1) + ' ' + text.chapters[c][0];
    const pageLink = (p, t) => text.own ? null : Object.assign(make('a', t || 'page ' + p), { href: 'https://archive.org/details/warlibrariesalli00koch/page/' + p + '/mode/1up', target: '_blank', rel: 'noopener' });
    const source = () => text.own ? (text.count === 1 ? 'my own text' : 'my collection with ' + text.count + ' texts') : 'Theodore Wesley Koch, War Libraries and Allied Studies (New York, 1918)';
    const copy = (t, s) => { const no = () => { s.textContent = 'Select the text and copy it by hand.'; }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => { s.textContent = 'Copied.'; setTimeout(() => { s.textContent = ''; }, 2500); }, no); else no(); };

    /* ---------- Step 2: count ---------- */
    let chapter = -1, rows = [];
    const learn = () => { words = new Map(); parts = text.chapters.map(() => 0); text.passages.forEach(([c, , t]) => { const w = tokens(t); parts[c] += w.length; w.forEach(x => words.set(x, (words.get(x) || 0) + 1)); }); };
    const top = () => {
      const some = $('common').value === 'some', a = [...words].filter(([w]) => !some || w.length > 1 && !Topics.STOP.has(w)).sort((x, y) => y[1] - x[1]).slice(0, 15), m = a[0] ? a[0][1] : 1;
      $('top').replaceChildren(...a.map(([w, n], i) => { const d = make('button', '', 'hb'), t = make('i'), b = make('b'); d.type = 'button'; b.style.width = (n / m * 100) + '%'; t.append(b); d.append(make('span', (i + 1) + '. ' + w), t, make('span', num(n))); d.setAttribute('aria-label', w + ', ' + times(n) + '. Look at this word'); d.addEventListener('click', () => { $('word').value = w; $('form').value = 'word'; chapter = -1; find(); changed(); $('word').focus(); }); return d; }));
    };
    const pattern = () => { const w = $('word').value.toLowerCase().replace(/[’']s$/, '').trim().split(/\s+/).filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'); return w && new RegExp(`(?<![${LETTER}])${w}` + ($('form').value === 'word' ? `(?![${LETTER}])` : `[${LETTER}]*`), 'gi'); };
    const find = () => {
      const r = pattern(), w = $('word').value.trim(), say = $('wordsay'); rows = []; const forms = new Map();
      if (r) text.passages.forEach(([c, p, t]) => { for (const m of t.matchAll(r)) { rows.push([c, p, t.slice(Math.max(0, m.index - 90), m.index), m[0], t.slice(m.index + m[0].length, m.index + m[0].length + 90)]); const f = m[0].toLowerCase(); forms.set(f, (forms.get(f) || 0) + 1); } });
      $('found').hidden = !rows.length; if (!rows.length) { say.textContent = r ? '“' + w + '” does not occur.' : 'Type a word, and the page counts it.'; return; }
      const n = parts.map((_, c) => rows.filter(x => x[0] === c).length), per = n.map((x, c) => parts[c] ? x / parts[c] * 1000 : 0), rel = $('unit').value === 'per', v = rel ? per : n, best = v.indexOf(Math.max(...v)), m = Math.max(...v), f = [...forms].sort((a, b) => b[1] - a[1]);
      say.textContent = '“' + w + '” occurs ' + times(rows.length) + ($('form').value === 'word' ? '' : ', as ' + list(f.slice(0, 6).map(([x, k]) => x + ' (' + num(k) + ')')) + (f.length > 6 ? ' and ' + (f.length - 6) + ' other words' : '')) + '. ' + (rows.length > 2 ? 'The highest bar is ' + title(best) + (rel ? ', with ' + one(m) + ' per 1,000 words.' : ', with ' + num(m) + '.') : '');
      if (chapter >= 0 && !n[chapter]) chapter = -1;
      $('spread').replaceChildren(...v.map((x, c) => { const d = make('button', '', 'hb'), t = make('i'), b = make('b'); d.type = 'button'; b.style.width = (x / m * 100) + '%'; t.append(b); d.append(make('span', title(c)), t, make('span', rel ? one(x) : num(x))); d.setAttribute('aria-pressed', chapter === c); d.disabled = !n[c]; d.addEventListener('click', () => { chapter = chapter === c ? -1 : c; find(); $('spread').children[c].focus(); }); return d; }));
      $('numbers').textContent = ['Part\tWords\t' + w + '\tPer 1,000 words', ...n.map((x, c) => [title(c), parts[c], x, per[c].toFixed(2)].join('\t'))].join('\n');
      const here = chapter < 0 ? rows : rows.filter(x => x[0] === chapter), shown = here.slice(0, 150);
      $('linehead').textContent = (chapter < 0 ? 'All lines with this word' : 'The lines from “' + text.chapters[chapter][0] + '”') + (here.length > shown.length ? ', the first 150 of ' + num(here.length) : '');
      $('lines').replaceChildren(...shown.map(([c, p, a, x, b]) => { const d = make('div', '', 'kwic'), s = make('span', '', 'small muted'); s.append(text.own ? text.chapters[c][0] : pageLink(p, 'p. ' + p)); d.append(s, make('span', a, 'kl'), make('b', x), make('span', b, 'kr')); return d; })); $('lines').scrollTop = 0;
    };
    $('common').addEventListener('change', top); ['form', 'unit'].forEach(i => $(i).addEventListener('change', find)); $('word').addEventListener('input', () => { chapter = -1; find(); });
    $('copynumbers').addEventListener('click', () => copy($('numbers').textContent, $('copynumbers').nextElementSibling));

    /* ---------- Step 3: one of three ---------- */
    let choice = '', measured = false; const DO = ['places', 'pictures', 'topics'];
    const choose = (c, go) => { choice = DO.includes(c) ? c : ''; DO.forEach(x => { $('do-' + x).hidden = x !== choice; $('go-' + x).setAttribute('aria-pressed', x === choice); }); if (choice === 'topics' && result) visuals(); if (go && choice) $('do-' + choice).querySelector('h3').focus(); };
    DO.forEach(x => $('go-' + x).addEventListener('click', () => { choose(x, true); changed(); }));

    /* Places */
    $('placeprompt').textContent = $('placeprompt').textContent.replace('[CAPTIONS]', () => CAPTIONS.map(([c], i) => (i + 1) + '. ' + c + '.').join('\n').replace(/\.\.\n/g, '.\n'));
    let spots = [];
    const ofBook = r => { const c = CAPTIONS[r.n - 1]; return c && tokens(r.place).some(w => w.length > 3 && tokens(c[0]).includes(w)) || c && !tokens(r.place).some(w => w.length > 3); };
    const draw = () => {
      spots = table($('table').value); const on = spots.filter(r => r.at), off = spots.filter(r => !r.at), book = spots.length && spots.every(r => r.n <= 20) && spots.filter(ofBook).length > spots.length / 2;
      $('mapbox').hidden = !spots.length; $('mapinfo').textContent = '';
      if (!spots.length) { $('mapsay').textContent = $('table').value.trim() ? 'The page cannot read this table. It needs one line for each place, with semicolons between the parts.' : ''; return; }
      const none = book ? CAPTIONS.map((_, i) => i + 1).filter(n => !spots.some(r => r.n === n)) : [];
      $('mapsay').textContent = on.length + (on.length === 1 ? ' place is' : ' places are') + ' on the map.' + (off.length ? ' The table has no position for ' + (off.length === 1 ? 'caption ' : 'captions ') + list([...new Set(off.map(r => r.n))].map(String)) + '.' : '') + (none.length ? ' There is no line for ' + (none.length === 1 ? 'caption ' : 'captions ') + list(none.map(String)) + '.' : '');
      const M = window.MAP[$('view').value], [w, e, s, n] = M.box, W = 760, g = svg('svg', { viewBox: `0 0 ${W} ${M.h}`, role: 'group', 'aria-label': 'Map with the places of the table' }); g.append(svg('path', { d: M.d, fill: '#D5DBE4', stroke: '#FFFFFF', 'stroke-width': 1 }));
      const pts = []; let out = 0; on.forEach(r => { const x = (r.at[1] - w) / (e - w) * W, y = (n - r.at[0]) / (n - s) * M.h; if (x < 0 || x > W || y < 0 || y > M.h) { out++; return; } const near = pts.find(p => Math.hypot(p.x - x, p.y - y) < 15); if (near) near.r.push(r); else pts.push({ x, y, r: [r] }); });
      pts.forEach(p => { const k = svg('g', { tabindex: 0, role: 'button', 'aria-label': p.r.map(r => r.n + ', ' + r.place).join('; '), class: 'spot' }), t = [...new Set(p.r.map(r => r.n))].join(', '), right = p.x > W - 30 - t.length * 8; k.append(svg('circle', { cx: p.x, cy: p.y, r: 14, fill: 'transparent' }), svg('circle', { cx: p.x, cy: p.y, r: 7, fill: '#BC0031', stroke: '#FFFFFF', 'stroke-width': 2, class: 'dot' }), svg('text', { x: p.x + (right ? -11 : 11), y: p.y + 5, 'font-size': 15, 'font-weight': 700, fill: '#1F1D21', stroke: '#FFFFFF', 'stroke-width': 4, 'paint-order': 'stroke', 'text-anchor': right ? 'end' : 'start' }, t));
        const go = () => { $('mapinfo').replaceChildren(...p.r.map(r => { const q = make('p'), c = book && CAPTIONS[r.n - 1], a = make('a', 'Check the position on OpenStreetMap'); a.href = `https://www.openstreetmap.org/?mlat=${r.at[0]}&mlon=${r.at[1]}#map=7/${r.at[0]}/${r.at[1]}`; a.target = '_blank'; a.rel = 'noopener'; q.append(make('b', r.n + '. '), c ? '“' + c[0] + '”. ' : '', 'The table says ' + [r.place, ...r.more].filter(Boolean).join(', ') + '. ', a); return q; })); g.querySelectorAll('.spot').forEach(x => x.classList.toggle('on', x === k)); };
        k.addEventListener('click', go); k.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } }); g.append(k); });
      $('worldmap').replaceChildren(g); $('mapinfo').textContent = (out ? (out === 1 ? 'One place is' : out + ' places are') + ' outside this view. ' : '') + 'Click on a point to read its caption.';
      /* Compare with our list */
      $('ourplaces').hidden = !book; const good = [], odd = []; if (book) CAPTIONS.forEach(([c, at, note, hidden], i) => {
        const r = spots.filter(x => x.n === i + 1), p = r.filter(x => x.at), li = make('li'); li.append(make('b', (i + 1) + '. '), '“' + c + '”. ');
        const far = p.map(x => Math.min(...at.map(a => km(x.at[0], x.at[1], a[0], a[1])), Infinity)), worst = Math.max(0, ...far), miss = at.filter(a => !p.some(x => km(x.at[0], x.at[1], a[0], a[1]) <= 150)).length;
        if (!at.length) { li.append(p.length ? 'Your map has a point here. ' : 'Your map has no point here, and neither has ours. ', note); odd.push(li); if (!p.length) good.push(li); }
        else if (hidden) { li.append(!p.length ? 'Your map has no point here. ' : worst > 150 ? 'Your point is about ' + num(Math.round(worst / 50) * 50) + ' km away from the real place. ' : 'Your point is right. ', note); odd.push(li); }
        else if (!p.length || miss || worst > 150) { li.append(!p.length ? 'Your map has no point here. ' : worst > 150 ? 'Your point is about ' + num(Math.round(worst / 50) * 50) + ' km away from ours. ' : 'One of the places is missing. ', 'We have ' + list(at.map(a => a[2])) + '. ', note || ''); odd.push(li); }
        else { good.push(li); if (note) { li.append('Your point is as in our list. ', note); odd.push(li); } } });
      if (book) { $('ourlist').replaceChildren(...odd); $('oursame').textContent = good.length + ' of the 20 captions are as in our list.'; }
    };
    $('drawmap').addEventListener('click', () => { draw(); changed(); }); $('view').addEventListener('change', draw); $('table').addEventListener('input', () => { if (!$('table').value.trim()) draw(); });

    /* Pictures */
    let gallery = PICTURES.map(([n, t]) => ({ id: n, src: 'img/book-' + n + '.jpg', t, file: 'picture-' + n + '.jpg' }));
    const people = {}, ourPictures = gallery;
    const cards = () => {
      const s = $('sort').value, a = [...gallery], you = p => +((people[p.id] || {}).you || -1); if (measured) { if (s === 'light') a.sort((x, y) => x.light - y.light); if (s === 'contrast') a.sort((x, y) => x.contrast - y.contrast); } if (s === 'people') a.sort((x, y) => you(y) - you(x));
      $('gallery').replaceChildren(...a.map(p => { const f = make('figure'), i = make('img'), c = make('figcaption'); i.src = p.src; i.alt = p.t; i.loading = 'lazy';
        c.append(make('b', gallery === ourPictures ? p.id + '. ' : ''), p.t); f.append(i, c);
        if (measured && p.light !== undefined) { const bar = make('div', '', 'grey'), m = make('i'); m.style.left = p.light + '%'; bar.append(m); bar.setAttribute('aria-hidden', 'true'); f.append(bar, make('p', 'Light ' + Math.round(p.light) + ', contrast ' + Math.round(p.contrast), 'small')); }
        if (gallery === ourPictures) { const d = make('div', '', 'count'); [['bot', 'Chatbot'], ['you', Notes.alone() ? 'I' : 'We']].forEach(([k, l]) => { const e = make('label', l + ' '), x = make('input'); x.type = 'number'; x.min = 0; x.max = 9999; x.inputMode = 'numeric'; x.value = (people[p.id] || {})[k] || ''; x.setAttribute('aria-label', 'People in picture ' + p.id + ', counted by ' + (k === 'bot' ? 'the chatbot' : Notes.alone() ? 'me' : 'us')); x.addEventListener('input', () => { const o = people[p.id] = people[p.id] || {}; if (x.value.trim()) o[k] = x.value.trim(); else delete o[k]; if (!Object.keys(o).length) delete people[p.id]; }); e.append(x); d.append(e); }); const save = make('a', 'Save'); save.href = p.src; save.download = p.file; save.className = 'small noprint'; save.setAttribute('aria-label', 'Save picture ' + p.id); d.append(save); f.append(make('p', 'People counted', 'small muted'), d); }
        return f; }));
      $('picsay').textContent = measured ? 'The scale goes from 0 for black to 100 for white.' : '';
    };
    const measure = () => Promise.all(gallery.map(p => new Promise(ok => { const i = new Image(); i.onload = () => { try { [p.light, p.contrast] = light(i); } catch (e) { /* the browser does not let us read the picture */ } ok(); }; i.onerror = ok; i.src = p.src; }))).then(() => { measured = gallery.some(p => p.light !== undefined); cards(); if (!measured) $('picsay').textContent = 'This browser does not let the page measure the pictures.'; });
    $('measure').addEventListener('click', () => { $('sort').value = 'light'; measure().then(changed); }); $('sort').addEventListener('change', () => ['light', 'contrast'].includes($('sort').value) && !measured ? measure() : cards()); document.addEventListener('mode', () => cards());

    /* ---------- Topics ---------- */
    let result = null, last = null, seed = 1, names = {}, chosen = 0, here = null, turn = 0;
    const used = { k: 6, stop: true, out: [] }, K = () => used.k, stop = () => used.stop, out = () => used.out, take = () => { used.k = +$('k').value; used.stop = $('small').value === 'out'; used.out = Topics.words($('out').value); };   /* the settings of the last calculation, not of the fields */
    const key = () => [text.own ? 'own' : 'book', K(), stop() ? 1 : 0, out().join('+'), seed].join('|');
    const name = k => (names[key()] || {})[k] || '', label = k => 'Topic ' + (k + 1) + (name(k) ? ', ' + name(k) : '');
    const where = j => { const p = text.passages[j], s = make('span', '', 'small muted'); s.append('From “' + text.chapters[p[0]][0] + '”'); if (!text.own) s.append(', around ', pageLink(p[1])); s.append('. '); return s; };
    const share = () => text.chapters.map((_, c) => { const d = result.share.filter((_, j) => text.passages[j][0] === c); return [...Array(result.K).keys()].map(k => d.reduce((a, x) => a + x[k], 0) / (d.length || 1)); });
    const settings = () => num(text.passages.length) + ' passages, ' + num(result.vocab) + ' different words, ' + result.K + ' topics, start number ' + seed + (stop() ? ', without small words' : ', with small words') + (out().length ? ', also without ' + out().join(', ') : '');
    const topics = () => {
      $('topics').replaceChildren(...result.top.map((t, k) => {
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
    /* All topics in all chapters */
    const map = m => {
      const t = $('map'), hr = make('tr'); hr.append(make('th', text.own ? 'Part' : 'Chapter')); result.top.forEach((_, k) => { const th = make('th', String(k + 1)); th.scope = 'col'; th.title = label(k); hr.append(th); });
      const say = (c, k, v) => { $('fieldsay').textContent = label(k) + ' makes up ' + pc(v) + ' of “' + text.chapters[c][0] + '”.'; };
      t.replaceChildren(hr, ...m.map((r, c) => { const tr = make('tr'), th = make('th', title(c)); th.scope = 'row'; tr.append(th, ...r.map((v, k) => { const td = make('td', v >= .25 ? String(Math.round(v * 100)) : ''); td.style.background = shade(v); td.style.color = v > .64 ? '#FFFFFF' : '#1F1D21'; td.tabIndex = 0; td.setAttribute('aria-label', label(k) + ', ' + pc(v)); ['mouseenter', 'focus', 'click'].forEach(e => td.addEventListener(e, () => say(c, k, v))); return td; })); return tr; }));
      $('fieldsay').textContent = 'The page writes the percentage into a field from 25% on. Point at another field to see its percentage.';
      $('key').textContent = result.top.map((w, k) => (k + 1) + ' ' + (name(k) || w.slice(0, 3).map(x => x[0]).join(', '))).join(' · ');
    };
    /* One topic as a line through the text */
    const line = () => {
      const W = Math.min(760, Math.max(300, $('line').clientWidth || 760)), H = 232, L = 46, T = 14, B = 46, n = text.passages.length, w = +$('smooth').value, v = result.share.map(d => d[chosen]), x = j => L + (j + .5) / n * (W - L - 6), y = s => T + (1 - s) * (H - T - B), few = text.chapters.length < 26;
      const s = v.map((_, j) => { const a = v.slice(Math.max(0, j - w), j + w + 1); return a.reduce((p, q) => p + q, 0) / a.length; }), g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label(chosen) + ' from the beginning to the end of the text' });
      text.chapters.forEach((ch, c) => { const js = text.passages.map((p, j) => p[0] === c ? j : -1).filter(j => j >= 0); if (!js.length) return; const a = x(js[0] - .5), b = x(js[js.length - 1] + .5); if (c % 2) g.append(svg('rect', { x: a, y: T, width: b - a, height: H - T - B, fill: '#F4F4F5' })); if (few && (W > 600 || c % 2 === 0)) g.append(svg('text', { x: (a + b) / 2, y: H - 27, 'text-anchor': 'middle', 'font-size': 13, fill: '#555555' }, String(c + 1))); });
      [0, .5, 1].forEach(q => g.append(svg('line', { x1: L, x2: W - 6, y1: y(q), y2: y(q), stroke: '#D5D9DF', 'stroke-width': 1 }), svg('text', { x: L - 6, y: y(q) + 4, 'text-anchor': 'end', 'font-size': 13, fill: '#555555' }, pc(q))));
      const pts = s.map((q, j) => x(j).toFixed(1) + ',' + y(q).toFixed(1)); g.append(svg('polygon', { points: `${x(0)},${y(0)} ${pts.join(' ')} ${x(n - 1)},${y(0)}`, fill: '#3F6391', 'fill-opacity': .14 }), svg('polyline', { points: pts.join(' '), fill: 'none', stroke: '#3F6391', 'stroke-width': 2, 'stroke-linejoin': 'round' }), svg('text', { x: (L + W) / 2, y: H - 8, 'text-anchor': 'middle', 'font-size': 13, fill: '#555555' }, text.own ? 'Parts of the text' : 'Chapters of the book'));
      const hair = svg('line', { y1: T, y2: H - B, stroke: '#BC0031', 'stroke-width': 1.5, visibility: 'hidden' }), dot = svg('circle', { r: 5, fill: '#BC0031', stroke: '#FFFFFF', 'stroke-width': 2, visibility: 'hidden' }); g.append(hair, dot);
      const show = (j, read) => { here = j; hair.setAttribute('x1', x(j)); hair.setAttribute('x2', x(j)); dot.setAttribute('cx', x(j)); dot.setAttribute('cy', y(s[j])); [hair, dot].forEach(e => e.setAttribute('visibility', 'visible')); const p = $('linesay'); p.replaceChildren(where(j), 'The topic makes up ' + pc(v[j]) + ' of this passage' + (w ? ', and ' + pc(s[j]) + ' on average with the passages around it' : '') + '. '); if (read) p.append(make('span', text.passages[j][2], 'pass')); else p.append('Click to read it.'); };
      const at = e => { const r = g.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width * W - L) / (W - L - 6) * n - .5))); };
      g.tabIndex = 0; g.addEventListener('mousemove', e => show(at(e))); g.addEventListener('click', e => show(at(e), true));
      g.addEventListener('keydown', e => { const q = { ArrowRight: 1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (q) { e.preventDefault(); show(Math.max(0, Math.min(n - 1, (here === null ? 0 : here) + q)), true); } else if (e.key === 'Enter') show(here || 0, true); });
      $('line').replaceChildren(g); $('linesay').textContent = 'Point at the line to see where you are, and click to read the passage.'; here = null;
    };
    const visuals = () => {
      if (!result) return; const m = share(), s = $('topic'); s.replaceChildren(...result.top.map((w, k) => { const o = make('option', label(k) + (name(k) ? '' : ' (' + w.slice(0, 3).map(x => x[0]).join(', ') + ')')); o.value = k; return o; })); s.value = chosen; map(m); if ($('more').open) line();
      $('result').textContent = 'Settings: ' + settings() + '.\nText: ' + source() + '.\n\n' + result.top.map((w, k) => label(k) + ' (' + pc(result.size[k]) + '): ' + w.slice(0, 10).map(x => x[0]).join(', ') + '\n   strongest in ' + m.map((r, c) => [r[k], c]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([v, c]) => text.chapters[c][0] + ' ' + pc(v)).join(', ')).join('\n');
    };
    const calculate = keep => {
      take(); const say = $('calcsay'), my = ++turn, busy = b => { $('calc').disabled = $('again').disabled = b; };
      const d = Topics.prepare(text.passages.map(p => p[2]), { stop: stop(), out: out(), least: text.own && text.passages.length < 300 ? 2 : 4, most: text.own && text.passages.length < 60 ? .5 : .2 });
      if (text.passages.length < 20 || d.vocab.length < 30) { say.textContent = 'This is too little text for topics. The page needs at least 20 passages, which is about 2,500 words.'; busy(false); return; }
      busy(true); const m = Topics.begin(d, K(), { seed }), all = Topics.rounds(d, K()); let r = 0;
      const step = () => { if (my !== turn) return; const t = performance.now(); while (r < all && performance.now() - t < 60) { m.round(); r++; } if (r < all) { say.textContent = 'The page is calculating, ' + pc(r / all) + ' …'; setTimeout(step); return; }
        last = keep ? result : null; result = m.result(); chosen = Math.min(chosen, result.K - 1); busy(false); say.textContent = 'Calculated from ' + settings() + '.'; $('after').hidden = false; topics(); visuals(); changed(); };
      say.textContent = 'The page is calculating …'; setTimeout(step, 30);
    };
    $('calc').addEventListener('click', () => { seed = 1; chosen = 0; calculate(false); }); $('again').addEventListener('click', () => { seed = result ? seed + 1 : 1; calculate(!!result); });
    $('topic').addEventListener('change', () => { chosen = +$('topic').value; visuals(); }); $('smooth').addEventListener('change', () => result && line()); $('more').addEventListener('toggle', () => result && $('more').open && line());

    /* ---------- Step 5: a collection. Nothing of it is saved or sent ---------- */
    const use = t => { text = t; chapter = -1; learn(); top(); find(); turn++; result = last = null; seed = 1; chosen = 0; $('after').hidden = true; $('calc').disabled = $('again').disabled = false; $('calcsay').textContent = ''; $('topics').replaceChildren(); $('result').textContent = 'Calculate the topics first.'; document.querySelectorAll('.which').forEach(e => { e.textContent = t.own ? 'The page now uses ' + source() + ', with ' + num(parts.reduce((a, b) => a + b, 0)) + ' words.' : ''; }); };
    $('files').addEventListener('change', async () => {
      const f = [...$('files').files].filter(x => /\.txt$/i.test(x.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })), say = $('filesay'); if (!f.length) { say.textContent = 'Choose files that end in .txt.'; return; }
      if (f.reduce((a, x) => a + x.size, 0) > 3e7) { say.textContent = 'These files are larger than 30 MB together. This is too much for the page.'; return; }
      say.textContent = 'The page is reading …'; const t = await Promise.all(f.map(async x => [x.name, decode(await x.arrayBuffer())])), full = t.filter(([, s]) => tokens(s).length >= 20), empty = t.filter(x => !full.includes(x)).map(x => x[0]); if (!full.length) { say.textContent = 'There are no words in these files.'; return; }
      use(collection(full)); say.textContent = 'The page now uses ' + source() + ', with ' + num(parts.reduce((a, b) => a + b, 0)) + ' words, in step 2 and for the topics.' + (empty.length ? ' It left out ' + list(empty) + ', because there is almost no text in ' + (empty.length === 1 ? 'it' : 'them') + '.' : '');
    });
    $('photos').addEventListener('change', () => { const f = [...$('photos').files].filter(x => x.type.startsWith('image/')).slice(0, 200), say = $('photosay'); if (!f.length) { say.textContent = 'Choose pictures, for example .jpg or .png.'; return; } gallery.forEach(p => p.src.startsWith('blob:') && URL.revokeObjectURL(p.src)); gallery = f.map((x, i) => ({ id: 'own' + i, src: URL.createObjectURL(x), t: x.name })); $('sort').value = 'light'; choose('pictures'); measure().then(() => { say.textContent = 'The page has measured ' + (f.length === 1 ? 'one picture' : f.length + ' pictures') + '. You see ' + (f.length === 1 ? 'it' : 'them') + ' in step 3 under “Pictures”.'; }); });
    $('back').addEventListener('click', () => { use(BOOK); gallery = ourPictures; cards(); ['files', 'photos'].forEach(i => { $(i).value = ''; }); $('photosay').textContent = ''; $('filesay').textContent = 'The page uses the book and its pictures again.'; });
    document.querySelectorAll('button[data-copy]').forEach(b => b.addEventListener('click', () => copy($(b.dataset.copy).textContent, b.nextElementSibling)));
    const eight = [...document.querySelectorAll('#eight li')].map(l => l.textContent.trim()); $('prompt').textContent = $('prompt').textContent.replace('[PASSAGES]', () => eight.map((t, i) => 'ABCDEFGH'[i] + '. ' + t).join('\n'));

    learn(); top(); choose('');
    Notes.start({ unit: 'analyse', title: 'Analyse', parts: {
      choice: { get: () => choice ? { choice, measured } : [], set: d => { if (typeof d.choice === 'string') choose(d.choice); if (d.measured === true) measure(); } },
      people: { at: $('gallery'), get: () => people, set: d => Object.entries(d).forEach(([k, v]) => { if (ourPictures.some(p => String(p.id) === k) && v && typeof v === 'object') people[k] = Object.fromEntries(Object.entries(v).filter(([a, b]) => ['bot', 'you'].includes(a) && typeof b === 'string')); }), lines: () => { const r = ourPictures.filter(p => people[p.id]); return r.length ? [['People counted in the pictures', r.map(p => p.id + '. ' + p.t + ': chatbot ' + (people[p.id].bot || '?') + ', ' + (Notes.alone() ? 'I ' : 'we ') + (people[p.id].you || '?')).join('\n')]] : []; } },
      names: { at: $('topics'), get: () => result && !text.own || Object.keys(names).length ? { names, seed: text.own ? 1 : seed, chosen, done: !!result && !text.own } : [], set: d => { if (d.names && typeof d.names === 'object') names = Object.fromEntries(Object.entries(d.names).filter(([, v]) => v && typeof v === 'object')); if (Number.isInteger(d.seed) && d.seed > 0 && d.seed < 1000) seed = d.seed; if (Number.isInteger(d.chosen)) chosen = Math.max(0, d.chosen); if (d.done) setTimeout(() => calculate(false)); }, lines: () => result && !text.own && Object.keys(names[key()] || {}).length ? [['Our topics', $('result').textContent]] : [] } } });
    top(); find(); cards(); if ($('table').value.trim()) draw();
  };
  return { start, collection, table, CAPTIONS };
})();
