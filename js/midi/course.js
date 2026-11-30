/* Обучалка «Ноты, аккорды, тональности — с нуля»: главы и уроки (тексты — data/course.js).
   Урок: пример уже на сетке (сначала слушаешь) → 2 фразы → «Попробуй» с проверкой → «В Live» → Дальше.
   Сетка как в пиано-ролле Live (js/midi/grid.js), проверка аккордов — KeyCore.checkChord. */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore, G = window.ScaleGrid;
const STORE = 'abl-course', BPM = 100, C_MAJOR = { root: 0, scale: 'major' };
let el = null, unsub = null;
const B = () => MP.keybar;

function load() {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (v && Number.isInteger(v.i) && Array.isArray(v.done)) return { i: Math.max(0, Math.min(v.i, COURSE.length - 1)), done: v.done };
  } catch (_) { /* без памяти */ }
  return { i: 0, done: [] };
}
const st = { ...load(), notes: null, preview: null, other: null, prog: null };
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify({ i: st.i, done: st.done })); } catch (_) { /* без памяти */ } };

/* ---------- помощники ---------- */
const at = (ms, len, step = len) => ms.map((m, i) => [m, i * step, len, '']);
const col = (ms, start, len) => ms.map(m => [m, start, len, '']);
const has = (notes, m) => notes.some(n => n[0] === m);
const added = (notes, demo) => notes.filter(n => !demo.some(d => d[0] === n[0] && d[1] === n[1])).length;
function nm(pc) {
  const key = U.state.key, sp = M.spellScale(key.root, key.scale), i = sp.pcs.indexOf(M.mod12(pc));
  return M.pretty(i >= 0 ? sp.notes[i] : M.noteName(pc));
}
const degMidi = (key, base, d) => { const sc = M.scalePcs(key.root, key.scale); return base + M.mod12(sc[((d % 7) + 7) % 7] - key.root) + 12 * Math.floor(d / 7); };
const chordAt = (key, d, size, base) => K.voiceUp(K.degreeChord(key, d, size).pcs, base + M.mod12(M.scalePcs(key.root, key.scale)[d] - key.root));
const chordCheck = (pcs, notes) => K.checkChord(notes.map(n => n[0]), pcs);
const progDegrees = key => (K.family(key.scale) === 'minor' ? [0, 5, 2, 6] : [0, 4, 5, 3]);

