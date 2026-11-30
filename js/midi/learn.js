/* «Учусь строить аккорды»: 6 коротких уроков. Урок = 1–2 строки + сетка как в Live (Scale + Fold to Scale,
   строки пронумерованы 1–7 от главной ноты) + задание, которое сайт проверяет сам (✓ / что не так),
   «Показать ответ», ▶. Тексты — data/chord-lessons.js, проверка аккорда — KeyCore.checkChord. */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore, G = window.ScaleGrid;
const STORE = 'abl-learn', STEPS = 16, BPM = 100;
let el = null, unsub = null;
const B = () => MP.keybar;

function load() {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (v && Number.isInteger(v.i) && Array.isArray(v.done)) return { i: Math.min(v.i, CHORD_LESSONS.length - 1), done: v.done };
  } catch (_) { /* без памяти */ }
  return { i: 0, done: [] };
}
const st = { ...load(), notes: null, preview: null, other: null };
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify({ i: st.i, done: st.done })); } catch (_) { /* без памяти */ } };

/* ---------- что нужно в каждом уроке ---------- */
const nm = pc => M.pretty(M.spellScale(U.state.key.root, U.state.key.scale).notes[M.scalePcs(U.state.key.root, U.state.key.scale).indexOf(M.mod12(pc))] || M.noteName(pc));
const chordAt = (key, deg, size, base) => K.voiceUp(K.degreeChord(key, deg, size).pcs, base);
const full = ms => ms.map(m => [m, 0, STEPS, '']);
/* каждый урок: start — ноты в начале, len — длина новой ноты, range — какие строки, check, answer */
function lessonSpec(id, key) {
  const base = K.chordBase(key), deg3 = M.scalePcs(key.root, key.scale)[3];
  const base4 = base + M.mod12(deg3 - key.root);
  const tri = K.degreeChord(key, 0), sev = K.degreeChord(key, 0, 4), iv = K.degreeChord(key, 3);
  const triNotes = chordAt(key, 0, 3, base);
  const chordCheck = (pcs, notes) => K.checkChord(notes.map(n => n[0]), pcs);
  const specs = {
    rows: { start: [], len: 2, range: [base - 2, base + 14], check: notes => ({ ok: notes.length >= 4, need: `поставь ещё ${Math.max(0, 4 - notes.length)}` }),
      answer: () => [[base, 0, 2], [base + 7, 4, 2], [base + 3, 8, 2], [base + 12, 12, 4]].map(n => [...n, '']) },
    triad: { hint: true, start: [], len: STEPS, range: [base - 2, base + 14], check: notes => chordCheck(tri.pcs, notes), answer: () => full(triNotes) },
    names: { hint: true, start: [], len: STEPS, range: [base - 2, base + 17], check: notes => chordCheck(iv.pcs, notes), answer: () => full(chordAt(key, 3, 3, base4)) },
    voicing: { start: full(triNotes), len: STEPS, range: [base - 2, base + 17],
      check: notes => { const r = chordCheck(tri.pcs, notes); const low = Math.min(...notes.map(n => n[0]));
        return r.ok && M.mod12(low) === tri.rootPc ? { ok: false, need: 'это исходный вид: перенеси нижнюю ноту на октаву выше' } : r; },
      answer: () => full([triNotes[1], triNotes[2], triNotes[0] + 12]) },
    add: { start: full(triNotes), len: STEPS, range: [base - 2, base + 17], check: notes => chordCheck(sev.pcs, notes), answer: () => full(chordAt(key, 0, 4, base)) },
    bass: { start: full(triNotes), len: STEPS, range: [base - 14, base + 12],
      check: notes => { const r = chordCheck(tri.pcs, notes); const bassOk = notes.some(n => M.mod12(n[0]) === tri.rootPc && n[0] <= base - 12);
        return r.ok && bassOk ? r : { ok: false, need: bassOk ? 'не трогай ноты аккорда' : `поставь ${nm(tri.rootPc)} ниже — в нижней октаве` }; },
      answer: () => full([base - 12, ...triNotes]) },
    keys: { start: [], len: 2, range: [base - 1, base + 23], check: () => ({ ok: false }), answer: () => [] },
  };
  return { ...specs[id], ctx: { root: nm(key.root), chord: tri.name, notes: tri.notes.map(M.pretty).join(', '),
    chord7: sev.name, notes7: sev.notes.map(M.pretty).join(', '), deg4: nm(deg3), bass: nm(tri.rootPc),
    ...(id === 'names' ? { chord: iv.name, notes: iv.notes.map(M.pretty).join(', ') } : {}) } };
}

