/* Вкладка «Что жать»: партия → 2 строки правила → клавиши на MiniLab 3 (в нужной октаве)
   → пример в пиано-ролле под жанр, в тональности пользователя, со звуком и .mid. */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore, D = window.KeysDraw;
const LOW = KEY_RULES.minilab.low;
const GENRE_STORE = 'abl-guide-genre';
const ROLE_CLS = { root: 'rt', fifth: 'fi', safe: 'sf', scale: 'sc' };
const st = { part: 'sub', pick: 0 };
let el = null, unsub = null;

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
function fill(text, key) {
  const n = MP.keybar.names(key);
  return String(text).replace(/\{root\}/g, n.root).replace(/\{fifth\}/g, n.fifth);
}

/* ---------- клавиши партии на MiniLab ---------- */
function partMarks(part, key, foreign = []) {
  const pk = K.partKeys(part.id === 'rare' ? 'bass' : part.id, key), marks = {};
  for (let m = 0; m < 128; m++) {
    const pc = M.mod12(m), role = pk.roles[pc];
    if (role) marks[m] = { cls: ROLE_CLS[role], badge: role === 'root' ? '★' : role === 'fifth' ? '+7' : '' };
    else if (foreign.includes(pc)) marks[m] = { cls: 'pt' };
  }
  return marks;
}
function legendFor(part, key) {
  const n = MP.keybar.names(key);
  if (part.id === 'sub' || part.id === 'kick') return [['rt', `★ ${n.root}`], ['fi', `+7 ${n.fifth}`], ['', 'остальные не трогай']];
  if (part.id === 'melody') return [['rt', `★ ${n.root}`], ['sf', '5 безопасных'], ['sc', 'ещё 2 — проходом']];
  if (part.id === 'rare') return [['rt', `★ ${n.root}`], ['sc', 'твои клавиши'], ['pt', 'редкое «чужое»']];
  if (part.id === 'bass') return [['rt', `★ ${n.root}`], ['fi', `+7 ${n.fifth}`], ['sc', 'твои клавиши']];
  return [['rt', `★ ${n.root}`], ['sc', 'твои клавиши']];
}
function keysBlock(part, key, foreign) {
  const oct = K.minilabOctFor(part.reg[0], part.reg[1], LOW), from = LOW + 12 * oct;
  return `<div class="pp-keys">
    <p class="pp-oct">На MiniLab: <b>${U.esc(D.octHint(oct))}</b> → клавиши ${U.esc(D.windowText(from))}. Oct − и Oct + вместе — снова Oct 0.</p>
    ${D.minilab({ from, marks: partMarks(part, key, foreign) })}
    ${D.legend(legendFor(part, key))}
  </div>`;
}

/* ---------- пример нот ---------- */
const SEC16 = bpm => 60 / bpm / 4;
function fitted(ex, key, part) {
  const r = K.fitExample(ex, key, part.id === 'rare' ? 'bass' : part.id);
  const rootPc = M.mod12(key.root);
  const notes = r.notes.map(([pitch, start, dur, flags, voice]) => ({
    pitch, start, dur, flags, voice,
    cls: r.foreign.includes(M.mod12(pitch)) ? 'pt' : voice > 1 ? 'bs' : M.mod12(pitch) === rootPc ? 'rt' : 'ct',
  }));
  return { ...r, notes };
}
function exampleBlock(part, key) {
  const list = examplesFor(part.id);
  if (!list.length) return '';
  const ex = list[st.pick % list.length], r = fitted(ex, key, part);
  /* клетка 1/16 — от 8 до 28 px: длинные примеры помещаются, короткие читаются */
  const steps = ex.bars * 16, stepW = Math.max(8, Math.min(28, Math.floor(1040 / steps)));
  const roll = U.pianoRoll({ notes: r.notes, steps, stepW, rowH: 17, names: true, fold: false,
    scale: M.scalePcs(key.root, key.scale), rootPc: key.root, title: ex.name });
  const genres = ex.styles.filter(s => STYLES[s]).map(s => STYLES[s].name).join(', ');
  return `<div class="pp-ex">
    <div class="pp-ex-head"><h4>${U.esc(ex.name)}</h4><span class="muted">${U.esc(genres)} · ${ex.bpm} BPM · ${ex.bars} т.</span></div>
    <p>${U.esc(ex.why)}</p>
    ${roll}
    <div class="row-btns">
      <button class="btn sm" data-act="play">▶ Слушать</button><button class="btn sm ghost" data-act="stop">■</button>
      <button class="btn sm ghost" data-act="mid">⬇ .mid</button>
      ${list.length > 1 ? `<button class="btn sm ghost" data-act="next">Другой пример (${st.pick % list.length + 1} из ${list.length})</button>` : ''}
    </div>
    <p class="muted small">Уже в твоей тональности. В Live: перетащи .mid на MIDI-дорожку — ноты лягут на те же клетки.</p>
  </div>`;
}

