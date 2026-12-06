/* «Жму клавиши» (шаг 3): партия → ответ одной строкой → сетка как в Live со Scale и Fold to Scale
   (строки = только ноты тональности, ★ = главная; подход Ableton Learning Music): пример под жанр,
   клик по клетке ставит/убирает ноту, звук и .mid. Под «Подробнее»: правила и те же ноты на MiniLab. */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore, G = window.ScaleGrid;
const GENRE_STORE = 'abl-guide-genre';
const SHOWN = ['sub', 'kick', 'bass', 'chords', 'melody'];
const NEW_LEN = { sub: 2, kick: 1, bass: 2, chords: 4, melody: 2 };
const st = { part: 'bass', pick: 0, edit: null };
let el = null, unsub = null;
const B = () => MP.keybar;

/* ---------- жанр для примеров (общий с туториалами) ---------- */
function loadGenre() {
  try {
    const g = JSON.parse(localStorage.getItem(GENRE_STORE) || 'null');
    if (g && STYLES[g.style]) return g.style;
    const t = sessionStorage.getItem('tut-style');
    if (t && STYLES[t]) return t;
  } catch (_) { /* без памяти */ }
  return 'house';
}
function saveGenre(style) {
  try { localStorage.setItem(GENRE_STORE, JSON.stringify({ style })); } catch (_) { /* без памяти */ }
}
st.genre = loadGenre();

/* ---------- данные ---------- */
const partOf = id => KEY_RULES.parts.find(p => p.id === id);
function examplesFor(part) {
  const all = NOTES_LIB.filter(e => e.part === part);
  return [...all.filter(e => e.styles.includes(st.genre)), ...all.filter(e => !e.styles.includes(st.genre))];
}
/* пример партии в тональности пользователя: только основной голос и только ноты тональности (как после Fold to Scale) */
function example(key) {
  if (st.part === 'kick') {
    const root = K.subNote(key.root).midi;
    return { ex: null, list: [], bpm: 124, bars: 1, notes: [0, 4, 8, 12].map(s => [root, s, 1, 'a']) };
  }
  const list = examplesFor(st.part);
  const ex = list[st.pick % list.length];
  const gk = gridKey(key), set = new Set(M.scalePcs(gk.root, gk.scale));
  const notes = K.fitExample(ex, key, st.part).notes
    .filter(n => n[4] === 1 && set.has(M.mod12(n[0]))).map(([m, s, l, f]) => [m, s, l, f]);
  return { ex, list, bpm: ex.bpm, bars: ex.bars, notes };
}
function current() {
  const key = U.state.key, e = example(key);
  return { ...e, notes: st.edit || e.notes, steps: e.bars * 16 };
}
/* какие строки в сетке: мелодия — 5 безопасных (Scale Minor/Major Pentatonic в Live), остальное — вся тональность */
function gridKey(key) {
  const safe = st.part === 'melody' ? K.safePentatonic(key) : null;
  return safe ? { root: safe.root, scale: safe.scale } : key;
}

