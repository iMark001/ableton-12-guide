/* «Жму клавиши» (шаг 3): партия → ответ одной строкой → одна клавиатура MiniLab (жёлтые = жми, ★ = главная).
   Под «Подробнее»: 2 строки правила, пример нот под жанр в тональности пользователя (звук, .mid). */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore, D = window.KeysDraw;
const GENRE_STORE = 'abl-guide-genre';
const SHOWN = ['sub', 'kick', 'bass', 'chords', 'melody'];
const st = { part: 'bass', pick: 0 };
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
/* какие клавиши жать: саб и кик — ★ и вторая опорная, мелодия — 5 безопасных, остальное — вся тональность */
function pressKeys(partId, key) {
  if (partId === 'sub' || partId === 'kick') return K.partKeys('sub', key).pcs;
  if (partId === 'melody') { const p = K.safePentatonic(key); if (p) return p.pcs; }
  return M.scalePcs(key.root, key.scale);
}
function fitted(ex, key, partId) {
  const r = K.fitExample(ex, key, partId);
  const rootPc = M.mod12(key.root);
  const notes = r.notes.map(([pitch, start, dur, flags, voice]) => ({
    pitch, start, dur, flags, voice,
    cls: r.foreign.includes(M.mod12(pitch)) ? 'pt' : voice > 1 ? 'bs' : M.mod12(pitch) === rootPc ? 'rt' : 'ct',
  }));
  return { ...r, notes };
}
function current() {
  const list = examplesFor(st.part);
  if (!list.length || st.part === 'kick') return null;
  const ex = list[st.pick % list.length];
  return { ex, list, r: fitted(ex, U.state.key, st.part) };
}

/* ---------- «Подробнее» ---------- */
function exampleBlock(cur, key) {
  if (!cur) return '';
  const { ex, list, r } = cur;
  const steps = ex.bars * 16, stepW = Math.max(8, Math.min(28, Math.floor(1040 / steps)));
  const roll = U.pianoRoll({ notes: r.notes, steps, stepW, rowH: 17, names: true,
    scale: M.scalePcs(key.root, key.scale), rootPc: key.root, title: ex.name });
  const genres = `<div class="chips pp-genre"><span class="muted">Пример под жанр:</span>${Object.entries(STYLES).map(([id, s]) => `<button class="chip sm ${id === st.genre ? 'on' : ''}" data-genre="${id}">${U.esc(s.name)}</button>`).join('')}</div>`;
  return `<div class="pp-ex">${genres}
    <h4>${U.esc(ex.name)} <span class="muted">· ${ex.bpm} BPM · ${ex.bars} т.</span></h4>
    <p>${U.esc(ex.why)}</p>
    ${roll}
    ${list.length > 1 ? `<button class="btn sm ghost" data-act="next">Другой пример (${st.pick % list.length + 1} из ${list.length})</button>` : ''}
    <p class="muted small">Уже в твоей тональности. Перетащи .mid на MIDI-дорожку — ноты лягут на те же клетки.</p>
  </div>`;
}
function moreBlock(part, key, cur) {
  const n = B().names(key);
  const rare = part.id === 'bass' ? `<p class="ans-rare"><b>${U.esc(partOf('rare').say)}:</b> ${U.esc(partOf('rare').rule.join(' '))}</p>` : '';
  return `<ul class="pp-rule">${part.rule.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul>
    ${part.tip ? `<p class="muted small">${U.esc(part.tip)}</p>` : ''}
    ${part.steps ? B().stepsList(part.steps, { root: n.root, fifth: n.fifth }) : ''}
    ${rare}${exampleBlock(cur, key)}`;
}

/* ---------- вывод ---------- */
function render() {
  if (!el) return;
  const key = U.state.key, part = partOf(st.part), n = B().names(key), cur = current();
  const oct = K.minilabOctFor(part.reg[0], part.reg[1], B().LOW), from = B().LOW + 12 * oct;
  const btns = cur ? '<button class="btn sm pri" data-act="play">▶ Пример</button><button class="btn sm ghost" data-act="stop">■</button><button class="btn sm ghost" data-act="mid">⬇ .mid</button>' : '';
  el.innerHTML = `<section class="step s3">
    <h2><span class="stepn">3</span>Какая партия?</h2>
    <div class="pp-parts">${SHOWN.map(id => { const p = partOf(id); return `<button class="pp-part ${id === st.part ? 'on' : ''}" data-part="${id}"><span>${p.icon}</span>${U.esc(p.name)}</button>`; }).join('')}</div>
    ${B().answer({
      say: part.say,
      sub: `${B().octLine(oct)} · ★ — главная нота трека (${U.esc(n.root)})`,
      keys: B().twoColor({ from, pcs: pressKeys(part.id, key), star: M.mod12(key.root) }),
      btns, more: moreBlock(part, key, cur),
    })}
  </section>`;
}
function onClick(e) {
  const p = e.target.closest('[data-part]'), g = e.target.closest('[data-genre]'), a = e.target.closest('[data-act]');
  const k = e.target.closest('[data-m]');
  if (p) { st.part = p.dataset.part; st.pick = 0; render(); return; }
  if (g) { st.genre = g.dataset.genre; st.pick = 0; saveGenre(st.genre); render(); el.querySelector('.ans-more').open = true; return; }
  if (k) { B().playNote(k.dataset.m); return; }
  if (!a) return;
  if (a.dataset.act === 'next') { st.pick += 1; render(); el.querySelector('.ans-more').open = true; return; }
  if (a.dataset.act === 'stop') { if (window.Synth) window.Synth.stop(); return; }
  const cur = current();
  if (!cur) return;
  const sec = 60 / cur.ex.bpm / 4;
  if (a.dataset.act === 'play') {
    U.sound(S => {
      S.stop();
      S.play(cur.r.notes.map(n => ({ midi: n.pitch, at: n.start * sec, dur: n.dur * sec * 0.92, vel: n.flags.includes('a') ? 0.95 : n.flags.includes('g') ? 0.4 : 0.7 })));
      U.playhead(el.querySelector('.pp-ex'), cur.ex.bars * 16, sec);
    });
  }
  if (a.dataset.act === 'mid') {
    const name = `${cur.ex.name} — ${B().keyLong(U.state.key)}`;
    U.download(K.notesToMidi(cur.r.notes.map(n => [n.pitch, n.start, n.dur, n.flags]), { bpm: cur.ex.bpm, name }), `${U.safeName(name)}.mid`);
  }
}

MP.tabs.play = {
  title: 'Жму клавиши',
  render(host) {
    el = host;
    host.addEventListener('click', onClick);
    unsub = U.onKey(render);
    render();
  },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
