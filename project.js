/* Bringing it all together: the same steps for our captions (project.html) and for own material (own.html).
   A prompt in versions, a count for each version, a check of a few other items, and one page at the end. */
window.Project = { start: ({ unit, title, item, items, total: fixed, question, material }) => {
  const $ = i => document.getElementById(i), val = i => $(i) ? $(i).value.trim() : '', HAND = 8, changed = () => document.dispatchEvent(new Event('change'));
  const make = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const many = k => k + ' ' + (k === 1 ? item : items);
  /* hand: our answers by number. test and check: what we think of the chatbot's answer. sample: to check now. old: checked before */
  const mine = { hand: {}, test: {}, check: {}, sample: [], old: [] }, versions = [];
  const total = () => { if (fixed) return fixed; const n = parseInt($('total').value, 10); return Math.min(60, Math.max(12, Number.isFinite(n) ? n : 20)); };
  const first = () => [...Array(HAND).keys()].map(i => i + 1);
  const count = (a, d) => ({ yes: a.filter(i => d[i] === 'accepted'), no: a.filter(i => d[i] === 'not accepted') });
  const answer = i => { const e = make('input'); e.type = 'text'; e.autocomplete = 'off'; e.value = mine.hand[i] || ''; e.setAttribute('aria-label', 'Your answer for ' + item + ' ' + i); e.addEventListener('input', () => { if (e.value.trim()) mine.hand[i] = e.value; else delete mine.hand[i]; if (i <= HAND) $('t' + i).textContent = e.value.trim() || '–'; }); return e; };
  const judge = (i, d) => { const e = make('select'); e.setAttribute('aria-label', 'The chatbot’s answer for ' + item + ' ' + i); ['', 'accepted', 'not accepted'].forEach(v => { const o = make('option', v || '–'); o.value = v; e.append(o); }); e.value = d[i] || ''; e.addEventListener('change', () => { if (e.value) d[i] = e.value; else delete d[i]; }); return e; };
  const row = (i, ...cells) => { const tr = make('tr'); tr.append(make('td', String(i)), ...cells.map(c => { const td = make('td'); td.append(c); return td; })); return tr; };
  const tables = () => {
    $('first').replaceChildren(...first().map(i => row(i, answer(i))));
    $('test').replaceChildren(...first().map(i => { const s = make('span', (mine.hand[i] || '').trim() || '–'); s.id = 't' + i; return row(i, s, judge(i, mine.test)); }));
    $('sample').replaceChildren(...mine.sample.map(i => row(i, answer(i), judge(i, mine.check))));
    $('checks').hidden = !mine.sample.length;
  };
  const score = v => v.n + ' of ' + v.of, not = v => v.no.length ? ', but not for ' + (v.no.length === 1 ? item : items) + ' ' + v.no.join(', ') : '', name = (v, i) => 'Version ' + (i + 1) + ', ' + (!i || !v.added ? 'the first prompt' : v.added.startsWith('nothing') ? 'the same prompt again' : v.added === 'something else' ? 'something else is new' : v.added === 'one thing is taken out' ? v.added : 'new: ' + v.added);
  /* The versions next to each other */
  const compare = () => {
    const box = $('best'), c = versions.map((v, i) => [v, i]).filter(([v]) => v.of); box.replaceChildren();
    if (!c.length) { box.textContent = 'Here you can see how many answers you accepted for each version.'; return; }
    c.forEach(([v, i]) => { const d = make('div', '', 'score'), bar = make('i'), b = make('b'); b.style.width = (v.n / v.of * 100) + '%'; bar.append(b); d.append(make('span', name(v, i)), bar, make('span', score(v))); box.append(d); });
    if (c.length < 2) return;
    const top = Math.max(...c.map(([v]) => v.n / v.of)), best = c.filter(([v]) => v.n / v.of === top).map(([, i]) => i + 1);
    box.append(make('p', (best.length === c.length ? 'All versions are equally good so far.' : best.length > 1 ? 'The best versions so far are ' + best.slice(0, -1).join(', ') + ' and ' + best[best.length - 1] + '.' : 'The best version so far is ' + best[0] + '.') + ' With only eight ' + items + ', a difference of one answer can be chance.'));
  };
  const fill = () => {
    /* What a check says, and what it does not say */
    const n = mine.sample.length, c = count(mine.sample, mine.check), done = c.yes.length + c.no.length, rest = total() - HAND - mine.old.length - n, w = c.no.length;
    $('says').textContent = !n ? 'Choose the ' + items + ' first. When you have compared them, you can see here what your check says about the others.'
      : done < n ? 'You have compared ' + done + ' of ' + many(n) + '.'
      : rest < 1 ? 'You have now answered all ' + items + ' by hand.'
      : rest < 3 ? 'Only ' + many(rest) + (rest === 1 ? ' is' : ' are') + ' left, so you can check ' + (rest === 1 ? 'it' : 'them') + ' too.'
      : w ? 'You do not accept ' + w + ' of ' + n + ' answers. If the other ' + rest + ' are similar, about ' + Math.max(1, Math.round(w / n * rest)) + ' of them are not good enough either. With so few ' + items + ' this is only a rough guess.'
      : 'You accept all ' + n + ' answers. However, this does not show that the other ' + rest + ' are right, because a small check can easily miss mistakes.';
    $('newthing').hidden = !versions.length;
    const me = Notes.alone(), I = me ? 'I' : 'We', part = (h, x) => x ? h + '\n' + x : Notes.doc() ? '' : h + '\nnot filled in yet', lines = a => a.filter(Boolean).join('\n');
    $('page').textContent = [
      part('Question', question || val('question')),
      part('Material', material || lines([val('items'), many(total()) + '.', val('dec') && 'Decision: ' + val('dec') + '.'])),
      part(I + ' found', val('found')),
      part('How ' + (me ? 'I' : 'we') + ' worked with the chatbot', lines([[I + ' asked', 'l1'], ['It decided', 'l2'], [I + ' checked', 'l3']].filter(([, i]) => val(i)).map(([h, i]) => h + ': ' + val(i)))),
      part(I + ' cannot say', val('cannot')),
      part('The prompt', val('prompt')),
      part('The versions, and how many answers ' + (me ? 'I' : 'we') + ' accepted', versions.map((v, i) => name(v, i) + ': ' + (v.of ? score(v) + not(v) : 'not counted')).join('\n')),
      part('The answers, and what each of them means', val('myrules')),
      part('Answers by hand', own(first())),
      part(items[0].toUpperCase() + items.slice(1) + ' checked by hand', lines([mine.old.length && own(mine.old) + '\nAfter a change of the prompt:', own(mine.sample)])),
      part('Answers of the chatbot', lines([val('then') && 'Decision: ' + val('then') + '.', val('rest')]))
    ].filter(Boolean).join('\n\n');
  };
  const list = () => {
    $('versions').replaceChildren(...versions.map((v, i) => {
      const li = make('li'), d = make('div', name(v, i) + '\n' + v.prompt + '\n' + (v.of ? score(v) + ' answers accepted' + not(v) : 'not counted') + '.'), use = make('button', 'Use again', 'ghost'), b = make('button', '×', 'x');
      use.type = b.type = 'button'; use.setAttribute('aria-label', 'Use version ' + (i + 1) + ' again'); b.setAttribute('aria-label', 'Remove version ' + (i + 1));
      use.addEventListener('click', () => { $('prompt').value = v.prompt; $('keptsay').textContent = 'Version ' + (i + 1) + ' is in the box again.'; changed(); $('bench').scrollIntoView(); });
      b.addEventListener('click', () => { versions.splice(i, 1); list(); changed(); }); li.append(d, use, b); return li;
    }));
    compare();
  };
  $('keep').addEventListener('click', () => {
    const say = t => { $('keptsay').textContent = t; }, c = count(first(), mine.test), of = c.yes.length + c.no.length;
    if (!val('prompt')) return say('Write your prompt first.');
    if (of < HAND) return say('Mark the chatbot’s answers in the table first. ' + (HAND - of) + (of === HAND - 1 ? ' is' : ' are') + ' missing.');
    if (versions.length && !val('added')) return say('Say what is new in this version.');
    versions.push({ prompt: val('prompt'), added: versions.length ? val('added') : 'the first prompt', n: c.yes.length, of, no: c.no });
    mine.test = {}; $('added').value = ''; say('Version ' + versions.length + ' is kept, with ' + c.yes.length + ' of ' + of + ' answers accepted.'); tables(); list(); changed();
  });
  $('choose').addEventListener('click', () => {
    const before = mine.sample.filter(i => mine.hand[i] || mine.check[i]), old = [...mine.old, ...before], all = [];
    for (let i = HAND + 1; i <= total(); i++) if (!old.includes(i)) all.push(i);
    if (!all.length) { $('chosay').textContent = 'You have already checked all ' + items + '.'; return; }
    const some = []; let n = Math.min(all.length, Math.max(1, parseInt($('some').value, 10) || 5));
    while (n--) some.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
    mine.old = old; mine.sample = some.sort((a, b) => a - b); $('chosay').textContent = before.length ? 'These are new ' + items + '.' : ''; tables(); changed();
  });
  if ($('total')) $('total').addEventListener('change', () => { $('total').value = total(); mine.sample = mine.sample.filter(i => i <= total()); mine.old = mine.old.filter(i => i <= total()); tables(); });
  /* The prompt is copied together with the captions, if the page has them */
  const text = k => k === 'page' ? $('page').textContent : [val('prompt'), $(k === 'a' ? 'cap1' : 'cap2') ? $(k === 'a' ? 'cap1' : 'cap2').textContent : ''].filter(Boolean).join('\n\n');
  document.querySelectorAll('button[data-copy]').forEach(b => b.addEventListener('click', () => {
    const s = b.nextElementSibling, no = () => { s.textContent = 'Select the text and copy it by hand.'; };
    if (b.dataset.copy !== 'page' && !val('prompt')) { s.textContent = 'Write your prompt first.'; return; }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text(b.dataset.copy)).then(() => { s.textContent = 'Copied.'; setTimeout(() => { s.textContent = ''; }, 2500); }, no);
    else no();
  }));
  const own = a => a.filter(i => mine.hand[i]).map(i => i + '. ' + mine.hand[i].trim() + (i > HAND && mine.check[i] ? ' (the chatbot’s answer is ' + mine.check[i] + ')' : '')).join('\n');
  const nums = a => Array.isArray(a) ? a.filter(i => Number.isInteger(i) && i > HAND && i <= 60) : [], words = d => Object.fromEntries(Object.entries(d || {}).filter(([, v]) => typeof v === 'string'));
  const good = v => v && typeof v.prompt === 'string' && Number.isInteger(v.n) && Number.isInteger(v.of) && Array.isArray(v.no);
  tables(); list();
  Notes.start({ unit, title, parts: {
    mine: { at: $('first'), get: () => Object.keys(mine.hand).length || Object.keys(mine.test).length || mine.sample.length ? mine : [], set: d => { Object.assign(mine, { hand: words(d.hand), test: words(d.test), check: words(d.check), sample: nums(d.sample), old: nums(d.old) }); tables(); }, lines: () => own(first()) ? [['Answers by hand for ' + items + ' 1 to 8', own(first())]] : [] },
    versions: { at: $('versions'), get: () => versions, set: d => { versions.splice(0, versions.length, ...d.filter(good)); list(); }, lines: () => versions.map((v, i) => [name(v, i), v.prompt + '\n' + score(v) + ' answers accepted' + not(v) + '.']) },
    check: { at: $('checks'), get: () => [], set: () => {}, lines: () => { const t = own([...mine.old, ...mine.sample]); return t ? [[items[0].toUpperCase() + items.slice(1) + ' checked by hand', t]] : []; } }
  } });
  ['input', 'change', 'mode'].forEach(e => document.addEventListener(e, fill)); fill();
} };
