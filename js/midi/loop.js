/* «Луп из пака» (шаг 3): тональность лупа + что в нём + аудио/MIDI → ответ одной строкой и одна строка
   «что нажать в Ableton». Под «Подробнее»: клавиатура «почему» (жёлтые = совпадают, красные = чужие) и все шаги. */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore;
const STORE = 'abl-loop';
let el = null, unsub = null;
const B = () => MP.keybar;

function loadLoop() {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (v && Number.isInteger(v.root) && v.root >= 0 && v.root < 12 && ['major', 'minor'].includes(v.scale) && KEY_RULES.loopTypes.some(t => t.id === v.type)) return v;
  } catch (_) { /* без памяти */ }
  return { root: 1, scale: 'minor', type: 'chords', midi: false };
}
const st = loadLoop();
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(st)); } catch (_) { /* без памяти */ } };

/* ---------- ответ ---------- */
function verdictOf(r) {
  if (r.part === 'drums') return 'okDrums';
  if (r.verdict === 'listen' && r.homeDiff) return 'listenHome';
  if (r.verdict === 'shift' && r.after < 7) return 'shiftHalf';
  return r.verdict;
}
function stepList(r) {
  if (r.part === 'hit' && !st.midi) return KEY_RULES.parts.find(p => p.id === 'kick').steps;
  return st.midi ? KEY_RULES.steps.midi : KEY_RULES.steps.audio;
}
/* одна строка «что нажать»: главный шаг (для аудио — Pitch, для MIDI — стрелки) */
function mainStep(r, ctx) {
  if (r.part === 'drums' || r.verdict === 'ok') return 'Перетащи луп в трек — темп подстроит Warp.';
  if (r.verdict === 'avoid' || r.verdict === 'listen') return B().fill(KEY_RULES.verdicts[verdictOf(r)].text, ctx);
  const list = stepList(r), s = r.part === 'hit' && !st.midi ? list[1] : st.midi ? list[1] : list[0];
  return B().fill(s.do, ctx);
}
function result() {
  const project = U.state.key, loop = { root: st.root, scale: st.scale };
  const r = K.partFit(st.type, loop, project, { midi: st.midi });
  const v = KEY_RULES.verdicts[verdictOf(r)], n = B().names(project);
  const rest = 7 - (r.after ?? 7);
  const ctx = { n: B().shiftText(r.shift), abs: Math.abs(r.shift), dir: r.shift > 0 ? '↑' : '↓', loop: B().keyLong(loop), key: B().keyLong(project),
    root: n.root, fifth: n.fifth, scale: n.scale, left: rest === 1 ? '1 нота' : `${rest} ноты` };
  const f = K.foreignNotes(project, loop);
  const why = r.part === 'drums' ? '' : `<h4>Почему: клавиши лупа в ${U.esc(B().keyLong(loop))}</h4>
    ${B().twoColor({ from: B().LOW, pcs: f.shared, bad: f.foreign, star: M.mod12(project.root) })}
    <p class="muted small">Жёлтые — совпадают с твоими, красные — чужие (будут фальшивить). Совпадает ${r.shared} из 7.</p>`;
  const quality = r.quality && r.shift !== 0 && !st.midi && r.part !== 'drums' ? `<p class="muted small">${U.esc(KEY_RULES.quality[r.quality])}</p>` : '';
  const steps = r.part === 'drums' || r.shift === 0 ? '' : `<h4>Все шаги в Ableton</h4>${B().stepsList(stepList(r), ctx)}`;
  return B().answer({
    icon: v.icon, say: B().fill(v.title, ctx),
    sub: U.esc(mainStep(r, ctx)),
    more: `<p>${U.esc(B().fill(v.text, ctx))}</p>${quality}${why}${steps}
      <h4>Ещё случаи</h4><ul class="pp-rule">${KEY_RULES.more.map(([h, t]) => `<li><b>${U.esc(h)}</b> ${U.esc(t)}</li>`).join('')}</ul>`,
  });
}

/* ---------- выбор ---------- */
function picks() {
  const roots = Array.from({ length: 12 }, (_, pc) => {
    const nm = M.SHARP[pc] === M.FLAT[pc] ? M.SHARP[pc] : `${M.SHARP[pc]}/${M.FLAT[pc]}`;
    return `<button class="chip sm ${pc === st.root ? 'on' : ''}" data-lroot="${pc}">${U.esc(M.pretty(nm))}</button>`;
  }).join('');
  const sc = ['minor', 'major'].map(id => `<button class="chip sm ${id === st.scale ? 'on' : ''}" data-lscale="${id}">${M.SCALES[id].name} <small>${id === 'minor' ? 'm, min' : 'maj'}</small></button>`).join('');
  const types = KEY_RULES.loopTypes.map(t => `<button class="chip sm ${t.id === st.type ? 'on' : ''}" data-ltype="${t.id}">${U.esc(t.name)}</button>`).join('');
  const kind = `<button class="chip sm ${!st.midi ? 'on' : ''}" data-lmidi="0">Аудио (.wav)</button><button class="chip sm ${st.midi ? 'on' : ''}" data-lmidi="1">MIDI (.mid)</button>`;
  return `<div class="lp-picks">
    <div class="lp-q"><b>Луп в</b> <span class="muted small">как в названии файла: «Am», «F#min», «C maj»</span><div class="chips">${roots}</div><div class="chips">${sc}</div></div>
    <div class="lp-q"><b>Что в лупе</b><div class="chips">${types}</div></div>
    <div class="lp-q"><b>Файл</b><div class="chips">${kind}</div></div>
  </div>`;
}
function render() {
  if (!el) return;
  el.innerHTML = `<section class="step s3">
    <h2><span class="stepn">3</span>Какой луп?</h2>
    ${picks()}
    ${result()}
  </section>`;
}
function onClick(e) {
  const r = e.target.closest('[data-lroot]'), s = e.target.closest('[data-lscale]'), t = e.target.closest('[data-ltype]');
  const md = e.target.closest('[data-lmidi]'), k = e.target.closest('[data-m]');
  if (k) { B().playNote(k.dataset.m); return; }
  if (r) st.root = Number(r.dataset.lroot);
  else if (s) st.scale = s.dataset.lscale;
  else if (t) st.type = t.dataset.ltype;
  else if (md) st.midi = md.dataset.lmidi === '1';
  else return;
  save(); render();
}

MP.tabs.loop = {
  title: 'Луп из пака',
  render(host) {
    el = host;
    host.addEventListener('click', onClick);
    unsub = U.onKey(render);
    render();
  },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