/* ---------- вывод ---------- */
function partButtons() {
  return `<div class="pp-parts">${KEY_RULES.parts.map(p => `<button class="pp-part ${p.id === st.part ? 'on' : ''}" data-part="${p.id}"><span>${p.icon}</span>${U.esc(p.name)}</button>`).join('')}</div>`;
}
function genreChips() {
  return `<div class="chips pp-genre"><span class="muted">Примеры под жанр:</span>${Object.entries(STYLES).map(([id, s]) => `<button class="chip sm ${id === st.genre ? 'on' : ''}" data-genre="${id}">${U.esc(s.name)}</button>`).join('')}</div>`;
}
function stepsBlock(part, key) {
  if (!part.steps) return '';
  return `<ol class="pp-steps">${part.steps.map(s => `<li><b>${U.esc(fill(s.do, key))}</b><span>👀 ${U.esc(fill(s.see, key))}</span></li>`).join('')}</ol>`;
}
function render() {
  if (!el) return;
  const key = U.state.key, part = partOf(st.part);
  const ex = examplesFor(part.id)[st.pick % Math.max(1, examplesFor(part.id).length)];
  const foreign = ex ? fitted(ex, key, part).foreign : [];
  el.innerHTML = `<div class="pp">
    <p class="lead">Выбери партию — увидишь, какие клавиши жать на MiniLab и как ноты лягут в пиано-ролл Live.</p>
    ${partButtons()}
    <article class="pp-card">
      <h3><span>${part.icon}</span>${U.esc(part.name)}</h3>
      <ul class="pp-rule">${part.rule.map(r => `<li>${U.esc(r)}</li>`).join('')}</ul>
      ${part.tip ? `<p class="muted small">${U.esc(part.tip)}</p>` : ''}
      ${keysBlock(part, key, part.id === 'rare' ? foreign : [])}
      ${stepsBlock(part, key)}
      ${part.id === 'kick' ? '' : genreChips() + exampleBlock(part, key)}
    </article>
  </div>`;
}
function current() {
  const part = partOf(st.part), list = examplesFor(part.id);
  if (!list.length) return null;
  const ex = list[st.pick % list.length];
  return { ex, r: fitted(ex, U.state.key, part) };
}
function onClick(e) {
  const p = e.target.closest('[data-part]'), g = e.target.closest('[data-genre]'), a = e.target.closest('[data-act]');
  const k = e.target.closest('[data-m]');
  if (p) { st.part = p.dataset.part; st.pick = 0; render(); return; }
  if (g) { st.genre = g.dataset.genre; st.pick = 0; saveGenre(st.genre); render(); return; }
  if (k) { U.sound(S => S.play([{ midi: Number(k.dataset.m), at: 0, dur: 0.6, vel: 0.8 }])); return; }
  if (!a) return;
  const cur = current();
  if (a.dataset.act === 'next') { st.pick += 1; render(); return; }
  if (a.dataset.act === 'stop') { if (window.Synth) window.Synth.stop(); return; }
  if (!cur) return;
  const sec = SEC16(cur.ex.bpm);
  if (a.dataset.act === 'play') {
    U.sound(S => {
      S.stop();
      S.play(cur.r.notes.map(n => ({ midi: n.pitch, at: n.start * sec, dur: n.dur * sec * 0.92, vel: n.flags.includes('a') ? 0.95 : n.flags.includes('g') ? 0.4 : 0.7 })));
      U.playhead(el.querySelector('.pp-ex'), cur.ex.bars * 16, sec);
    });
  }
  if (a.dataset.act === 'mid') {
    const name = `${cur.ex.name} — ${U.keyTitle(U.state.key.root, U.state.key.scale).long}`;
    U.download(K.notesToMidi(cur.r.notes.map(n => [n.pitch, n.start, n.dur, n.flags]), { bpm: cur.ex.bpm, name }), `${U.safeName(name)}.mid`);
  }
}

MP.tabs.play = {
  title: 'Что жать',
  render(host) {
    el = host;
    host.addEventListener('click', onClick);
    unsub = U.onKey(render);
    render();
  },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
