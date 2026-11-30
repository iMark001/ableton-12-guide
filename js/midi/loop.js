/* Вкладка «Луп из пака»: тональность лупа (как в названии файла) + что в нём + аудио или MIDI →
   один вердикт, клавиатура «общие / чужие», 3 шага в Ableton. Правила — KeyCore.partFit. */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore, D = window.KeysDraw;
const LOW = KEY_RULES.minilab.low, STORE = 'abl-loop';
let el = null, unsub = null;

function loadLoop() {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (v && Number.isInteger(v.root) && ['major', 'minor'].includes(v.scale) && KEY_RULES.loopTypes.some(t => t.id === v.type)) return v;
  } catch (_) { /* без памяти */ }
  return { root: 4, scale: 'minor', type: 'chords', midi: false };
}
const st = loadLoop();
const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(st)); } catch (_) { /* без памяти */ } };

/* ---------- тексты ---------- */
function plural(n) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return 'полутонов';
  return b === 1 ? 'полутон' : b >= 2 && b <= 4 ? 'полутона' : 'полутонов';
}
const shiftText = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} ${plural(n)}`;
const keyLong = k => U.keyTitle(k.root, k.scale).long;
function fill(text, ctx) {
  return String(text).replace(/\{(\w+)\}/g, (_, k) => (ctx[k] ?? `{${k}}`));
}
function verdictOf(r) {
  if (r.part === 'drums') return 'okDrums';
  if (r.verdict === 'listen' && r.homeDiff) return 'listenHome';
  if (r.verdict === 'shift' && r.after < 7) return 'shiftHalf';
  return r.verdict;
}

/* ---------- клавиатура: общие / чужие / нет в лупе ---------- */
function compareMarks(project, loop) {
  const f = K.foreignNotes(project, loop), marks = {};
  const role = pc => (f.shared.includes(pc) ? 'sh' : f.foreign.includes(pc) ? 'fo' : f.missing.includes(pc) ? 'mi' : '');
  for (let m = 0; m < 128; m++) {
    const pc = M.mod12(m), cls = role(pc);
    if (cls) marks[m] = { cls, badge: pc === M.mod12(project.root) ? '★' : '' };
  }
  return marks;
}
function keysCompare(project, loop, title) {
  return `<div class="lp-keys"><h4>${U.esc(title)}</h4>
    ${D.minilab({ from: LOW, marks: compareMarks(project, loop) })}
    ${D.legend([['sh', 'общие — звучат вместе'], ['fo', 'чужие — будут фальшивить'], ['mi', 'есть только у тебя']])}
  </div>`;
}

/* ---------- выбор ---------- */
function rootChips() {
  return Array.from({ length: 12 }, (_, pc) => {
    const nm = M.SHARP[pc] === M.FLAT[pc] ? M.SHARP[pc] : `${M.SHARP[pc]}/${M.FLAT[pc]}`;
    return `<button class="chip sm ${pc === st.root ? 'on' : ''}" data-lroot="${pc}">${U.esc(M.pretty(nm))}</button>`;
  }).join('');
}
function picks() {
  const sc = ['minor', 'major'].map(id => `<button class="chip sm ${id === st.scale ? 'on' : ''}" data-lscale="${id}">${M.SCALES[id].name} <small>${id === 'minor' ? 'm, min' : 'maj'}</small></button>`).join('');
  const types = KEY_RULES.loopTypes.map(t => `<button class="chip ${t.id === st.type ? 'on' : ''}" data-ltype="${t.id}">${U.esc(t.name)}${t.hint ? ` <small>${U.esc(t.hint)}</small>` : ''}</button>`).join('');
  const kind = `<button class="chip sm ${!st.midi ? 'on' : ''}" data-lmidi="0">Аудио (.wav)</button><button class="chip sm ${st.midi ? 'on' : ''}" data-lmidi="1">MIDI (.mid)</button>`;
  return `<div class="lp-picks">
    <div class="lp-q"><b>1. Тональность лупа</b> <span class="muted small">как написано в названии файла: «Am», «F#min», «C maj»</span><div class="chips">${rootChips()}</div><div class="chips">${sc}</div></div>
    <div class="lp-q"><b>2. Что в лупе</b><div class="chips">${types}</div></div>
    <div class="lp-q"><b>3. Файл</b><div class="chips">${kind}</div></div>
  </div>`;
}

/* ---------- результат ---------- */
function steps(r, project) {
  if (r.part === 'drums' || r.shift === 0) return '';
  const n = MP.keybar.names(project);
  const ctx = { n: shiftText(r.shift), abs: Math.abs(r.shift), dir: r.shift > 0 ? '↑' : '↓', root: n.root, fifth: n.fifth, scale: n.scale };
  /* удар с нотой лежит в Drum Rack / Simpler — там подстройка через Tuner и Transpose */
  const hit = r.part === 'hit' && !st.midi;
  const list = hit ? KEY_RULES.parts.find(p => p.id === 'kick').steps : st.midi ? KEY_RULES.steps.midi : KEY_RULES.steps.audio;
  const title = hit ? 'Как подстроить в Ableton' : `Как сдвинуть в Ableton ${st.midi ? '(MIDI-клип)' : '(аудиоклип)'}`;
  return `<div class="lp-how"><h4>${title}</h4>
    <ol class="pp-steps">${list.map(s => `<li><b>${U.esc(fill(s.do, ctx))}</b><span>👀 ${U.esc(fill(s.see, ctx))}</span></li>`).join('')}</ol></div>`;
}
function result() {
  const project = U.state.key, loop = { root: st.root, scale: st.scale };
  const r = K.partFit(st.type, loop, project, { midi: st.midi });
  const v = KEY_RULES.verdicts[verdictOf(r)], n = MP.keybar.names(project);
  const rest = 7 - (r.after ?? 7), left = rest === 1 ? '1 нота' : `${rest} ноты`;
  const ctx = { n: shiftText(r.shift), loop: keyLong(loop), key: keyLong(project), root: n.root, fifth: n.fifth, left };
  const quality = r.quality && r.shift !== 0 && !st.midi ? `<p class="muted small">${U.esc(KEY_RULES.quality[r.quality])}</p>` : '';
  const after = r.shift !== 0 && r.part !== 'drums' && r.part !== 'hit'
    ? keysCompare(project, { root: M.mod12(loop.root + r.shift), scale: loop.scale }, `После сдвига на ${shiftText(r.shift)}`) : '';
  return `<div class="lp-verdict v-${U.esc(r.verdict)}">
      <span class="big">${v.icon}</span>
      <div><h3>${U.esc(fill(v.title, ctx))}</h3><p>${U.esc(fill(v.text, ctx))}</p>${quality}</div>
    </div>
    <p class="muted small">Луп в <b>${U.esc(keyLong(loop))}</b> → твой трек в <b>${U.esc(keyLong(project))}</b>. Общих клавиш: ${r.shared} из 7.</p>
    ${r.part === 'drums' ? '' : keysCompare(project, loop, 'Сейчас: клавиши лупа и твои')}
    ${after}
    ${steps(r, project)}`;
}
function render() {
  if (!el) return;
  el.innerHTML = `<div class="lp">
    <p class="lead">Нашёл луп или MIDI в паке? Три ответа — и видно: брать как есть, сдвинуть или искать другой.</p>
    ${picks()}
    <div class="lp-res">${result()}</div>
    <details class="lp-more"><summary>Ещё случаи</summary>
      <ul>${KEY_RULES.more.map(([h, t]) => `<li><b>${U.esc(h)}</b> ${U.esc(t)}</li>`).join('')}</ul></details>
  </div>`;
}
function onClick(e) {
  const r = e.target.closest('[data-lroot]'), s = e.target.closest('[data-lscale]'), t = e.target.closest('[data-ltype]');
  const md = e.target.closest('[data-lmidi]'), k = e.target.closest('[data-m]');
  if (k) { U.sound(S => S.play([{ midi: Number(k.dataset.m), at: 0, dur: 0.6, vel: 0.8 }])); return; }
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