/* ---------- вывод ---------- */
function moreBlock(part, key, cur) {
  const n = B().names(key);
  const oct = K.minilabOctFor(part.reg[0], part.reg[1], B().LOW), from = B().LOW + 12 * oct;
  const pressPcs = part.id === 'melody' && K.safePentatonic(key) ? K.safePentatonic(key).pcs
    : part.id === 'sub' || part.id === 'kick' ? K.partKeys('sub', key).pcs : M.scalePcs(key.root, key.scale);
  const rare = part.id === 'bass' ? `<p class="ans-rare"><b>${U.esc(partOf('rare').say)}:</b> ${U.esc(partOf('rare').rule.join(' '))}</p>` : '';
  const exInfo = cur.ex ? `<h4>Пример: ${U.esc(cur.ex.name)}</h4><p>${U.esc(cur.ex.why)}</p>
    <div class="chips pp-genre"><span class="muted">Пример под жанр:</span>${Object.entries(STYLES).map(([id, s]) => `<button class="chip sm ${id === st.genre ? 'on' : ''}" data-genre="${id}">${U.esc(s.name)}</button>`).join('')}</div>
    ${cur.list.length > 1 ? `<button class="btn sm ghost" data-act="next">Другой пример (${st.pick % cur.list.length + 1} из ${cur.list.length})</button>` : ''}` : '';
  return `<ul class="pp-rule">${part.rule.map(r => `<li>${U.esc(B().fill(r, { root: n.root, fifth: n.fifth }))}</li>`).join('')}</ul>
    ${part.tip ? `<p class="muted small">${U.esc(part.tip)}</p>` : ''}
    ${part.steps ? B().stepsList(part.steps, { root: n.root, fifth: n.fifth }) : ''}
    ${rare}
    <h4>Те же ноты на MiniLab</h4><p>${B().octLine(oct)} · жёлтые клавиши — жми.</p>
    ${B().twoColor({ from, pcs: pressPcs, star: M.mod12(key.root) })}
    ${exInfo}`;
}
function render() {
  if (!el) return;
  const key = U.state.key, part = partOf(st.part), n = B().names(key), cur = current(), gk = gridKey(key), gn = B().names(gk);
  const { lo, hi } = G.rangeFor(gk, cur.notes.length ? cur.notes : example(key).notes, part.reg);
  const ctx = { root: n.root, fifth: n.fifth };
  const cellW = Math.max(12, Math.min(30, Math.floor(980 / cur.steps)));
  el.innerHTML = `<section class="step s3">
    <h2><span class="stepn">3</span>Какая партия?</h2>
    <div class="pp-parts">${SHOWN.map(id => { const p = partOf(id); return `<button class="pp-part ${id === st.part ? 'on' : ''}" data-part="${id}"><span>${p.icon}</span>${U.esc(p.name)}</button>`; }).join('')}</div>
    ${B().answer({
      say: B().fill(part.say, ctx),
      sub: `В Live: Scale → Root Note <b>${U.esc(gn.root)}</b>, Scale <b>${U.esc(gn.scale)}</b>, затем кнопка <b>Scale</b> в заголовке пиано-ролла (клавиша <b>G</b>) — останутся только эти строки. ★ — главная нота трека (${U.esc(n.root)}).`,
      keys: `${G.grid({ key: gk, home: key.root, notes: cur.notes, steps: cur.steps, lo, hi, cellW })}
        <p class="muted small">Нажми на клетку — поставишь или уберёшь ноту. Нажми на название строки — услышишь ноту.</p>`,
      btns: `<button class="btn sm pri" data-act="play">▶ Слушать</button><button class="btn sm ghost" data-act="stop">■ Стоп</button>
        <button class="btn sm ghost" data-act="mid">⬇ .mid</button><button class="btn sm ghost" data-act="clear">Очистить</button>
        ${st.edit ? '<button class="btn sm ghost" data-act="reset">Вернуть пример</button>' : ''}`,
      more: moreBlock(part, key, cur),
    })}
  </section>`;
}
function rerender(keepMoreOpen) {
  const open = el && el.querySelector('.ans-more')?.open;
  render();
  if (keepMoreOpen && open) el.querySelector('.ans-more').open = true;
}
function play() {
  const cur = current(), sec = 60 / cur.bpm / 4;
  U.sound(S => {
    S.stop();
    S.play(cur.notes.map(([m, s, l, f = '']) => ({ midi: m, at: s * sec, dur: l * sec * 0.92, vel: f.includes('a') ? 0.95 : f.includes('g') ? 0.4 : 0.7 })));
    G.playhead(el.querySelector('.ans'), cur.steps, sec);
  });
}
function onClick(e) {
  const p = e.target.closest('[data-part]'), g = e.target.closest('[data-genre]'), a = e.target.closest('[data-act]');
  const cell = e.target.closest('[data-cell]'), k = e.target.closest('[data-m]');
  if (p) { st.part = p.dataset.part; st.pick = 0; st.edit = null; render(); return; }
  if (g) { st.genre = g.dataset.genre; st.pick = 0; st.edit = null; saveGenre(st.genre); rerender(true); return; }
  if (cell) {
    const [m, s] = cell.dataset.cell.split(',').map(Number);
    st.edit = G.toggle(current().notes, m, s, NEW_LEN[st.part] || 1);
    if (!st.edit.some(n => n[0] === m && n[1] === s)) { rerender(true); return; }
    B().playNote(m); rerender(true); return;
  }
  if (k) { B().playNote(k.dataset.m); return; }
  if (!a) return;
  const act = a.dataset.act;
  if (act === 'next') { st.pick += 1; st.edit = null; rerender(true); return; }
  if (act === 'stop') { if (window.Synth) window.Synth.stop(); return; }
  if (act === 'clear') { st.edit = []; rerender(true); return; }
  if (act === 'reset') { st.edit = null; rerender(true); return; }
  if (act === 'play') { play(); return; }
  if (act === 'mid') {
    const cur = current(), name = `${partOf(st.part).name} — ${B().keyLong(U.state.key)}`;
    U.download(K.notesToMidi(cur.notes, { bpm: cur.bpm, name }), `${U.safeName(name)}.mid`);
  }
}

MP.tabs.play = {
  title: 'Жму клавиши',
  render(host) {
    el = host;
    host.addEventListener('click', onClick);
    unsub = U.onKey(() => { st.edit = null; render(); });
    render();
  },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
