/* The course "Digital research with a chatbot". Everything is counted in the browser, and nothing that a student writes or loads is sent.
   Every page calls Course.<page>() and then Course.copies(). */
window.Course = (() => {
  const $ = i => document.getElementById(i), make = Notes.make;
  const svg = (tag, o, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(o).forEach(([k, v]) => e.setAttribute(k, v)); if (text) e.textContent = text; return e; };
  const num = v => v.toLocaleString('en-GB'), one = v => v.toFixed(2), times = n => n === 1 ? 'once' : n === 2 ? 'twice' : num(n) + ' times', changed = () => document.dispatchEvent(new Event('change'));
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const tally = a => { const m = new Map(); a.forEach(x => m.set(x, (m.get(x) || 0) + 1)); return m; };
  const LETTER = 'a-zà-öø-ÿ', tokens = s => s.toLowerCase().replace(/[’']s(?![a-zà-ÿ])/g, '').match(new RegExp('[' + LETTER + ']+', 'g')) || [];
  const option = (v, t) => { const o = make('option', t === undefined ? v : t); o.value = v; return o; };
  const data = i => JSON.parse($(i).textContent);

  /* ---------- Copy and download ---------- */
  const copy = (text, s) => { const no = () => { s.textContent = 'Select the text and copy it by hand.'; }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => { s.textContent = 'Copied.'; setTimeout(() => { s.textContent = ''; }, 2500); }, no); else no(); };
  const copies = () => document.querySelectorAll('button[data-copy]').forEach(b => b.addEventListener('click', () => copy($(b.dataset.copy).textContent, b.parentElement.querySelector('[role=status]'))));
  const give = (name, text, type = 'text/csv') => { const a = make('a'); a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };

  /* ---------- Tables (CSV) ---------- */
  const parse = (text, sep) => {
    text = text.replace(/^\uFEFF/, ''); const first = text.split(/\r?\n/, 1)[0];
    sep = sep || [',', ';', '\t'].map(s => [first.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) { const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"' && !f) q = true;
      else if (c === sep) { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; }
      else f += c; }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  };
  const objects = text => { const [h, ...rows] = parse(text); if (!h) return []; const names = h.map(x => x.trim().toLowerCase()); return rows.map(r => Object.fromEntries(names.map((n, i) => [n, r[i] || '']))); };
  const csv = rows => '\uFEFF' + rows.map(r => r.map(x => /[",;\n\r\t]/.test(x = String(x)) ? '"' + x.replace(/"/g, '""') + '"' : x).join(',')).join('\r\n') + '\r\n';
  const kept = {}, load = url => kept[url] = kept[url] || fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.text(); }).then(objects).catch(e => { delete kept[url]; throw e; });
  const decode = b => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); } };
  const late = s => { s.textContent = 'The table could not be loaded. Check your connection and load the page again.'; };

  /* ---------- Bars ---------- */
  const bars = (box, items, click) => { const m = Math.max(...items.map(i => i.v), 1e-9); box.replaceChildren(...items.map((i, k) => { const d = make(click ? 'button' : 'div', '', 'hb'), t = make('i'), b = make('b'); b.style.width = (i.v / m * 100) + '%'; t.append(b); d.append(make('span', i.label), t, make('span', i.text === undefined ? num(i.v) : i.text)); if (click) { d.type = 'button'; d.disabled = !i.v; d.setAttribute('aria-pressed', !!i.on); d.addEventListener('click', () => { click(i, k); box.children[k].focus(); }); } return d; })); };

  /* ---------- Your own table ---------- */
  const mytable = () => {
    /* Word and Excel files are zip files with XML inside. The browser can open them without any help. */
    const unzip = async buf => {
      const v = new DataView(buf), u = new Uint8Array(buf), out = {}; let e = buf.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
      let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
      for (let i = 0; i < n; i++) { const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), a = v.getUint16(p + 28, true), name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + a)), at = v.getUint32(p + 42, true), from = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
        if (/\.(xml|rels)$/.test(name)) out[name] = () => { const b = u.subarray(from, from + size); return how ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : Promise.resolve(new TextDecoder().decode(b)); };
        p += 46 + a + v.getUint16(p + 30, true) + v.getUint16(p + 32, true); }
      return out;
    };
    const xml = async get => new DOMParser().parseFromString(await get(), 'application/xml'), all = (x, n) => [...x.getElementsByTagNameNS('*', n)];
    const word = async buf => all(await xml((await unzip(buf))['word/document.xml']), 'p').map(p => all(p, '*').filter(x => ['t', 'tab', 'br'].includes(x.localName)).map(x => x.localName === 't' ? x.textContent : ' ').join('').trim()).filter(Boolean).join('\n');
    const excel = async buf => {
      const z = await unzip(buf), s = z['xl/sharedStrings.xml'] ? all(await xml(z['xl/sharedStrings.xml']), 'si').map(x => all(x, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('')) : [];
      const names = Object.keys(z).filter(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })); let first = names[0];
      try { const id = all(await xml(z['xl/workbook.xml']), 'sheet')[0].getAttribute('r:id'), t = all(await xml(z['xl/_rels/workbook.xml.rels']), 'Relationship').find(r => r.getAttribute('Id') === id).getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/'); if (z[t]) first = t; } catch (e) { /* take the first sheet by its name */ }
      /* Excel keeps a date as a number, and only the style says that it is a date */
      let dates = []; if (z['xl/styles.xml']) { const d = await xml(z['xl/styles.xml']), own = new Set(all(d, 'numFmt').filter(n => /[yj]/i.test(n.getAttribute('formatCode').replace(/"[^"]*"|\[[^\]]*\]/g, ''))).map(n => +n.getAttribute('numFmtId'))), xf = all(d, 'cellXfs')[0]; if (xf) dates = all(xf, 'xf').map(n => { const k = +n.getAttribute('numFmtId'); return k >= 14 && k <= 17 || k === 22 || own.has(k); }); }
      const day = (v, c) => dates[+c.getAttribute('s')] && /^\d+(\.\d+)?$/.test(v) ? new Date(Date.UTC(1899, 11, 30) + Math.floor(+v) * 864e5).toISOString().slice(0, 10) : v;
      return { more: names.length > 1, rows: all(await xml(z[first]), 'row').map(r => { const o = []; all(r, 'c').forEach((c, k) => { const ref = (c.getAttribute('r') || '').replace(/\d/g, ''), i = ref ? [...ref].reduce((a, x) => a * 26 + x.charCodeAt(0) - 64, 0) - 1 : k, v = all(c, 'v')[0], t = c.getAttribute('t'); o[i] = t === 's' ? s[+v.textContent] || '' : t === 'inlineStr' ? all(c, 't').map(x => x.textContent).join('') : v ? (t && t !== 'n' ? v.textContent : day(v.textContent, c)) : ''; }); return Array.from(o, x => x || ''); }) };
    };
    /* Everything that was chosen: single texts, and one table */
    let texts = [], sheet = null, made = [], notes = [];
    const YEAR = /(?:^|\D)(1[4-9]\d\d|20\d\d)(?!\d)/, year = x => { const m = YEAR.exec(x || ''); return m ? m[1] : ''; };
    const words = t => t.split(/\s+/).filter(Boolean).length;
    const cut = raw => {
      const how = $('row').value, clean = t => t.replace(/\s+/g, ' ').trim(); if (how === 'whole') return [clean(raw)].filter(Boolean); if (how === 'paragraph') return raw.split(/\n+/).map(clean).filter(Boolean);
      const out = []; let cur = ''; clean(raw).split(/(?<=[.!?]["”’]?)\s+/).forEach(s => { cur = (cur + ' ' + s).trim(); if (words(cur) >= 120) { out.push(cur); cur = ''; } }); if (cur) { if (out.length && words(cur) < 30) out[out.length - 1] += ' ' + cur; else out.push(cur); } return out;
    };
    const setSheet = (name, rows, more) => {
      rows = rows.filter(r => r.some(x => x.trim())); const wide = Math.max(...rows.map(r => r.filter(x => x.trim()).length)); while (rows.length > 1 && wide > 1 && rows[0].filter(x => x.trim()).length < 2) rows.shift();
      if (!rows.length) { notes.push('There is nothing in ' + name + '.'); return; }
      const n = Math.max(...rows.map(r => r.length)), named = rows.length > 1 && !rows[0].some(x => x.trim().length > 60 || /^\d{4}$/.test(x.trim())), head = Array.from({ length: n }, (_, i) => (named && (rows[0][i] || '').trim()) || 'column ' + (i + 1)), body = named ? rows.slice(1) : rows, col = i => body.map(r => (r[i] || '').trim()), low = head.map(h => h.toLowerCase());
      const size = head.map((_, i) => col(i).reduce((a, x) => a + x.length, 0)); let t = low.findIndex(h => /^(full ?)?(text|texts|tekst|teksten|texte)$/.test(h)); if (t < 0) t = size.indexOf(Math.max(...size));
      const full = i => col(i).filter(Boolean), share = i => full(i).length ? full(i).filter(x => x.length < 40 && year(x)).length / full(i).length : 0; let y = low.findIndex((h, i) => i !== t && /^(year|jaar|jahr|année|anno|año)$/.test(h)); if (y < 0) y = head.findIndex((_, i) => i !== t && share(i) > .6);
      sheet = { name, head, body }; $('textcol').replaceChildren(...head.map((h, i) => option(String(i), h))); $('textcol').value = String(t); $('yearcol').replaceChildren(option('', 'there is none'), ...head.map((h, i) => option(String(i), h))); $('yearcol').value = y < 0 ? '' : String(y);
      if (more) notes.push('The file ' + name + ' has more than one sheet. The page took the first one.');
    };
    const show = () => {
      const rows = []; let empty = 0;
      texts.forEach(x => { const c = cut(x.text); if (!c.length) empty++; c.forEach(t => rows.push({ year: x.year, ...(x.author ? { author: x.author } : {}), ...(x.file ? { file: x.file } : {}), text: t })); });
      if (sheet) { const t = +$('textcol').value, y = $('yearcol').value, same = y !== '' && sheet.body.every(r => year(r[y]) === (r[y] || '').trim()); sheet.body.forEach(r => { const o = { year: y === '' ? '' : year(r[y]) }; sheet.head.forEach((h, i) => { if (i === t || (i === +y && y !== '' && same) || h.toLowerCase() === 'id') return; const k = h.toLowerCase(); o[['year', 'text'].includes(k) ? k + ' (old)' : k] = (r[i] || '').trim(); }); const c = cut(r[t] || ''); if (!c.length) empty++; c.forEach(x => rows.push({ ...o, text: x })); }); }
      const keys = ['year', ...new Set(rows.flatMap(Object.keys).filter(k => k !== 'year' && k !== 'text')), 'text'].filter(k => k !== 'year' || rows.some(r => r.year));
      made = [['id', ...keys], ...rows.map((r, i) => [i + 1, ...keys.map(k => r[k] || '')])]; const n = rows.length, years = rows.map(r => +r.year).filter(Boolean), no = n - years.length, say = [];
      $('result').hidden = !n; $('columns').hidden = !sheet; $('again').hidden = !(texts.length || sheet || notes.length);
      if (n) say.push('Your table has ' + num(n) + (n === 1 ? ' row' : ' rows') + (years.length ? years.length && Math.min(...years) !== Math.max(...years) ? ', from ' + Math.min(...years) + ' to ' + Math.max(...years) : ', all from ' + years[0] : '') + '.');
      if (n && no) say.push(years.length ? (no === 1 ? 'One row has' : num(no) + ' rows have') + ' no year.' : 'There is no year in it. This is fine, but you cannot follow words over time.');
      if (empty) say.push((empty === 1 ? 'One row had' : num(empty) + ' rows had') + ' no text, so the page left ' + (empty === 1 ? 'it' : 'them') + ' out.');
      const bad = rows.filter(r => /\uFFFD|Ã[\u0080-\u00BF]|â€/.test(r.text)).length; if (bad) say.push('Some letters look broken in ' + num(bad) + (bad === 1 ? ' row.' : ' rows.') + ' If you can, load the Word or Excel file itself.');
      if (rows.some(r => r.text.length > 32767)) say.push('At least one text is very long. Excel would cut it, but a chatbot can read it. You can also divide the texts below.');
      $('madesay').replaceChildren(...[...say, ...notes].map(x => make('span', x + ' ')));
      if (n) $('preview').querySelector('table').replaceChildren(...made.slice(0, 6).map((r, i) => { const tr = make('tr'); r.forEach((x, k) => { x = String(x); const c = make(i ? 'td' : 'th', x.length > 90 ? x.slice(0, 90) + ' …' : x); if (!i) c.scope = 'col'; tr.append(c); }); return tr; }));
    };
    const read = async f => {
      const name = f.name, buf = await f.arrayBuffer(), end = (/\.([^.]+)$/.exec(name) || ['', ''])[1].toLowerCase(), add = text => texts.push({ year: year(name.replace(/\.[^.]*$/, '')), file: name, text });
      try { if (end === 'docx') add(await word(buf)); else if (end === 'xlsx') { const x = await excel(buf); setSheet(name, x.rows, x.more); } else if (['csv', 'tsv'].includes(end)) setSheet(name, parse(decode(buf)), false); else if (end === 'txt' || f.type === 'text/plain') add(decode(buf));
        else if (end === 'pdf') notes.push('The page cannot read ' + name + '. Open the PDF, copy its text and paste it in the field below.'); else if (['doc', 'xls', 'odt', 'ods', 'numbers', 'pages', 'rtf'].includes(end)) notes.push('The page cannot read ' + name + '. Open it and save it as a Word (.docx) or Excel (.xlsx) file.'); else notes.push('The page cannot read ' + name + '.');
      } catch (e) { notes.push('The page could not open ' + name + '. Is it damaged or protected with a password?'); }
    };
    const take = async files => { notes = []; const F = [...files].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })); $('madesay').textContent = 'The page is reading …'; for (const f of F) await read(f); $('choose').value = ''; show(); };
    $('choose').addEventListener('change', () => take($('choose').files)); const drop = document.querySelector('.pickfile'); drop.addEventListener('dragover', e => e.preventDefault()); drop.addEventListener('drop', e => { e.preventDefault(); take(e.dataTransfer.files); });
    $('addtext').addEventListener('click', () => { const t = $('onetext').value.trim(); notes = []; if (!t) { $('typedsay').textContent = 'Paste a text first.'; return; } texts.push({ year: year($('oneyear').value), author: $('oneauthor').value.trim(), text: t }); $('onetext').value = ''; $('typedsay').textContent = 'The text is in your table. You can add the next one.'; show(); $('onetext').focus(); });
    ['row', 'textcol', 'yearcol'].forEach(i => $(i).addEventListener('change', show));
    $('again').addEventListener('click', () => { texts = []; sheet = null; notes = []; $('typedsay').textContent = ''; show(); $('choose').focus(); });
    $('save').addEventListener('click', () => give('my-table.csv', csv(made)));
  };

  /* ---------- 8. Similar texts ---------- */
  const similar = () => {
    let G = null; const stop = new Set(data('stop'));
    const calc = R => {
      const by = new Map(); R.forEach(r => { const k = r.year + ' ' + r.hearing; if (!by.has(k)) by.set(k, []); by.get(k).push(...tokens(r.text)); });
      const names = [...by.keys()], D = [...by.values()], n = D.length, K = D.map(d => tally(d.filter(w => w.length > 1 && !stop.has(w)))), df = new Map(); K.forEach(k => k.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1)));
      const X = K.map(k => { const v = new Map(); let s = 0; k.forEach((c, w) => { const x = c * (Math.log((1 + n) / (1 + df.get(w))) + 1); v.set(w, x); s += x * x; }); s = Math.sqrt(s); v.forEach((x, w) => v.set(w, x / s)); return v; });
      const top = [...tally(D.flat())].sort((a, b) => b[1] - a[1]).slice(0, 50).map(x => x[0]), F = D.map(d => { const c = tally(d); return top.map(w => (c.get(w) || 0) / d.length); });
      const Z = F.map(() => []); top.forEach((_, j) => { const c = F.map(f => f[j]), m = c.reduce((a, b) => a + b) / n, s = Math.sqrt(c.reduce((a, b) => a + (b - m) ** 2, 0) / n); c.forEach((x, i) => { Z[i][j] = s ? (x - m) / s : 0; }); });
      const shared = (i, j) => [...X[i]].filter(([w]) => X[j].has(w)).map(([w, x]) => [w, x * X[j].get(w)]).sort((a, b) => b[1] - a[1]);
      return { names, subject: (i, j) => shared(i, j).reduce((a, x) => a + x[1], 0), small: (i, j) => Z[i].reduce((a, z, k) => a + Math.abs(z - Z[j][k]), 0) / top.length, words: (i, j) => shared(i, j).slice(0, 8).map(x => x[0]) };
    };
    const show = () => {
      const i = +$('hear').value, small = $('by').value === 'small', L = G.names.map((name, j) => ({ name, j, v: j === i ? 0 : G[small ? 'small' : 'subject'](i, j) })).filter(x => x.j !== i).sort((a, b) => small ? a.v - b.v : b.v - a.v).slice(0, 5);
      bars($('alike'), L.map(x => ({ label: x.name, v: x.v, text: x.v.toFixed(2) }))); $('why').textContent = small ? 'These are distances, so the shortest bar is the most similar hearing.' : 'The words that connect the first pair most: ' + G.words(i, L[0].j).join(', ') + '.';
    };
    $('compare').addEventListener('click', () => { $('simsay').textContent = 'The page is comparing …'; load('data/hearings.csv').then(R => { if (!G) { G = calc(R); $('hear').replaceChildren(...G.names.map((h, i) => option(String(i), h))); $('hear').value = String(G.names.findIndex(h => h.startsWith('1982'))); } $('simsay').textContent = ''; $('simbox').hidden = false; show(); }, () => late($('simsay'))); });
    ['hear', 'by'].forEach(i => $(i).addEventListener('change', show));
    return {};
  };

  /* ---------- The project ---------- */
  const study = () => {
    const METHODS = [['words', 'Words'], ['topics', 'Topics'], ['names', 'Names'], ['tone', 'Tone'], ['similar', 'Similar texts']]; let own = null, file = '', rows = [];
    const prompts = () => METHODS.forEach(([k]) => { const p = $('p-' + k), i = $('in-' + k); if (!i) return; const v = i.value.split(',').map(x => x.trim()).filter(Boolean); p.textContent = v.length ? p.dataset.prompt.replace('[WORDS]', k === 'tone' ? v.map(x => '“' + x + '”').join(', ') : v.join(', ')) : p.dataset.prompt; });
    /* Ten rows by chance, the same ones for the same number */
    const chance = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const draw = quiet => {
      const say = $('drawsay'), n = +$('seed').value, w = $('must').value.toLowerCase().trim(); if (!Number.isInteger(n) || n < 1 || n > 999) { say.textContent = 'Choose a number from 1 to 999.'; return; } say.textContent = 'The table is loading …';
      (own ? Promise.resolve(own) : load('data/hearings.csv')).then(R => {
        const X = R.map((r, i) => ({ ...r, id: (r.id || '').trim() || String(i + 1) })).filter(r => r.text.trim() && (!w || (' ' + tokens(r.text).join(' ') + ' ').includes(' ' + tokens(w).join(' ') + ' '))), f = chance(n); for (let i = X.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [X[i], X[j]] = [X[j], X[i]]; }
        rows = X.slice(0, 10).sort((a, b) => a.id - b.id || a.id.localeCompare(b.id)); $('sample').hidden = !rows.length; $('sample').scrollTop = 0;
        $('sample').replaceChildren(...rows.map(r => { const p = make('p'); p.append(make('b', r.id + '. '), make('span', [r.year, r.speaker || r.author].filter(Boolean).join(', ') + '. ', 'small muted'), r.text); return p; }));
        $('sampletext').textContent = rows.map(r => '[' + r.id + '] ' + r.text.trim()).join('\n\n');
        say.textContent = X.length ? (w ? 'The word is in ' + num(X.length) + ' of ' + num(R.length) + ' rows. ' : '') + (X.length < 10 ? 'These are all of them.' : 'Here are ten rows' + (own ? ' from ' + file : ' from the hearings') + '.') : 'No row has this word.'; drawn = true; report();
      }, () => late(say));
    }; let drawn = false;
    const report = () => {
      const v = i => $(i) ? $(i).value.trim() : '', out = [], add = (h, t) => { if (t) out.push(h + '\n' + t); }, used = METHODS.filter(([k]) => v('r-' + k) || v('c-' + k));
      add('Question', v('question') || 'not filled in yet'); add('Collection', [v('about'), v('missing') && 'What is missing: ' + v('missing')].filter(Boolean).join('\n')); add('What we expected', v('expect')); add('Ten rows by hand', [v('byhand'), drawn && rows.length ? 'Rows ' + rows.map(r => r.id).join(', ') + (v('must') ? ', all with the word “' + v('must') + '”' : '') : ''].filter(Boolean).join('\n'));
      used.forEach(([k, n]) => add('Method: ' + n, [v('r-' + k), v('c-' + k) && 'Check: ' + v('c-' + k)].filter(Boolean).join('\n')));
      add('Where the methods agree', v('agree')); add('Where they do not agree', v('against')); add('Rows for and against', v('rows')); add('The result supports', v('yes')); add('The result does not support', v('no')); add('What comes next', v('next')); add('We asked, it decided, we checked', [v('l1'), v('l2'), v('l3')].filter(Boolean).join('\n'));
      used.forEach(([k, n]) => add('Prompt for ' + n.toLowerCase(), $('p-' + k).textContent)); $('report').textContent = document.documentElement.classList.contains('alone') ? out.join('\n\n').replace('What we expected', 'What I expected').replace('We asked, it decided, we checked', 'I asked, it decided, I checked') : out.join('\n\n');
    };
    $('draw').addEventListener('click', () => { draw(); changed(); }); $('owntable').addEventListener('change', () => { const f = $('owntable').files[0]; if (!f) { own = null; return; } f.arrayBuffer().then(b => { const d = objects(decode(b)); if (!d.length || !('text' in d[0])) { own = null; $('drawsay').textContent = 'The page needs a CSV table with a column called text. The page “Make your own table” can help.'; return; } own = d; file = f.name; draw(); }); });
    document.addEventListener('input', () => { prompts(); report(); }); document.addEventListener('mode', report);
    return { start: () => { prompts(); METHODS.forEach(([k]) => { if ($('r-' + k).value.trim()) $('m-' + k).open = true; }); if ($('byhand').value.trim() && !own) draw(); report(); } };
  };

  /* ---------- 1. The collection ---------- */
  const collection = () => {
    const TEN = data('ten'), ours = $('ourten');
    const compare = () => { const mine = TEN.map((t, i) => $('g' + (i + 1)).value), n = mine.filter(Boolean).length; $('tensay').textContent = n < TEN.length ? 'Choose a group for all ten. ' + (TEN.length - n) + ' are still open.' : ''; if (n < TEN.length) { ours.hidden = true; return; } ours.hidden = false; $('tensay').textContent = mine.filter((g, i) => g === TEN[i].group).length + ' of your 10 groups are the same as ours.'; $('tenlist').replaceChildren(...TEN.map((t, i) => { const li = make('li'); li.append(make('b', t.name + ': '), 'we say ' + t.group + (mine[i] === t.group ? '. ' : ', and you say ' + mine[i] + '. '), t.why); return li; })); };
    $('tencheck').addEventListener('click', compare);
    /* One hearing by hand, and the groups of all hearings */
    let R = null; const key = r => r.year + ' ' + r.hearing, opens = [...document.querySelectorAll('[data-open]')], waits = opens.map(o => o.querySelector('[role=status]'));
    const ready = f => load('data/hearings.csv').then(d => { if (!R) { R = d; const H = [...new Set(R.map(key))]; $('hearing').replaceChildren(...H.map(h => option(h))); $('hearing').value = H.find(h => h.startsWith('1993')); $('where').replaceChildren(option('', 'all 20 hearings'), ...H.map(h => option(h))); const G = [...new Set(R.map(r => r.group))].sort(); $('from').replaceChildren(option('', 'no group'), ...G.map(g => option(g))); $('into').replaceChildren(...G.map(g => option(g))); } f(); }, () => waits.forEach(late));
    const rowsOf = () => { const X = R.filter(r => key(r) === $('hearing').value), c = [...tally(X.map(r => r.group))].sort((a, b) => b[1] - a[1]); $('rowlist').replaceChildren(...X.map(r => make('p', r.id + ' · ' + r.speaker + ' · ' + r.role + ' · ' + r.group))); $('rowlist').scrollTop = 0; $('rowcount').textContent = num(X.length) + ' rows. ' + c.map(([g, n]) => g + ' ' + n).join(', ') + '.'; $('rowanswer').open = false; };
    const groups = () => { const from = $('from').value, into = $('into').value, h = $('where').value, by = $('what').value, X = R.filter(r => !h || key(r) === h).map(r => [r.group === from && from ? into : r.group, r.speaker]); const c = tally(by === 'rows' ? X.map(x => x[0]) : [...new Set(X.map(x => x.join('|')))].map(x => x.split('|')[0])), all = [...c.values()].reduce((a, b) => a + b, 0);
      bars($('groups'), [...c].sort((a, b) => b[1] - a[1]).map(([g, n]) => ({ label: g, v: n }))); $('groupsay').textContent = num(all) + (by === 'rows' ? ' rows' : ' speakers') + (from && from !== into ? '. The group “' + from + '” is now a part of “' + into + '”.' : '.'); };
    opens.forEach((o, k) => o.querySelector('button').addEventListener('click', () => { waits[k].textContent = 'The table is loading …'; ready(() => { waits[k].textContent = ''; $(k ? 'groupbox' : 'opened').hidden = false; o.hidden = true; if (k) groups(); else rowsOf(); $(k ? 'where' : 'hearing').focus(); }); }));
    $('hearing').addEventListener('change', rowsOf); ['from', 'into', 'where', 'what'].forEach(i => $(i).addEventListener('change', groups));
  };

  /* ---------- 2. Words over time ---------- */
  const words = () => {
    let R = null, own = '', year = ''; const name = r => own ? r.file || r.author || r.hearing || r.year : r.year + ' ' + r.hearing;
    const fill = () => { const H = [...new Set(R.map(name))].filter(Boolean); $('leave').replaceChildren(option('', 'nothing'), ...H.slice(0, 300).map(h => option(h))); R.forEach(r => { r.n = tokens(r.text).length; }); };
    const ready = f => R ? f() : load('data/hearings.csv').then(d => { if (!R) { R = d.map(r => ({ ...r })); fill(); } f(); }, () => late($('wordsay')));
    const find = () => {
      const raw = $('word').value.toLowerCase().trim(), ws = raw.split(/[\s,;]+/).filter(Boolean), say = $('wordsay'); $('found').hidden = true; if (!ws.length) { say.textContent = 'Type a word, and the page counts it.'; return; }
      const re = new RegExp(`(?<![${LETTER}])(?:` + ws.map(w => w.replace(/[’']s$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + `)(?![${LETTER}])`, 'gi'), out = $('leave').value, X = R.filter(r => !out || name(r) !== out), hits = [];
      X.forEach(r => { for (const m of r.text.matchAll(re)) hits.push([r, m.index, m[0]]); });
      if (!hits.length) { say.textContent = list(ws) + (ws.length > 1 ? ' do' : ' does') + ' not occur.'; return; }
      const Y = [...new Set(X.map(r => r.year || 'no year'))].sort(), at = r => r.year || 'no year', n = tally(hits.map(h => at(h[0]))), all = new Map(); X.forEach(r => all.set(at(r), (all.get(at(r)) || 0) + r.n)); if (year && !n.get(year)) year = '';
      const per = $('unit').value === 'per';
      bars($('years'), Y.map(y => { const k = n.get(y) || 0, v = per ? k / (all.get(y) || 1) * 1000 : k; return { label: y, v, text: per ? one(v) : num(k), on: y === year, y }; }), i => { year = year === i.y ? '' : i.y; find(); });
      const here = hits.filter(h => !year || at(h[0]) === year), rows = new Set(here.map(h => h[0])).size, sp = [...tally(here.map(h => h[0].speaker || h[0].author || ''))].filter(x => x[0]).sort((a, b) => b[1] - a[1]), shown = here.slice(0, 200);
      say.textContent = (ws.length > 1 ? list(ws) + ' occur ' : '“' + ws[0] + '” occurs ') + times(hits.length) + ' in ' + num(X.length) + ' rows.';
      $('who').textContent = (year ? 'In ' + year + ', ' : 'In all years, ') + (here.length === 1 ? 'one line in one row' : num(here.length) + ' lines in ' + num(rows) + (rows === 1 ? ' row' : ' rows')) + '.' + (sp.length ? ' ' + sp.slice(0, 4).map(([s, k]) => s + ' ' + k).join(', ') + (sp.length > 4 ? ', and ' + (sp.length - 4) + ' more speakers' : '') + '.' : '');
      $('lines').replaceChildren(...shown.map(([r, i, w]) => { const d = make('div', '', 'kwic'), s = make('span', r.year + (r.id ? ' · ' + r.id : ''), 'small muted'); s.title = (r.speaker || r.author || '') + ', row ' + r.id; d.append(s, make('span', r.text.slice(Math.max(0, i - 90), i).replace(/\s/g, ' '), 'kl'), make('b', w), make('span', r.text.slice(i + w.length, i + w.length + 90).replace(/\s/g, ' '), 'kr')); return d; })); $('lines').scrollTop = 0;
      $('linehead').textContent = (year ? 'The lines from ' + year : 'All lines') + (here.length > 200 ? ', the first 200' : '') + ', with the year and the number of the row'; $('found').hidden = false;
    };
    const go = () => ready(find); let t; $('word').addEventListener('input', () => { year = ''; clearTimeout(t); if (!R) $('wordsay').textContent = 'The table is loading …'; t = setTimeout(go, 150); }); ['unit', 'leave'].forEach(i => $(i).addEventListener('change', go));
    document.querySelectorAll('button[data-word]').forEach(b => b.addEventListener('click', () => { $('word').value = b.dataset.word; year = ''; $('wordsay').textContent = 'The table is loading …'; go(); changed(); }));
    $('row').addEventListener('input', () => { const v = $('row').value.trim(); if (!v) { $('rowtext').textContent = ''; return; } ready(() => { const r = R.find(x => x.id === v); $('rowtext').textContent = r ? r.speaker + ' (' + r.year + ', ' + r.group + '): ' + r.text : 'There is no row with this number.'; }); });
    $('mytable').addEventListener('change', () => { const f = $('mytable').files[0]; if (!f) return; f.arrayBuffer().then(b => { const d = objects(decode(b)); if (!d.length || !('text' in d[0])) { $('mysay').textContent = 'The page needs a CSV table with a column called text.'; return; } own = f.name; R = d.map((r, i) => ({ id: String(i + 1), year: '', ...r })); year = ''; fill(); $('mysay').textContent = 'The page now counts in ' + f.name + ', with ' + num(R.length) + ' rows.' + (R[0].year ? '' : ' There is no column with the year, so there is only one bar.'); $('hearingsback').hidden = false; if ($('word').value) find(); }); });
    $('hearingsback').addEventListener('click', () => { own = ''; R = null; year = ''; $('mytable').value = ''; $('mysay').textContent = 'The page counts in the hearings again.'; $('hearingsback').hidden = true; if ($('word').value) go(); });
    return { start: () => { if ($('word').value) go(); } };
  };

  /* ---------- 3. Topics ---------- */
  const topics = () => {
    const first = { rounds: '', common: '', k: '6', seed: '1' };
    const write = () => {
      const v = Object.fromEntries(Object.keys(first).map(i => [i, $(i).value])), n = Object.keys(first).filter(i => v[i] !== first[i]).length;
      $('topicprompt').textContent = 'The table has passages from a book of 1918. Write and run a program that makes a topic model (LDA) of the column “text”. Use exactly these settings: ' + v.k + ' topics, random start ' + v.seed + ', ' + (v.rounds ? v.rounds + ' rounds, ' : '') + 'and only the usual English small words left out' + (v.common ? ', together with all words that occur in more than a fifth of the passages' : '') + '. Do not try other settings, and do not compare models.\n\nFor each topic, give me the ten strongest words, and then a table with the share of each topic in each chapter. Do not give the topics names. At the end, list everything else that you decided.';
      $('settingsay').textContent = n === 0 ? 'These are the settings of your first prompt. Change one of them.' : n === 1 ? 'One setting is different from the first prompt.' : n + ' settings are different. You will not know which of them made the difference, so change only one.';
    };
    Object.keys(first).forEach(i => $(i).addEventListener('change', write)); $('firstsettings').addEventListener('click', () => { Object.entries(first).forEach(([i, v]) => { $(i).value = v; }); write(); changed(); });
    const show = () => { const v = $('passage').value.trim(); if (!v) { $('passagetext').textContent = ''; return; } $('passagetext').textContent = 'The table is loading …'; load('data/war-libraries-table.csv').then(d => { const r = d.find(x => x.id === $('passage').value.trim()); $('passagetext').textContent = r ? 'Chapter ' + r.chapter + ', “' + r.title + '”: ' + r.text : 'There is no passage with this number. The numbers go from 1 to ' + d.length + '.'; }, () => late($('passagetext'))); };
    $('passage').addEventListener('input', show); write(); return { start: write };
  };

  /* ---------- 4. People and places, and 5. Networks: lines with number; name; kind ---------- */
  const KINDS = ['person', 'company', 'organisation', 'country'];
  const kind = k => { k = k.toLowerCase().replace(/[^a-z]/g, ' ').trim(); return /^(person|people)/.test(k) ? 'person' : /^(compan|firm|business)/.test(k) ? 'company' : /^(organi|institution|agenc|universit)/.test(k) ? 'organisation' : /^(countr|nation|state)/.test(k) ? 'country' : 'other'; };
  const names = raw => raw.replace(/(person|company|organi[sz]ation|country)[ \t]+(?=\[?\d{1,4}\]?\s*[;|])/gi, '$1\n').split('\n').map(l => l.trim().replace(/^\|/, '').replace(/\|$/, '')).map(l => { const sep = [';', '|', '\t'].find(x => l.split(x).length >= 3); if (!sep) return null; const c = l.split(sep).map(x => x.trim().replace(/^["*`\[]+|["*`\]]+$/g, '')), n = /^\D{0,6}(\d+)\D?$/.exec(c[0]); return n && c[1] ? { n: +n[1], name: c[1], kind: kind(c[2]) } : null; }).filter(Boolean);
  const same = (a, b) => { const p = s => s.toLowerCase().replace(/\b(the|mr|mrs|ms|dr|senator|chairman|of|and|inc|co|corp|corporation)\b|[.,&’']/g, ' ').split(/\s+/).filter(Boolean), x = p(a), y = p(b); if (!x.length || !y.length) return false; if (x.includes('congress') !== y.includes('congress')) return false; const [s, l] = x.length < y.length ? [x, y] : [y, x]; return s.every(w => l.includes(w)) || s.length === 1 && s[0].length > 2 && l.map(w => w[0]).join('').endsWith(s[0]); };

  const people = () => {
    const SETS = data('sets'); const set = () => SETS[+$('which').value];
    const PROMPT = $('nameprompt').textContent;
    const text = () => { const s = set(); $('turns').replaceChildren(...s.turns.map(([n, , t]) => { const p = make('p'); p.append(make('b', '[' + n + '] '), t); return p; })); $('turns').scrollTop = 0; $('copytext').textContent = s.turns.map(([n, , t]) => '[' + n + '] ' + t).join('\n\n'); $('nameprompt').textContent = PROMPT.replace('[YEAR]', s.year); $('hearinghead').textContent = s.year + ', ' + s.hearing + ', ' + s.turns.length + ' turns'; const u = s.turns.slice(0, 8); $('byhandof').textContent = u[0][0] + ' to ' + u[7][0]; };
    const check = () => {
      const L = names($('answer').value), s = set(), say = $('namesay'); $('counted').hidden = !L.length; if (!L.length) { say.textContent = $('answer').value.trim() ? 'The page cannot read these lines. It needs one line for each name, with semicolons between the three parts.' : 'Paste the lines of the chatbot into the box first.'; return; }
      const ids = new Set(s.turns.map(t => t[0])), wrong = L.filter(l => !ids.has(l.n)); say.textContent = num(L.length) + (L.length === 1 ? ' line' : ' lines') + ' with ' + num(new Set(L.map(l => l.name.toLowerCase())).size) + ' different names.' + (wrong.length ? ' ' + wrong.length + (wrong.length === 1 ? ' line has' : ' lines have') + ' a number that is not in this text. Have you chosen the right hearing above?' : '');
      const c = tally(L.map(l => l.kind)); bars($('kinds'), [...KINDS, ...(c.get('other') ? ['other'] : [])].map(k => ({ label: k, v: c.get(k) || 0 })));
      /* A part of the name, its first letters (FTC) or America for the United States */
      const T = Object.fromEntries(s.turns.map(t => [t[0], t[2].toLowerCase().replace(/([a-z])\.(?=[a-z]\b|\s|[,;)]|$)/g, '$1')])), not = L.filter(l => { const t = T[l.n], w = tokens(l.name); return t && !w.some(x => x.length > 2 && t.includes(x)) && !tokens(t).includes(w.filter(x => !['of', 'the', 'and'].includes(x)).map(x => x[0]).join('')) && !(/^united states/i.test(l.name) && t.includes('america')); });
      $('notthere').textContent = not.length ? 'Look at these names again, because the turn does not have them in this form: ' + list(not.map(l => l.name + ' (' + l.n + ')')) + '.' : 'A part of every name is in its turn.';
      const words = [['consumer', 'consumers'], ['worker', 'workers'], ['employee', 'employees'], ['user', 'users'], ['people'], ['children', 'child']], W = s.turns.flatMap(t => tokens(t[2])); bars($('nobody'), words.map(w => ({ label: w.join(', '), v: W.filter(x => w.includes(x)).length })));
      const miss = s.ours.filter(o => !L.some(l => l.n === o[0] && same(l.name, o[1]))), more = L.filter(l => ids.has(l.n) && !s.ours.some(o => o[0] === l.n && same(l.name, o[1]))); const row = (h, a) => { const li = make('li'); li.append(make('b', h), a.length ? list(a) + '.' : 'nothing.'); return li; };
      $('ourlines').textContent = s.ours.map(o => o.join('; ')).join('\n'); $('differ').replaceChildren(row('In our list, but not in yours: ', miss.map(o => o[1] + ' (' + o[0] + ')')), row('In yours, but not in our list: ', more.map(l => l.name + ' (' + l.n + ')'))); $('ournumber').textContent = s.ours.length; $('doubt').textContent = s.doubt;
    };
    $('which').addEventListener('change', () => { text(); if ($('answer').value.trim()) check(); else $('counted').hidden = true; }); $('countnames').addEventListener('click', () => { check(); changed(); }); text();
    return { start: () => { text(); if ($('answer').value.trim()) check(); } };
  };

  const network = (L, rule, turns) => {
    /* turns: [number, speaker] in the order of the text. Returns the names and the lines between them */
    const nodes = new Map(), edges = new Map(), group = new Map(), order = turns.map(t => t[0]), who = new Map(turns); L.forEach(l => { const k = l.name.toLowerCase(); if (!nodes.has(k)) nodes.set(k, { id: k, name: l.name, kind: l.kind, turns: new Set(), near: new Set() }); nodes.get(k).turns.add(l.n); });
    const add = (g, k) => { if (!group.has(g)) group.set(g, new Set()); group.get(g).add(k); };
    L.forEach(l => { const k = l.name.toLowerCase(); if (rule === 'speaker') add(who.get(l.n) || 'turn ' + l.n, k); else add(l.n, k); });
    if (rule === 'next') { const numbers = order.length ? order : [...new Set(L.map(l => l.n))].sort((a, b) => a - b), old = new Map([...group].map(([g, s]) => [g, [...s]])); group.clear(); numbers.forEach((n, i) => { const a = old.get(n) || [], b = old.get(numbers[i + 1]) || []; if (a.length) { a.forEach(x => add(n, x)); a.forEach(x => b.forEach(y => { if (x !== y) add('p' + n + x + '|' + y, x), add('p' + n + x + '|' + y, y); })); } }); }
    group.forEach(s => { const a = [...s]; a.forEach((x, i) => a.slice(i + 1).forEach(y => { const k = [x, y].sort().join('|'); edges.set(k, (edges.get(k) || 0) + 1); nodes.get(x).near.add(y); nodes.get(y).near.add(x); })); });
    return { nodes: [...nodes.values()], edges: [...edges].map(([k, n]) => [...k.split('|'), n]) };
  };
  const SHAPE = { person: (x, y, r) => svg('circle', { cx: x, cy: y, r }), company: (x, y, r) => svg('rect', { x: x - r * .9, y: y - r * .9, width: r * 1.8, height: r * 1.8 }), organisation: (x, y, r) => svg('path', { d: `M${x} ${y - r * 1.25}L${x + r * 1.25} ${y}L${x} ${y + r * 1.25}L${x - r * 1.25} ${y}Z` }), country: (x, y, r) => svg('path', { d: `M${x} ${y - r * 1.2}L${x + r * 1.2} ${y + r}H${x - r * 1.2}Z` }), other: (x, y, r) => svg('circle', { cx: x, cy: y, r }) };
  const COLOUR = { person: '#3F6391', company: '#E9B44C', organisation: '#FFFFFF', country: '#8A93A0', other: '#FFFFFF' };
  const networks = () => {
    const SETS = data('sets'); let on = '';
    const turnsOf = L => { const s = SETS.find(s => { const ids = new Set(s.turns.map(t => t[0])); return L.filter(l => ids.has(l.n)).length > L.length / 2; }); return s ? { set: s, turns: s.turns } : { turns: [] }; };
    const draw = () => {
      const all = names($('lines').value), say = $('netsay'); $('netbox').hidden = !all.length; if (!all.length) { say.textContent = $('lines').value.trim() ? 'The page cannot read these lines. It needs one line for each name, with semicolons between the three parts.' : 'Put a list into the box first.'; return; }
      const { set, turns } = turnsOf(all), greet = set && set.greet; $('greetbox').hidden = !greet; const L = greet && $('greet').checked ? all.filter(l => !greet.some(([n, x]) => n === l.n && same(l.name, x))) : all, rule = $('rule').value, G = network(L, rule, turns);
      const by = [...G.nodes].sort((a, b) => b.near.size - a.near.size || a.name.localeCompare(b.name)), alone = by.filter(n => !n.near.size);
      say.textContent = G.nodes.length + ' names and ' + G.edges.length + (G.edges.length === 1 ? ' line.' : ' lines.') + (rule !== 'turn' && !turns.length ? ' The page does not know these turns, so it cannot use the speakers, and it takes the next number as the next turn.' : '');
      $('alonesay').textContent = alone.length ? 'Without a line: ' + list(alone.map(n => n.name)) + '.' : 'Every name has at least one line.';
      bars($('degree'), by.slice(0, 10).map(n => ({ label: n.name, v: n.near.size })));
      /* Place the names: they push each other away, and lines pull them together */
      const W = Math.min(820, Math.max(320, $('net').clientWidth || 760)), many = by.filter(n => n.near.size), H = Math.round(W < 500 ? 560 + many.length * 9 : 560), P = new Map(many.map((n, i) => { const a = i * 2.399963, r = Math.sqrt((i + .5) / many.length); return [n.id, { x: W / 2 + Math.cos(a) * r * W * .42, y: H / 2 + Math.sin(a) * r * H * .42 }]; })), k = Math.sqrt(W * H / Math.max(1, many.length)) * .62;
      for (let it = 0; it < 400; it++) { const heat = 14 * (1 - it / 400) + .3, D = new Map(many.map(n => [n.id, { x: 0, y: 0 }])); many.forEach((a, i) => many.slice(i + 1).forEach(b => { const p = P.get(a.id), q = P.get(b.id), dx = p.x - q.x || .1, dy = (p.y - q.y || .1) * 1.5, d = Math.hypot(dx, dy), f = k * k / d / d; D.get(a.id).x += dx * f; D.get(a.id).y += dy * f; D.get(b.id).x -= dx * f; D.get(b.id).y -= dy * f; })); G.edges.forEach(([a, b]) => { const p = P.get(a), q = P.get(b), dx = p.x - q.x, dy = p.y - q.y, f = Math.hypot(dx, dy) / k; D.get(a).x -= dx * f; D.get(a).y -= dy * f; D.get(b).x += dx * f; D.get(b).y += dy * f; }); many.forEach(n => { const p = P.get(n.id), d = D.get(n.id); d.x += (W / 2 - p.x) * .25; d.y += (H / 2 - p.y) * .25; const l = Math.hypot(d.x, d.y) || 1; p.x = Math.max(24, Math.min(W - 24, p.x + d.x / l * Math.min(l, heat))); p.y = Math.max(28, Math.min(H - 30, p.y + d.y / l * Math.min(l, heat))); }); }
      const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'Network of the names' }), size = n => 6 + Math.min(9, n.near.size), taken = many.map(n => { const p = P.get(n.id), r = size(n) + 2; return [p.x - r, p.y - r, p.x + r, p.y + r]; });
      const lines = G.edges.map(([a, b, n]) => { const p = P.get(a), q = P.get(b), e = svg('line', { x1: p.x, y1: p.y, x2: q.x, y2: q.y, stroke: '#8A93A0', 'stroke-width': 1 + Math.min(3, n - 1) * 1.5 }); g.append(e); return [e, a, b]; });
      const font = 14, shown = many.map(n => { const p = P.get(n.id), r = size(n), label = n.name.length > 24 ? n.name.slice(0, 22) + '…' : n.name, w = label.length * 7.1, spots = [[p.x + r + 5, p.y + 5, 'start', 0], [p.x - r - 5, p.y + 5, 'end', -w], [p.x, p.y - r - 7, 'middle', -w / 2], [p.x, p.y + r + 16, 'middle', -w / 2]].map(s => { const b = [s[0] + s[3], s[1] - 12, s[0] + s[3] + w, s[1] + 4], over = taken.reduce((t, o) => t + Math.max(0, Math.min(b[2], o[2]) - Math.max(b[0], o[0])) * Math.max(0, Math.min(b[3], o[3]) - Math.max(b[1], o[1])), 0) + (b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2 ? 9999 : 0); return { s, b, over }; }).sort((a, b) => a.over - b.over)[0]; taken.push(spots.b); let [x, y, anchor] = spots.s; if (spots.b[0] < 2) { anchor = 'start'; x = 3; } else if (spots.b[2] > W - 2) { anchor = 'end'; x = W - 3; }
        const e = svg('g', { class: 'node', tabindex: 0, role: 'button', 'aria-label': n.name + ', ' + n.kind + ', ' + n.near.size + (n.near.size === 1 ? ' line' : ' lines') }), sh = SHAPE[n.kind](p.x, p.y, r); Object.entries({ class: 'shape', fill: COLOUR[n.kind], stroke: '#1F1D21', 'stroke-width': 1.5 }).forEach(([a, v]) => sh.setAttribute(a, v)); e.append(sh, svg('text', { x, y, 'font-size': font, 'text-anchor': anchor, fill: '#1F1D21', stroke: '#FFFFFF', 'stroke-width': 4, 'paint-order': 'stroke' }, label));
        const pick = () => { on = n.id; shown.forEach(([m, d]) => { d.classList.toggle('on', m === n.id); d.setAttribute('opacity', m === n.id || n.near.has(m) ? 1 : .3); }); lines.forEach(([d, a, b]) => { const y = a === n.id || b === n.id; d.setAttribute('stroke', y ? '#BC0031' : '#8A93A0'); d.setAttribute('opacity', y ? 1 : .25); }); $('nodesay').textContent = n.name + ' (' + n.kind + ') is in ' + (n.turns.size === 1 ? 'turn ' : 'turns ') + list([...n.turns].map(String)) + ' and has a line to ' + list([...n.near].map(x => G.nodes.find(m => m.id === x).name)) + '.'; };
        e.addEventListener('click', pick); e.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); } }); g.append(e); return [n.id, e, pick]; });
      $('net').replaceChildren(g); $('nodesay').textContent = 'Click on a name to see its lines. With the keyboard, use Tab and Enter.'; const again = shown.find(x => x[0] === on); if (again) again[2](); else on = '';
    };
    const S4 = () => { try { const d = JSON.parse(localStorage.getItem('ai-skills-ssh:course-names') || 'null'); return d && d.fields && d.fields.answer || ''; } catch (e) { return ''; } };
    $('ours').addEventListener('click', () => { const s = SETS.find(x => x.year === 2016); $('lines').value = s.ours.map(o => o.join('; ')).join('\n'); on = ''; draw(); changed(); });
    $('mine').hidden = !S4(); $('mine').addEventListener('click', () => { $('lines').value = S4(); on = ''; draw(); changed(); });
    $('drawnet').addEventListener('click', () => { draw(); changed(); }); ['rule', 'greet'].forEach(i => $(i).addEventListener('change', () => { if ($('lines').value.trim()) draw(); }));
    let w = innerWidth, t; window.addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(t); t = setTimeout(() => { if (!$('netbox').hidden) draw(); }, 200); });
    const fillCopy = () => { $('copylines').textContent = $('lines').value.trim(); }; $('lines').addEventListener('input', fillCopy); document.addEventListener('change', fillCopy);
    return { start: () => { if ($('lines').value.trim()) draw(); fillCopy(); }, part: { get: () => $('greet').checked ? [1] : [], set: d => { $('greet').checked = !!d.length; } } };
  };

  /* ---------- 6. Tone ---------- */
  const tone = () => {
    const P = data('passages'), N = P.length; let open = false;
    const words = i => $(i).value.toLowerCase().split(/[\s,;.]+/).filter(Boolean);
    const count = (t, w) => { const s = new Set(w); return tokens(t).filter(x => s.has(x)).length; };
    const verdict = (a, b) => a > b ? 'hope' : b > a ? 'fear' : 'neither';
    const all = () => P.every((_, i) => $('w' + (i + 1)).value);
    const draw = () => {
      const A = words('hopewords'), B = words('fearwords'), a = new Set(A), b = new Set(B), L = P.map(p => { const x = count(p.text, A), y = count(p.text, B); return [x, y, verdict(x, y)]; });
      P.forEach((p, i) => { const box = $('p' + (i + 1)); if (!open) { box.textContent = p.text; return; } box.replaceChildren(...p.text.split(new RegExp('([' + LETTER + ']+)', 'i')).map(w => a.has(w.toLowerCase()) ? make('span', w, 'mark two') : b.has(w.toLowerCase()) ? make('span', w, 'mark') : document.createTextNode(w))); });
      $('showlist').hidden = open; $('showlist').disabled = !all(); $('gate').textContent = open ? '' : all() ? 'You have decided on all ten passages.' : 'Decide on all ten passages first. ' + P.filter((_, i) => !$('w' + (i + 1)).value).length + ' are still open.'; $('threereaders').hidden = !open; if (!open) return;
      const W = P.map((_, i) => $('w' + (i + 1)).value), C = P.map((_, i) => $('b' + (i + 1)).value), L3 = L.map(x => x[2]);
      P.forEach((p, i) => { const r = $('r' + (i + 1)); r.children[1].textContent = W[i] || 'open'; r.children[2].textContent = L3[i] + ' (' + L[i][0] + ' and ' + L[i][1] + ')'; r.classList.toggle('differ', !!C[i] && !(W[i] === L3[i] && W[i] === C[i])); });
      const ag = (x, y) => { const k = x.map((v, i) => v && y[i] ? i : -1).filter(i => i >= 0); return [k.filter(i => x[i] === y[i]).length, k.length]; }, line = (t, [n, m]) => make('p', t + (m ? n + ' of ' + m : 'not yet') + '.'), me = Notes.alone() ? 'I' : 'we'; const three = P.map((_, i) => i).filter(i => W[i] && C[i] && W[i] === C[i] && W[i] === L3[i]);
      $('agree').replaceChildren(line('The word list and ' + me + ': ', ag(L3, W)), line('The chatbot and ' + me + ': ', ag(C, W)), line('The word list and the chatbot: ', ag(L3, C)), ...(C.every(Boolean) ? [make('p', three.length ? 'All three agree on ' + (three.length === 1 ? 'passage ' : 'passages ') + list(three.map(i => String(i + 1))) + '.' : 'There is no passage on which all three agree.')] : []));
    };
    for (let i = 1; i <= N; i++) { $('w' + i).addEventListener('change', draw); $('b' + i).addEventListener('change', draw); } ['hopewords', 'fearwords'].forEach(i => $(i).addEventListener('input', draw)); document.addEventListener('mode', () => { if (open) draw(); });
    $('showlist').addEventListener('click', () => { open = true; draw(); changed(); }); $('ourbot').addEventListener('click', () => { P.forEach((p, i) => { $('b' + (i + 1)).value = p.bot; }); draw(); changed(); });
    $('firstlist').addEventListener('click', () => { ['hopewords', 'fearwords'].forEach(i => { $(i).value = $(i).defaultValue; }); draw(); changed(); });
    draw(); return { start: draw, part: { get: () => open ? [1] : [], set: d => { open = !!d.length; draw(); } } };
  };

  /* ---------- 7. Pictures ---------- */
  const pictures = () => {
    const P = data('pics'); let titles = false; const mine = {};   /* number of the picture: what the student saw */
    const KIND = ['', 'a large computer', 'a small machine or a part', 'a robot like a human', 'another robot', 'a vehicle', 'a screen or a picture of a machine', 'no machine'], HOW = ['', 'we see it', 'we guess it', 'we cannot know it'];
    const chosen = () => P.map((_, i) => i + 1).filter(n => mine[n]);
    const gallery = () => { $('gallery').replaceChildren(...P.map((p, i) => { const n = i + 1, f = make('figure'), a = make('a'), m = make('img'), c = make('figcaption'), row = make('div', '', 'row noprint'); a.href = m.src = 'img/ai-' + p.id + '.jpg'; a.target = '_blank'; a.rel = 'noopener'; a.setAttribute('aria-label', 'Picture ' + n + ' in full size. ' + p.alt); m.alt = p.alt; m.loading = 'lazy'; a.append(m);
        c.append(make('b', 'Picture ' + n)); if (titles) { const s = make('a', 'Source'); s.href = p.source; s.target = '_blank'; s.rel = 'noopener'; s.setAttribute('aria-label', 'Source of picture ' + n); const t = make('div'); t.append(make('b', p.title + ', ' + p.year + '. '), p.note + ' ', s); c.append(t); }
        const l = make('label', '', 'check'), x = make('input'), d = make('a', 'Save', 'small'); x.type = 'checkbox'; x.checked = !!mine[n]; x.setAttribute('aria-label', 'Describe picture ' + n); x.addEventListener('change', () => { if (x.checked) mine[n] = mine[n] || { kind: '', people: '', doing: '', how: '' }; else delete mine[n]; scheme(); changed(); }); l.append(x, 'Describe'); d.href = m.src; d.download = 'picture-' + String(n).padStart(2, '0') + '.jpg'; d.setAttribute('aria-label', 'Save picture ' + n); row.append(l, d); f.append(a, c, row); return f; })); $('titles').textContent = titles ? 'Hide the titles' : 'Show the titles'; $('titles').setAttribute('aria-pressed', titles); };
    const scheme = () => { const C = chosen(); $('chosen').textContent = C.length ? 'You have chosen ' + C.length + (C.length === 1 ? ' picture' : ' pictures') + '.' : 'Mark “Describe” below six pictures, and the scheme appears here.';
      $('schemes').replaceChildren(...C.map(n => { const o = mine[n], f = make('fieldset', '', 'scheme'), g = make('legend', 'Picture ' + n), m = make('img'); m.src = 'img/ai-' + P[n - 1].id + '.jpg'; m.alt = P[n - 1].alt; f.append(g, m); [['kind', 'What kind of machine is it?', KIND], ['people', 'How many people do we see?'], ['doing', 'What do the people do, or the machine?'], ['how', 'How do we know what they do?', HOW]].forEach(([k, q, opts]) => { const d = make('div'), l = make('label', q), e = make(opts ? 'select' : 'input'); if (opts) opts.forEach(v => e.append(option(v, v || 'not decided'))); else { e.type = k === 'people' ? 'number' : 'text'; if (k === 'people') { e.min = 0; e.max = 99; } e.autocomplete = 'off'; } e.value = o[k]; e.dataset.k = k; e.addEventListener('input', () => { o[k] = e.value; }); l.append(e); l.style.display = 'block'; d.append(l); f.append(d); }); return f; })); $('export').hidden = !C.length; prompt(); };
    /* At most four pictures in one message */
    const PROMPT = $('picprompt').textContent, prompt = () => { const C = chosen(), parts = []; for (let i = 0; i < C.length; i += 4) parts.push(C.slice(i, i + 4)); const s = $('part'), k = Math.min(Math.max(0, +s.value || 0), Math.max(0, parts.length - 1)); s.replaceChildren(...parts.map((p, i) => option(i, (p.length === 1 ? 'picture ' : 'pictures ') + list(p.map(String))))); s.value = k; $('partbox').hidden = parts.length < 2; $('picprompt').textContent = PROMPT.replace('[NUMBERS]', parts.length ? parts[k].join(', ') : 'write the numbers of your pictures here'); };
    $('part').addEventListener('change', () => prompt());
    /* The lines of the chatbot: number; kind; people; what they do; how it knows */
    const botLines = () => $('botlines').value.split('\n').map(l => { const sep = l.includes(';') ? ';' : '|', c = l.trim().replace(/^\|/, '').replace(/\|$/, '').split(sep).map(x => x.trim()), m = /^\D{0,12}(\d+)/.exec(c[0] || ''); return m && c.length >= 5 ? { n: +m[1], kind: c[1], people: c[2], doing: c[3], how: c[4] } : null; }).filter(Boolean);
    const compare = () => { const B = botLines(), t = $('compare'); $('comparesay').textContent = B.length ? '' : $('botlines').value.trim() ? 'The page cannot read these lines. It needs five parts in each line, with semicolons between them.' : ''; $('comparebox').hidden = !B.length; if (!B.length) return; const me = Notes.alone() ? 'I' : 'we', row = (n, who, o) => { const tr = make('tr'); [n, who, o.kind, o.people, o.doing, o.how].forEach(x => tr.append(make('td', String(x || '')))); return tr; }; t.tBodies[0].replaceChildren(...[...new Set([...chosen(), ...B.map(b => b.n)])].sort((a, b) => a - b).flatMap(n => [...(mine[n] ? [row(n, me, mine[n])] : []), ...B.filter(b => b.n === n).map(b => row(n, 'chatbot', b))])); };
    $('comparelines').addEventListener('click', () => { compare(); changed(); });
    $('titles').addEventListener('click', () => { titles = !titles; gallery(); $('titles').focus(); });
    $('export').addEventListener('click', () => { const C = chosen(); give('my-pictures.csv', csv([['picture', 'reader', 'kind', 'people', 'doing', 'how', ...(titles ? ['title', 'year'] : [])], ...C.map(n => [n, 'student', mine[n].kind, mine[n].people, mine[n].doing, mine[n].how, ...(titles ? [P[n - 1].title, P[n - 1].year] : [])]), ...botLines().map(b => [b.n, 'chatbot', b.kind, b.people, b.doing, b.how, ...(titles && P[b.n - 1] ? [P[b.n - 1].title, P[b.n - 1].year] : [])])])); });
    gallery(); scheme();
    return { start: () => { gallery(); scheme(); compare(); }, part: { at: $('schemes'), get: () => mine, set: d => { Object.keys(mine).forEach(k => delete mine[k]); Object.entries(d).forEach(([k, v]) => { if (P[k - 1] && v) mine[k] = { kind: '', people: '', doing: '', how: '', ...v }; }); }, lines: () => chosen().map(n => ['Picture ' + n, [mine[n].kind, mine[n].people !== '' ? mine[n].people + (String(mine[n].people) === '1' ? ' person' : ' people') : '', mine[n].doing, mine[n].how].filter(Boolean).join('; ') || 'not described yet']) } };
  };

  return { similar, study, mytable, collection, words, topics, people, networks, tone, pictures, copies, parse, csv, names, network, tokens, same };
})();
