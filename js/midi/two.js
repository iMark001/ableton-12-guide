/* «Два трека» (шаг 3): тональность второго трека → подходят / сдвинь на N / сводите на барабанах.
   Под «Подробнее»: клавиатура (жёлтые = общие, красные = чужие) и правило «удобный для DJ трек». */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore;
const STORE = 'abl-two';
let el = null, unsub = null;
const B = () => MP.keybar;

function load() {
  try {
    const v = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (v && Number.isInteger(v.root) && v.root >= 0 && v.root < 12 && ['major', 'minor'].includes(v.scale)) return v;
  } catch (_) { /* без памяти */ }
  return { root: 4, scale: 'minor' };
}
const st = load();

function render() {
  if (!el) return;
  const mine = U.state.key, other = { root: st.root, scale: st.scale };
  const fit = K.mixFit(mine, other), T = KEY_RULES.two, v = T[fit.level], f = K.foreignNotes(mine, other);
  const ctx = { n: B().shiftText(fit.shift) };
  const roots = Array.from({ length: 12 }, (_, pc) => {
    const nm = M.SHARP[pc] === M.FLAT[pc] ? M.SHARP[pc] : `${M.SHARP[pc]}/${M.FLAT[pc]}`;
    return `<button class="chip sm ${pc === st.root ? 'on' : ''}" data-troot="${pc}">${U.esc(M.pretty(nm))}</button>`;
  }).join('');
  const sc = ['minor', 'major'].map(id => `<button class="chip sm ${id === st.scale ? 'on' : ''}" data-tscale="${id}">${M.SCALES[id].name}</button>`).join('');
  el.innerHTML = `<section class="step s3">
    <h2><span class="stepn">3</span>Второй трек в какой тональности?</h2>
    <div class="lp-picks"><div class="lp-q"><div class="chips">${roots}</div><div class="chips">${sc}</div></div></div>
    ${B().answer({
      icon: v.icon, say: B().fill(v.title, ctx), sub: U.esc(B().fill(v.text, ctx)),
      more: `<h4>Почему: клавиши трека в ${U.esc(B().keyLong(other))}</h4>
        ${B().twoColor({ from: B().LOW, pcs: f.shared, bad: f.foreign, star: M.mod12(mine.root) })}
        <p class="muted small">Жёлтые — общие с твоим треком, красные — чужие. Совпадает ${fit.shared} из 7.</p>
        <ul class="pp-rule">${T.more.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>`,
    })}
  </section>`;
}
function onClick(e) {
  const r = e.target.closest('[data-troot]'), s = e.target.closest('[data-tscale]'), k = e.target.closest('[data-m]');
  if (k) { B().playNote(k.dataset.m); return; }
  if (r) st.root = Number(r.dataset.troot);
  else if (s) st.scale = s.dataset.tscale;
  else return;
  try { sessionStorage.setItem(STORE, JSON.stringify(st)); } catch (_) { /* без памяти */ }
  render();
}

MP.tabs.two = {
  title: 'Два трека',
  render(host) { el = host; host.addEventListener('click', onClick); unsub = U.onKey(render); render(); },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