/* ---------- подсказка «что не так» ---------- */
function feedback(res, ctx) {
  if (res.ok) return '';
  if (res.need) return res.need;
  if (res.extra && res.extra.length) return `${res.extra.map(nm).join(', ')} — не из этого аккорда. Бери строки через одну.`;
  if (res.missing && res.missing.length) return `Ещё ${res.missing.length === 1 ? 'одна нота' : `${res.missing.length} ноты`}: следующая строка через одну.`;
  return 'Поставь ноты в сетку.';
}
/* ---------- урок 3: все 7 аккордов тональности (нажал — аккорд встал на сетку) ---------- */
function chordNotes(key, d) {
  return full(chordAt(key, d, 3, K.chordBase(key) + M.mod12(M.scalePcs(key.root, key.scale)[d] - key.root)));
}
function allChords(key) {
  const sel = st.preview ? st.preview.d : -1;
  const chips = Array.from({ length: 7 }, (_, d) => { const c = K.degreeChord(key, d);
    return `<button class="chip sm ${d === sel ? 'on' : ''}" data-chord="${d}"><b>${d + 1}</b> ${U.esc(M.pretty(c.name))}</button>`; }).join('');
  const c = sel >= 0 ? K.degreeChord(key, sel) : null;
  const line = c ? `<b>${U.esc(M.pretty(c.name))}</b> = ${U.esc(c.notes.map(M.pretty).join(', '))} — фигура «через одну» от строки ${sel + 1} (${U.esc(nm(c.rootPc))}). Он на сетке выше.`
    : 'Нажми аккорд — он встанет на сетку и прозвучит. Все 7 звучат вместе: из них и собирают прогрессию.';
  return `<h4 class="ln-h">Все 7 аккордов твоей тональности</h4><div class="ln-all">${chips}</div><p class="ln-text">${line}</p>`;
}

/* ---------- урок 7: какие тональности сочетаются ---------- */
function otherKeys(key) {
  const fam = K.family(key.scale), list = [];
  const rel = K.keyChangeTargets(key).find(t => t.id === 'relative');
  if (rel) list.push({ root: rel.root, scale: rel.scale });
  for (const d of [7, 5, 2, 1]) list.push({ root: M.mod12(key.root + d), scale: fam });
  return list;
}
/* ноты другой тональности по порядку, от её главной ноты, в октаве над нижней строкой урока */
function runOf(key, other) {
  const start = K.chordBase(key) + M.mod12(other.root - key.root);
  return M.SCALES[other.scale].iv.map((iv, i) => [start + iv, i * 2, 2, '']);
}
function keysVerdict(key, other) {
  const fit = K.mixFit(key, other), shared = K.foreignNotes(key, other).shared.length;
  const tail = fit.level === 'same' || shared === 7 ? 'те же строки — сочетаются полностью.'
    : shared === 6 ? 'одна нота чужая — сочетаются (соседние тональности).'
    : `чужих нот ${7 - shared} — не сочетаются, сдвигай на ${B().shiftText(fit.shift)}.`;
  return `${B().keyLong(other)}: на твоих строках ${shared} из 7 — ${tail}`;
}
function keysBlock(key) {
  const chips = otherKeys(key).map((o, i) => `<button class="chip sm ${st.other && st.other.root === o.root && st.other.scale === o.scale ? 'on' : ''}" data-other="${i}">${U.esc(B().keyLong(o))}</button>`).join('');
  return `<div class="ln-all">${chips}</div>`;
}