/* ---------- уроки: пример, проверка, ответ ---------- */
function spec(id, key) {
  const base = K.chordBase(key), tri = K.degreeChord(key, 0), sev = K.degreeChord(key, 0, 4), iv = K.degreeChord(key, 3);
  const triNotes = chordAt(key, 0, 3, base), sc = M.scalePcs(key.root, key.scale);
  const outPc = [1, -1, 2].map(d => M.mod12(sc[3] + d)).find(pc => !sc.includes(pc));
  const S = {
    'note-row': { grid: 'plain', range: [57, 74], len: 2, demo: () => at([60, 62, 64, 65, 67, 69, 71, 72], 2),
      check: n => ({ ok: added(n, S['note-row'].demo()) >= 2, need: 'поставь ещё ноты — кликни по клеткам' }),
      answer: () => [...S['note-row'].demo(), [74, 0, 2, ''], [57, 8, 2, '']] },
    octave: { grid: 'plain', range: [55, 72], len: 8, demo: () => [...col([60, 72], 0, 8)],
      check: n => ({ ok: n.some(a => a[0] === 57 && n.some(b => b[0] === 69 && b[1] === a[1])), need: 'нужны A2 и A3 в одной колонке' }),
      answer: () => [...col([60, 72], 0, 8), ...col([57, 69], 8, 8)] },
    semitone: { grid: 'plain', range: [57, 72], len: 8, demo: () => [...col([60, 61], 0, 8), ...col([60, 64], 8, 8)],
      check: n => ({ ok: has(n, 66) && !has(n, 64), need: has(n, 64) ? 'сначала убери E3 (клик по ней)' : 'теперь поставь ноту в строку F♯3' }),
      answer: () => [...col([60, 61], 0, 8), ...col([60, 66], 8, 8)] },
    palette: { grid: 'all', range: [base - 2, base + 14], len: 2,
      demo: () => at([0, 2, 4, 'x', 4, 2, 1, 0].map(d => (d === 'x' ? base + M.mod12(outPc - key.root) : degMidi(key, base, d))), 2),
      check: n => ({ ok: n.length >= 7 && n.every(a => sc.includes(M.mod12(a[0]))), need: 'красная нота всё ещё на тёмной строке' }),
      answer: () => at([0, 2, 4, 3, 4, 2, 1, 0].map(d => degMidi(key, base, d)), 2) },
    home: { grid: 'fold', range: [base - 2, base + 14], len: 2, demo: () => at([0, 2, 4, 2, 3, 1, 2, 1].map(d => degMidi(key, base, d)), 2),
      check: n => { const last = [...n].sort((a, b) => b[1] - a[1])[0]; return { ok: !!last && M.mod12(last[0]) === M.mod12(key.root), need: 'последняя нота пока не на ★' }; },
      answer: () => at([0, 2, 4, 2, 3, 1, 2, 0].map(d => degMidi(key, base, d)), 2) },
    fold: { grid: 'fold', range: [base - 2, base + 14], len: 2, demo: () => at([4, 2, 0, 1], 2).map((n, i) => [degMidi(key, base, [4, 2, 0, 1][i]), n[1], 2, '']),
      check: n => ({ ok: added(n, S.fold.demo()) >= 3, need: `поставь ещё ${Math.max(0, 3 - added(n, S.fold.demo()))}` }),
      answer: () => [...S.fold.demo(), ...at([2, 4, 7].map(d => degMidi(key, base, d)), 2).map(n => [n[0], 8 + n[1], 2, ''])] },
    triad: { grid: 'fold', degrees: true, range: [base - 2, base + 16], len: 8, hint: true, demo: () => col(chordAt(key, 4, 3, base), 8, 8),
      check: n => chordCheck(tri.pcs, n.filter(a => a[1] < 8)), answer: () => [...S.triad.demo(), ...col(triNotes, 0, 8)], target: () => triNotes },
    names: { grid: 'fold', degrees: true, range: [base - 2, base + 17], len: 16, hint: true, chips: true, demo: () => [],
      check: n => chordCheck(iv.pcs, n), answer: () => col(chordAt(key, 3, 3, base), 0, 16), target: () => chordAt(key, 3, 3, base) },
    voicing: { grid: 'fold', degrees: true, range: [base - 2, base + 17], len: 16, demo: () => col(triNotes, 0, 16),
      check: n => { const r = chordCheck(tri.pcs, n), low = Math.min(...n.map(a => a[0]));
        return r.ok && M.mod12(low) === tri.rootPc ? { ok: false, need: 'это исходный вид: перенеси нижнюю ноту на октаву выше' } : r; },
      answer: () => col([triNotes[1], triNotes[2], triNotes[0] + 12], 0, 16) },
    add: { grid: 'fold', degrees: true, range: [base - 2, base + 17], len: 16, demo: () => col(triNotes, 0, 16),
      check: n => chordCheck(sev.pcs, n), answer: () => col(chordAt(key, 0, 4, base), 0, 16) },
    bass: { grid: 'fold', degrees: true, range: [base - 14, base + 12], len: 16, demo: () => col(triNotes, 0, 16),
      check: n => { const r = chordCheck(tri.pcs, n), ok = n.some(a => M.mod12(a[0]) === tri.rootPc && a[0] <= base - 12);
        return r.ok && ok ? r : { ok: false, need: ok ? 'не трогай ноты аккорда' : `поставь ${nm(tri.rootPc)} ниже — в нижней октаве` }; },
      answer: () => col([base - 12, ...triNotes], 0, 16) },
    prog: { grid: 'fold', range: [base - 14, base + 20], len: 16, steps: 64, cellW: 14, rowH: 18, chips: true, demo: () => progNotes(key),
      check: () => ({ ok: !!st.prog && st.prog[2] !== progDegrees(key)[2], need: 'нажми аккорд внизу — он встанет в 3-й такт' }), answer: () => progNotes(key) },
    keys: { grid: 'all', range: [base - 1, base + 23], rowH: 18, len: 2, demo: () => (st.other ? runOf(key, st.other) : []),
      check: () => ({ ok: !!st.other }), answer: () => [] },
  };
  return S[id];
}
function progNotes(key) {
  const degs = st.prog || progDegrees(key), base = K.chordBase(key);
  return degs.flatMap((d, bar) => [...col(chordAt(key, d, 3, base), bar * 16, 16), [degMidi(key, base - 12, d), bar * 16, 16, '']]);
}
function runOf(key, other) {
  const start = K.chordBase(key) + M.mod12(other.root - key.root);
  return M.SCALES[other.scale].iv.map((iv, i) => [start + iv, i * 2, 2, '']);
}
function otherKeys(key) {
  const fam = K.family(key.scale), list = [];
  const rel = K.keyChangeTargets(key).find(t => t.id === 'relative');
  if (rel) list.push({ root: rel.root, scale: rel.scale });
  for (const d of [7, 5, 2, 1]) list.push({ root: M.mod12(key.root + d), scale: fam });
  return list;
}
function keysVerdict(key, other) {
  const fit = K.mixFit(key, other), shared = K.foreignNotes(key, other).shared.length;
  const tail = shared === 7 ? 'те же строки — сочетаются полностью.' : shared === 6 ? 'одна нота чужая — сочетаются (соседние тональности).'
    : `чужих нот ${7 - shared} — не сочетаются, сдвигай на ${B().shiftText(fit.shift)}.`;
  return `${B().keyLong(other)}: на твоих строках ${shared} из 7 — ${tail}`;
}
function ctxFor(L, key) {
  const tri = K.degreeChord(key, 0), sev = K.degreeChord(key, 0, 4), iv = K.degreeChord(key, 3), n = B().names(key);
  const rel = K.keyChangeTargets(key).find(t => t.id === 'relative');
  const c = L.id === 'names' ? iv : tri;
  return { key: B().keyLong(key), root: n.root, scale: n.scale, rel: rel ? B().keyLong(rel) : '', chord: c.name, notes: c.notes.map(M.pretty).join(', '),
    chord7: sev.name, notes7: sev.notes.map(M.pretty).join(', '), deg4: nm(M.scalePcs(key.root, key.scale)[3]), bass: nm(tri.rootPc) };
}

