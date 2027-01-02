/* Together or alone, on the page or in a document, and notes that stay in this browser. No account and no server.
   Classes: g together, s alone, t only text (hidden for those who write in a document), d only with a document, h only without.
   A page calls Notes.start({ unit, title, parts }) at the end.
   Fields with an id are saved, except those with data-nosave. */
window.Notes = (() => {
  const P = 'ai-skills-ssh:', UNITS = ['find', 'read', 'look', 'analyse', 'interpret', 'ask', 'code', 'answer', 'project', 'own', 'course-collection', 'course-words', 'course-topics', 'course-names', 'course-networks', 'course-tone', 'course-pictures', 'course-similar', 'course-project'];
  const NAMES = { find: 'Find and collect', read: 'Read', look: 'Look', analyse: 'Analyse', interpret: 'Interpret', ask: 'Ask', code: 'Code', answer: 'Answer for it', project: 'Bringing it all together', own: 'Bringing it all together: your own question', 'course-collection': 'Digital research 1, The collection', 'course-words': 'Digital research 2, Words over time', 'course-topics': 'Digital research 3, Topics', 'course-names': 'Digital research 4, People and places', 'course-networks': 'Digital research 5, Networks', 'course-tone': 'Digital research 6, Tone', 'course-pictures': 'Digital research 7, Pictures', 'course-similar': 'Digital research 8, Similar texts', 'course-project': 'Digital research, your own study' };
  const root = document.documentElement, make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  let works = true, mode = 'together', write = 'page';
  const get = k => { try { return localStorage.getItem(P + k); } catch (e) { works = false; return null; } };
  const put = (k, v) => { try { localStorage.setItem(P + k, v); return true; } catch (e) { works = false; return false; } };
  const drop = k => { try { localStorage.removeItem(P + k); } catch (e) { works = false; } };
  const read = u => { try { const d = JSON.parse(get(u) || 'null'); return d && typeof d === 'object' && !Array.isArray(d) ? d : null; } catch (e) { return null; } };
  const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const wanted = /[?&](alone|together)\b/.exec(location.search);
  /* The course is for independent work, so it begins with "alone" */
  const usual = /\/course\//.test(location.pathname) ? 'alone' : 'together', chosen = get('mode');
  mode = wanted ? wanted[1] : chosen === 'alone' || chosen === 'together' ? chosen : usual;
  root.classList.toggle('alone', mode === 'alone');
  const where = /[?&](document|page)\b/.exec(location.search);
  write = where ? where[1] : get('write') === 'document' ? 'document' : 'page';
  root.classList.toggle('doc', write === 'document');

  /* One file for reading and for moving: a page with the notes, and the same notes as data at the end */
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const all = () => UNITS.map(u => [u, read(u)]).filter(([, d]) => d && Array.isArray(d.lines) && d.lines.length);
  const file = () => {
    const body = all().map(([u, d]) => '<h2>' + NAMES[u] + '</h2>\n<p class="d">Last change: ' + esc(day(d.at)) + '</p>\n' + d.lines.map(([l, v]) => '<h3>' + esc(l) + '</h3>\n<p>' + esc(v) + '</p>').join('\n')).join('\n');
    const data = {}; all().forEach(([u, d]) => { data[u] = d; });
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>My notes</title><style>body{font:17px/1.5 Arial,sans-serif;max-width:760px;margin:0 auto;padding:24px 16px}h2{border-bottom:1px solid #BEC6D1;margin-top:36px}h3{font-size:16px;margin:16px 0 2px}p{margin:0 0 8px;white-space:pre-wrap;overflow-wrap:anywhere}.d{color:#555}</style></head><body>\n<h1>My notes</h1>\n<p class="d">AI skills for the humanities and social sciences, ' + esc(day(Date.now())) + '</p>\n' + body + '\n<script type="application/json" id="ai-skills-notes">' + JSON.stringify(data).replace(/</g, '\\u003c') + '<\/script>\n</body></html>\n';
  };
  const download = say => {
    if (!all().length) { say('There is nothing to download yet.'); return; }
    const a = make('a'); a.href = URL.createObjectURL(new Blob([file()], { type: 'text/html' })); a.download = 'my-ai-skills-notes.html';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('Your notes are in your downloads, as my-ai-skills-notes.html.');
  };
  const load = text => {
    const s = new DOMParser().parseFromString(text, 'text/html').getElementById('ai-skills-notes');
    if (!s) return 0;
    let d; try { d = JSON.parse(s.textContent); } catch (e) { return 0; }
    const ok = x => x && typeof x === 'object' && x.fields && typeof x.fields === 'object' && Array.isArray(x.lines) && x.lines.every(l => Array.isArray(l) && l.length === 2 && l.every(t => typeof t === 'string'));
    return UNITS.filter(u => d && ok(d[u]) && put(u, JSON.stringify(d[u]))).length;
  };
  /* Ask again inside the page before anything is deleted */
  const sure = (button, question, yes) => button.addEventListener('click', () => {
    if (button.nextElementSibling && button.nextElementSibling.classList.contains('sure')) return;
    const box = make('span', question + ' ', 'sure'), y = make('button', 'Yes, delete', 'ghost'), n = make('button', 'No', 'ghost');
    y.type = n.type = 'button'; box.append(y, ' ', n); button.after(box); y.focus();
    y.addEventListener('click', () => { box.remove(); yes(); }); n.addEventListener('click', () => { box.remove(); button.focus(); });
  });

  const start = ({ unit, title, parts = {} }) => {
    /* The lists with yes, only with care or no */
    document.querySelectorAll('ul.judge').forEach((ul, k) => [...ul.children].forEach((li, i) => {
      const text = li.textContent.trim(), s = make('select'), span = make('span', text);
      ['', 'yes', 'only with care', 'no'].forEach(v => { const o = make('option', v || 'not decided'); o.value = v; s.append(o); });
      s.id = 'j' + (k + 1) + '_' + (i + 1); s.setAttribute('aria-label', text); s.dataset.label = text; li.textContent = ''; li.append(span, s);
    }));
    const fields = [...document.querySelectorAll('input[id], textarea[id], select[id]')].filter(e => !('nosave' in e.dataset) && !e.closest('form'));
    const first = {}; fields.forEach(e => { first[e.id] = e.value; });
    /* The words of a label that fit the mode, without the small remark after them */
    const said = l => { const c = l.cloneNode(true); c.querySelectorAll((mode === 'alone' ? '.g' : '.s') + ', .time').forEach(x => x.remove()); return c.textContent.trim(); };
    const label = e => e.dataset.label || e.getAttribute('aria-label') || (e.labels && e.labels[0] ? said(e.labels[0]) : e.id);
    const seen = e => !(mode === 'alone' ? e.closest('.g') : e.closest('.s'));
    const status = make('span'); status.setAttribute('role', 'status');
    let ready = false, timer, gone = false;
    const save = () => {
      if (!ready || gone) return;
      const f = {}, lines = [];
      fields.forEach(e => { if (e.value !== first[e.id]) f[e.id] = e.value; });
      const order = [...fields.map(e => [e, () => { const v = e.value.trim(); if (v && e.value !== first[e.id] && !('quiet' in e.dataset) && seen(e)) lines.push([label(e), v]); }]), ...Object.values(parts).filter(p => p.at).map(p => [p.at, () => lines.push(...p.lines())])];
      order.sort(([a], [b]) => a.compareDocumentPosition(b) & 4 ? -1 : 1).forEach(([, go]) => go());
      const extra = {}; Object.entries(parts).forEach(([k, p]) => { extra[k] = p.get(); });
      const something = lines.length || Object.keys(f).length || Object.values(extra).some(x => Array.isArray(x) ? x.length : x && Object.keys(x).length);
      if (!something) { if (get(unit)) drop(unit); status.textContent = ''; return; }
      status.textContent = put(unit, JSON.stringify({ at: Date.now(), fields: f, parts: extra, lines })) ? 'Saved in this browser.' : 'This browser does not save your notes. Copy them before you close the page.';
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(save, 300); };
    const old = read(unit);
    if (old) {
      const f = old.fields || {};
      fields.forEach(e => { if (typeof f[e.id] === 'string') e.value = f[e.id]; });
      Object.entries(parts).forEach(([k, p]) => { if (old.parts && old.parts[k]) try { p.set(old.parts[k]); } catch (e) { /* an older form of the notes */ } });
      fields.forEach(e => e.dispatchEvent(new Event('input', { bubbles: true })));
    }
    /* What we found: opens after you have written something yourself */
    document.querySelectorAll('.ours').forEach(box => {
      const own = document.getElementById(box.dataset.after), d = box.querySelector('details'), hint = make('p', '', 'muted'), here = box.dataset.hint || 'Write your own answer first. Then you can open what we found.';
      box.prepend(hint);
      /* The box is hidden for a group and in a document, so the page cannot know whether there is an answer */
      const check = () => { const doc = write === 'document', free = doc || !seen(own), ok = free || own.value.trim().length > 14; hint.textContent = doc ? 'Write your own answer into your document first.' : here; hint.hidden = doc ? !seen(own) : ok; d.hidden = !ok; if (!ok) d.open = false; };
      own.addEventListener('input', check); document.addEventListener('mode', check); check();
    });
    /* The switch */
    const bar = make('div', '', 'mode noprint'), pair = (q, label, ...xs) => { const e = make('div', '', 'pair'); e.setAttribute('role', 'group'); e.setAttribute('aria-label', q); xs.forEach(x => { x.type = 'button'; }); e.append(make('b', label), ...xs); return e; };
    const a = make('button', 'Together'), b = make('button', 'Alone'), c = make('button', 'On this page'), e = make('button', 'In a document'), note = make('p'), sheet = make('a', 'Download the worksheet', 'try'), last = make('p'); last.append(sheet);
    bar.append(pair('How do you work?', 'I work', a, b), pair('Where do you write?', 'I write', c, e), note, last);
    const show = () => {
      root.classList.toggle('alone', mode === 'alone'); a.setAttribute('aria-pressed', mode === 'together'); b.setAttribute('aria-pressed', mode === 'alone');
      root.classList.toggle('doc', write === 'document'); c.setAttribute('aria-pressed', write === 'page'); e.setAttribute('aria-pressed', write === 'document');
      const doc = write === 'document', wrote = fields.some(x => x.closest('.t, .lines') && x.value !== first[x.id]);
      note.replaceChildren((mode === 'alone' ? 'The steps are now for one person. ' : '') + (doc
        ? 'Write into the worksheet, which opens in Word and in Google Docs. ' + (fields.some(x => !x.closest('.t, .lines, .judge')) || document.querySelector('form') ? 'A few boxes stay here, because the page needs them for a prompt or to count. ' : '') + (mode === 'alone' ? '' : 'If you share the document, all of you can write in it. ')
        : works ? 'The page saves what you write, but only in this browser. ' : 'This browser does not save what you write. '),
        make('b', 'Choose page or document before you start, because they do not share your text.'), doc && wrote ? ' What you have already written here stays on this page.' : '');
      last.hidden = !doc; sheet.href = 'worksheets/' + unit + (mode === 'alone' ? '-alone' : '') + '.docx'; sheet.setAttribute('download', '');
      document.dispatchEvent(new CustomEvent('mode', { detail: mode }));
    };
    const turn = m => { mode = m; put('mode', m); show(); later(); };
    const put2 = w => { write = w; put('write', w); show(); }; c.addEventListener('click', () => put2('page')); e.addEventListener('click', () => put2('document'));
    a.addEventListener('click', () => turn('together')); b.addEventListener('click', () => turn('alone'));
    document.querySelector('[data-mode]').replaceWith(bar);
    /* The box at the end */
    const keep = make('div', '', 'keep noprint'), row = make('div', '', 'row'), dl = make('button', 'Download my notes', 'plain'), link = make('a', 'See all my notes', 'try'), del = make('button', 'Delete the notes of this unit', 'ghost');
    dl.type = del.type = 'button'; link.href = (unit.startsWith('course-') ? '../' : '') + 'notes.html';
    const p = make('p'); p.append(make('b', 'Your notes. '), 'They stay in this browser on this computer and are not sent to us. If other people use the computer too, download your notes and then delete them here.');
    row.append(dl, link, del, status); keep.append(p, row); document.querySelector('[data-keep]').replaceWith(keep);
    dl.addEventListener('click', () => { save(); download(t => { status.textContent = t; }); });
    sure(del, 'Delete all notes of this unit?', () => { gone = true; clearTimeout(timer); drop(unit); location.reload(); });
    document.addEventListener('input', later); document.addEventListener('change', later);
    window.addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    show(); ready = true; if (old) status.textContent = 'Your notes from ' + day(old.at) + ' are back.';
    return { save: later };
  };
  const clear = () => [...UNITS, 'mode', 'write'].forEach(drop);
  return { start, all, day, download, load, sure, clear, make, names: NAMES, alone: () => mode === 'alone', doc: () => write === 'document', works: () => { get('mode'); return works; } };
})();