/* ---------- вывод ---------- */
function render() {
  if (!el) return;
  const key = U.state.key, L = CHORD_LESSONS[st.i], spec = lessonSpec(L.id, key), isKeys = L.id === 'keys';
  if (!st.notes) st.notes = spec.start;
  const res = isKeys ? { ok: !!st.other } : spec.check(st.notes), fill = t => B().fill(t, spec.ctx);
  if (res.ok && !st.done.includes(L.id)) { st.done = [...st.done, L.id]; save(); }
  const nav = CHORD_LESSONS.map((l, i) => `<button class="ln-tab ${i === st.i ? 'on' : ''} ${st.done.includes(l.id) ? 'ok' : ''}" data-lesson="${i}">${st.done.includes(l.id) ? '✓' : i + 1} ${U.esc(l.title)}</button>`).join('');
  const say = isKeys && st.other ? keysVerdict(key, st.other) : res.ok ? fill(L.done) : fill(L.task);
  const gridNotes = isKeys ? (st.other ? runOf(key, st.other) : []) : st.preview ? st.preview.notes : st.notes;
  const hint = res.ok || !spec.hint || st.preview ? [] : spec.answer().map(n => n[0]).filter(m => !st.notes.some(n => n[0] === m));
  const range = isKeys ? [K.chordBase(key) - 1, K.chordBase(key) + 23] : spec.range;
  el.innerHTML = `<section class="step s3">
    <h2><span class="stepn">3</span>Урок ${st.i + 1} из ${CHORD_LESSONS.length}: ${U.esc(L.title)}</h2>
    <div class="ln-nav">${nav}</div>
    ${L.text.map(t => `<p class="ln-text">${U.esc(fill(t))}</p>`).join('')}
    <div class="ans ${res.ok ? 'ok' : ''}">
      <div class="ans-say"><span class="ans-ic">${res.ok ? '✅' : '✏️'}</span><h3>${U.esc(say)}</h3></div>
      ${res.ok || isKeys ? '' : `<p class="ans-sub">${U.esc(feedback(res, spec.ctx))}</p>`}
      ${isKeys ? keysBlock(key) : ''}
      ${G.grid({ key, notes: gridNotes, steps: STEPS, lo: range[0], hi: range[1], cellW: 28, rowH: isKeys ? 18 : 22, degrees: !isKeys, allRows: isKeys, hint })}
      <div class="row-btns">
        <button class="btn sm pri" data-act="play">▶ Слушать</button>
        ${isKeys ? '' : '<button class="btn sm ghost" data-act="clear">Очистить</button>'}
        ${res.ok ? '' : '<button class="btn sm ghost" data-act="answer">Показать ответ</button>'}
        ${st.i < CHORD_LESSONS.length - 1 ? `<button class="btn sm ${res.ok ? 'pri' : 'ghost'}" data-act="next">Дальше →</button>` : ''}
      </div>
      ${L.id === 'names' && res.ok ? allChords(key) : ''}
    </div>
  </section>`;
}
function play(notes, bars = 1) {
  const sec = 60 / BPM / 4;
  U.sound(S => { S.stop(); S.play(notes.map(([m, s, l]) => ({ midi: m, at: s * sec, dur: l * sec * 0.95, vel: 0.7 }))); G.playhead(el.querySelector('.ans'), STEPS * bars, sec); });
}
function goLesson(i) { st.i = i; st.notes = null; st.preview = null; st.other = null; save(); render(); }
function onClick(e) {
  const t = e.target.closest('[data-lesson]'), a = e.target.closest('[data-act]'), cell = e.target.closest('[data-cell]');
  const k = e.target.closest('[data-m]'), ch = e.target.closest('[data-chord]'), ot = e.target.closest('[data-other]');
  const key = U.state.key, L = CHORD_LESSONS[st.i], spec = lessonSpec(L.id, key);
  if (t) { goLesson(Number(t.dataset.lesson)); return; }
  if (ot) { st.other = otherKeys(key)[Number(ot.dataset.other)]; render(); play(runOf(key, st.other)); return; }
  if (ch) { const d = Number(ch.dataset.chord); st.preview = { d, notes: chordNotes(key, d) }; render(); play(st.preview.notes); return; }
  if (cell) {
    if (L.id === 'keys') return;
    const [m, s] = cell.dataset.cell.split(',').map(Number);
    st.preview = null;
    st.notes = G.toggle(st.notes, m, spec.len === STEPS ? 0 : s, spec.len);
    if (st.notes.some(n => n[0] === m)) B().playNote(m);
    render(); return;
  }
  if (k) { B().playNote(k.dataset.m); return; }
  if (!a) return;
  const act = a.dataset.act;
  if (act === 'play') play(L.id === 'keys' ? (st.other ? runOf(key, st.other) : []) : st.preview ? st.preview.notes : st.notes);
  if (act === 'clear') { st.notes = []; st.preview = null; render(); }
  if (act === 'answer') {
    if (L.id === 'keys') { st.other = otherKeys(key)[0]; render(); play(runOf(key, st.other)); return; }
    st.notes = spec.answer(); st.preview = null; render(); play(st.notes);
  }
  if (act === 'next') goLesson(Math.min(CHORD_LESSONS.length - 1, st.i + 1));
}

MP.tabs.learn = {
  title: 'Учусь строить аккорды',
  render(host) {
    el = host;
    host.addEventListener('click', onClick);
    unsub = U.onKey(() => { st.notes = null; st.preview = null; st.other = null; render(); });
    render();
  },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