/* ---------- вывод ---------- */
function feedback(res) {
  if (res.ok) return '';
  if (res.need) return res.need;
  if (res.extra && res.extra.length) return `${res.extra.map(nm).join(', ')} — не из этого аккорда. Бери строки через одну.`;
  if (res.missing && res.missing.length) return `Ещё ${res.missing.length === 1 ? 'одна нота' : `${res.missing.length} ноты`}: следующая строка через одну.`;
  return 'Поставь ноты в сетку.';
}
function navBlock() {
  const L = COURSE[st.i];
  const chs = COURSE_CHAPTERS.map(c => `<button class="cs-ch ${c.id === L.ch ? 'on' : ''}" data-chap="${c.id}">${c.id}. ${U.esc(c.title)}</button>`).join('');
  const inCh = COURSE.map((l, i) => ({ l, i })).filter(x => x.l.ch === L.ch);
  const ls = inCh.map(({ l, i }, k) => `<button class="ln-tab ${i === st.i ? 'on' : ''} ${st.done.includes(l.id) ? 'ok' : ''}" data-lesson="${i}">${st.done.includes(l.id) ? '✓' : `${L.ch}.${k + 1}`} ${U.esc(l.title)}</button>`).join('');
  return `<div class="cs-chs">${chs}</div><div class="ln-nav">${ls}</div>`;
}
function keyLine(L, key) {
  if (L.ch < 2) return '';
  const picker = U.keyPicker({ root: key.root, scale: key.scale, scales: ['minor', 'major'] });
  return `<details class="cs-key"><summary>Тональность урока: <b>${U.esc(B().keyLong(key))}</b> · изменить</summary>${picker}</details>`;
}
function chipsBlock(L, key) {
  if (L.id === 'keys') return `<div class="ln-all">${otherKeys(key).map((o, i) => `<button class="chip sm ${st.other && st.other.root === o.root && st.other.scale === o.scale ? 'on' : ''}" data-other="${i}">${U.esc(B().keyLong(o))}</button>`).join('')}</div>`;
  if (!spec(L.id, key).chips) return '';
  const sel = L.id === 'prog' ? (st.prog || progDegrees(key))[2] : st.preview ? st.preview.d : -1;
  const chips = Array.from({ length: 7 }, (_, d) => `<button class="chip sm ${d === sel ? 'on' : ''}" data-chord="${d}"><b>${d + 1}</b> ${U.esc(M.pretty(K.degreeChord(key, d).name))}</button>`).join('');
  const c = L.id === 'names' && st.preview ? K.degreeChord(key, st.preview.d) : null;
  const line = c ? `<b>${U.esc(M.pretty(c.name))}</b> = ${U.esc(c.notes.map(M.pretty).join(', '))} — фигура «через одну» от строки ${st.preview.d + 1}.`
    : L.id === 'prog' ? `Сейчас: ${(st.prog || progDegrees(key)).map(d => M.pretty(K.degreeChord(key, d).name)).join(' → ')}` : 'Нажми аккорд — он встанет на сетку и прозвучит.';
  return `<h4 class="ln-h">${L.id === 'prog' ? 'Аккорд для 3-го такта' : 'Все 7 аккордов тональности'}</h4><div class="ln-all">${chips}</div><p class="ln-text">${line}</p>`;
}
function render() {
  if (!el) return;
  const key = U.state.key, L = COURSE[st.i], S = spec(L.id, key), ctx = ctxFor(L, key), fill = t => B().fill(t, ctx);
  if (!st.notes) st.notes = S.demo();
  if (L.id === 'prog' || L.id === 'keys') st.notes = S.demo();
  const res = S.check(st.notes);
  if (res.ok && !st.done.includes(L.id)) { st.done = [...st.done, L.id]; save(); }
  const shown = st.preview ? st.preview.notes : st.notes;
  const hint = res.ok || !S.hint || st.preview ? [] : S.target().filter(m => !st.notes.some(n => n[0] === m && n[1] < 8));
  const gridKey = S.grid === 'plain' ? C_MAJOR : key, steps = S.steps || 16;
  const say = L.id === 'keys' && st.other ? keysVerdict(key, st.other) : res.ok ? fill(L.done) : fill(L.try);
  const sideNote = L.id === 'triad' ? '<p class="muted small">Справа — пример аккорда от другой строки. Свой строй слева.</p>' : '';
  el.innerHTML = `<section class="step cs">
    ${navBlock()}
    <h2 class="cs-title">${L.ch}.${COURSE.filter(l => l.ch === L.ch).indexOf(L) + 1} ${U.esc(L.title)}</h2>
    ${keyLine(L, key)}
    ${L.text.map(t => `<p class="ln-text">${U.esc(fill(t))}</p>`).join('')}
    ${G.grid({ key: gridKey, notes: shown, steps, lo: S.range[0], hi: S.range[1], cellW: S.cellW || 28, rowH: S.rowH || 22,
      degrees: !!S.degrees, allRows: S.grid === 'all', plain: S.grid === 'plain', hint })}
    ${sideNote}
    <div class="row-btns"><button class="btn sm pri" data-act="play">▶ Слушать</button>
      ${L.id === 'keys' || L.id === 'prog' ? '' : '<button class="btn sm ghost" data-act="reset">↺ Сначала</button>'}</div>
    ${chipsBlock(L, key)}
    <div class="ans cs-try ${res.ok ? 'ok' : ''}">
      <div class="ans-say"><span class="ans-ic">${res.ok ? '✅' : '✏️'}</span><h3>${U.esc(say)}</h3></div>
      ${res.ok || L.id === 'keys' ? '' : `<p class="ans-sub">${U.esc(feedback(res))}</p>`}
      ${res.ok ? '' : '<button class="btn sm ghost" data-act="answer">Показать ответ</button>'}
    </div>
    <p class="cs-live">🎛 ${U.esc(fill(L.live))}</p>
    <div class="row-btns cs-nav">
      ${st.i > 0 ? '<button class="btn sm ghost" data-act="prev">← Назад</button>' : ''}
      ${st.i < COURSE.length - 1 ? `<button class="btn sm ${res.ok ? 'pri' : 'ghost'}" data-act="next">Дальше →</button>` : ''}
    </div>
  </section>`;
}
function play(notes) {
  const sec = 60 / BPM / 4, steps = Math.max(16, ...notes.map(n => n[1] + n[2]));
  U.sound(S => { S.stop(); S.play(notes.map(([m, s, l]) => ({ midi: m, at: s * sec, dur: l * sec * 0.95, vel: 0.7 }))); G.playhead(el, Math.ceil(steps / 16) * 16, sec); });
}
function go(i) { st.i = Math.max(0, Math.min(COURSE.length - 1, i)); st.notes = null; st.preview = null; st.other = null; st.prog = null; save(); render(); el.scrollIntoView({ block: 'start' }); }
function onClick(e) {
  const q = s => e.target.closest(s);
  const key = U.state.key, L = COURSE[st.i], S = spec(L.id, key);
  const t = q('[data-lesson]'), ch = q('[data-chap]'), a = q('[data-act]'), cell = q('[data-cell]'), k = q('[data-m]'), cd = q('[data-chord]'), ot = q('[data-other]');
  if (t) return go(Number(t.dataset.lesson));
  if (ch) return go(COURSE.findIndex(l => l.ch === Number(ch.dataset.chap)));
  if (ot) { st.other = otherKeys(key)[Number(ot.dataset.other)]; render(); return play(S.demo()); }
  if (cd) {
    const d = Number(cd.dataset.chord);
    if (L.id === 'prog') { st.prog = [...(st.prog || progDegrees(key))]; st.prog[2] = d; render(); return play(progNotes(key)); }
    st.preview = { d, notes: col(chordAt(key, d, 3, K.chordBase(key)), 0, 16) }; render(); return play(st.preview.notes);
  }
  if (cell) {
    if (L.id === 'keys' || L.id === 'prog') return;
    const [m, s] = cell.dataset.cell.split(',').map(Number);
    const start = S.len >= 8 && S.len < 16 ? (s < 8 ? 0 : 8) : S.len === 16 ? 0 : s;
    st.preview = null;
    st.notes = G.toggle(st.notes, m, start, S.len);
    if (has(st.notes, m)) B().playNote(m);
    return render();
  }
  if (k) return B().playNote(k.dataset.m);
  if (!a) return;
  const act = a.dataset.act;
  if (act === 'play') play(st.preview ? st.preview.notes : st.notes);
  if (act === 'reset') { st.notes = null; st.preview = null; render(); }
  if (act === 'answer') {
    if (L.id === 'keys') { st.other = otherKeys(key)[0]; render(); return play(S.demo()); }
    if (L.id === 'prog') { st.prog = [...progDegrees(key)]; st.prog[2] = (st.prog[2] + 1) % 7; render(); return play(progNotes(key)); }
    st.notes = S.answer(); st.preview = null; render(); play(st.notes);
  }
  if (act === 'next') go(st.i + 1);
  if (act === 'prev') go(st.i - 1);
}

MP.tabs.course = {
  title: 'Обучалка',
  render(host) {
    el = host;
    host.addEventListener('click', onClick);
    U.bindKeyPicker(host, ['minor', 'major']);
    unsub = U.onKey(() => { st.notes = null; st.preview = null; st.other = null; st.prog = null; render(); });
    render();
  },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
