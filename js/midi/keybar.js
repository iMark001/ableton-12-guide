/* Шапка страницы «Ноты и тональность»: тональность как в Ableton (Root Note + Scale),
   25 клавиш MiniLab 3 с ★ главной и +7, нота саба в герцах, Oct − / Oct +.
   Работает, только если на странице есть #keybar. Тональность общая для всех вкладок (U.state.key). */
(function () {
'use strict';
const host = document.getElementById('keybar');
if (!host) return;
const M = window.MusicCore, K = window.KeyCore, D = window.KeysDraw, U = window.MidiPage.ui;
const MAIN_SCALES = ['minor', 'major'];
const MORE_SCALES = ['dorian', 'phrygian', 'lydian', 'mixolydian', 'harmonicMinor', 'melodicMinor', 'phrygianDominant', 'locrian'];
const LOW = KEY_RULES.minilab.low;
let oct = 0;

/* Разметка клавиш тональности: ★ главная, +7, остальные свои; используют и вкладки */
function keyMarks(key, extra = {}) {
  const k = K.keyNotes(key), set = new Set(k.pcs), marks = {};
  for (let m = 0; m < 128; m++) {
    const pc = M.mod12(m);
    if (pc === k.root) marks[m] = { cls: 'rt', badge: '★' };
    else if (pc === k.fifth && set.has(pc)) marks[m] = { cls: 'fi', badge: '+7' };
    else if (set.has(pc)) marks[m] = { cls: 'sc' };
  }
  return { ...marks, ...extra };
}
function names(key) {
  const k = K.keyNotes(key), sp = M.spellScale(key.root, key.scale);
  const fifthIdx = k.pcs.indexOf(k.fifth);
  return { root: M.pretty(sp.root), fifth: fifthIdx >= 0 ? M.pretty(sp.notes[fifthIdx]) : M.pretty(M.noteName(k.fifth)), scale: M.SCALES[key.scale].name };
}

function scaleChips(list, cur) {
  return list.map(id => `<button class="chip sm ${id === cur ? 'on' : ''}" data-scale="${id}" title="${U.esc(M.SCALES[id].mood)}">${U.esc(M.SCALES[id].name)} <small>${U.esc(M.SCALES[id].ru)}</small></button>`).join('');
}
function render() {
  const key = U.state.key, kt = U.keyTitle(key.root, key.scale), n = names(key), sub = K.subNote(key.root);
  const from = LOW + 12 * oct;
  const picker = U.keyPicker({ root: key.root, scale: key.scale, scales: [] }).replace('<div class="chips"></div>', '');
  host.innerHTML = `<section class="keybar">
    <div class="kb-head">
      <div class="kb-title">
        <span class="eyebrow"><i></i>Моя тональность</span>
        <h2>${U.esc(kt.long)}</h2>
        <p>В Ableton: Scale в клипе или в Control Bar → Root Note <b>${U.esc(n.root)}</b>, Scale <b>${U.esc(n.scale)}</b></p>
        <p>Низ трека (саб): <b>${U.esc(M.pretty(sub.name))} = ${sub.hz.toFixed(1).replace('.', ',')} Гц</b> · ★ главная <b>${U.esc(n.root)}</b> · +7 <b>${U.esc(n.fifth)}</b></p>
      </div>
      <div class="kb-pick">
        ${picker}
        <div class="chips">${scaleChips(MAIN_SCALES, key.scale)}</div>
        <details class="kb-more" ${MORE_SCALES.includes(key.scale) ? 'open' : ''}><summary>ещё лады</summary><div class="chips">${scaleChips(MORE_SCALES, key.scale)}</div></details>
      </div>
    </div>
    <div class="kb-keys">
      <div class="kb-oct">
        <button class="chip sm" data-oct="-1" aria-label="Октава ниже">Oct −</button>
        <span>MiniLab: <b>${U.esc(D.octHint(oct))}</b> · клавиши ${U.esc(D.windowText(from))}</span>
        <button class="chip sm" data-oct="1" aria-label="Октава выше">Oct +</button>
      </div>
      ${D.minilab({ from, marks: keyMarks(key) })}
      ${D.legend([['rt', `★ главная (${n.root})`], ['fi', `+7 (${n.fifth})`], ['sc', 'твои клавиши'], ['', 'не из тональности']])}
      <p class="kb-note">Нижняя клавиша MiniLab при Oct 0 — ${U.esc(D.windowText(LOW).split('…')[0])}? Проверь во вкладке «Проверка» на странице MiniLab 3 и скажи, если иначе.</p>
    </div>
  </section>`;
}
host.addEventListener('click', e => {
  const o = e.target.closest('[data-oct]'), k = e.target.closest('[data-m]');
  if (o) { oct = Math.max(-4, Math.min(4, oct + Number(o.dataset.oct))); render(); return; }
  if (k) U.sound(S => S.play([{ midi: Number(k.dataset.m), at: 0, dur: 0.6, vel: 0.8 }]));
});
U.bindKeyPicker(host, [...MAIN_SCALES, ...MORE_SCALES]);
U.onKey(render);
render();

window.MidiPage.keybar = { keyMarks, names };
})();
