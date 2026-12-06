/* «Ноты и тональность», шаг 1: тональность трека как в Ableton (Root Note + Scale).
   Работает, только если на странице есть #keybar. Тональность общая для всех вкладок (U.state.key).
   Здесь же общие куски для ответов шага 3: имена нот, «жёлтые = жми», карточка ответа. */
(function () {
'use strict';
const host = document.getElementById('keybar');
const M = window.MusicCore, K = window.KeyCore, D = window.KeysDraw, U = window.MidiPage.ui;
const MAIN_SCALES = ['minor', 'major'];
const MORE_SCALES = ['dorian', 'phrygian', 'lydian', 'mixolydian', 'harmonicMinor', 'melodicMinor', 'phrygianDominant', 'locrian'];
const LOW = KEY_RULES.minilab.low;

/* ---------- общие помощники для вкладок ---------- */
function names(key) {
  const k = K.keyNotes(key), sp = M.spellScale(key.root, key.scale);
  const fifthIdx = k.pcs.indexOf(k.fifth);
  return { root: M.pretty(sp.root), fifth: fifthIdx >= 0 ? M.pretty(sp.notes[fifthIdx]) : M.pretty(M.noteName(k.fifth)), scale: M.SCALES[key.scale].name };
}
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  return b === 1 ? one : b >= 2 && b <= 4 ? few : many;
}
const shiftText = n => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} ${plural(n, 'полутон', 'полутона', 'полутонов')}`;
const fill = (text, ctx) => String(text).replace(/\{(\w+)\}/g, (_, k) => (ctx[k] ?? `{${k}}`));
const keyLong = k => U.keyTitle(k.root, k.scale).long;
/* Клавиатура в два цвета: жёлтые = жми (pcs), красные = чужие (bad), ★ на главной ноте */
function twoColor({ from, pcs = [], bad = [], star, badges = {} }) {
  const on = new Set(pcs.map(M.mod12)), off = new Set(bad.map(M.mod12)), marks = {};
  for (let m = from; m < from + D.KEYS; m++) {
    const pc = M.mod12(m);
    const cls = on.has(pc) ? 'on' : off.has(pc) ? 'fo' : '';
    const badge = pc === star ? '★' : badges[pc] || '';
    if (cls || badge) marks[m] = { cls, badge };
  }
  const sp = M.spellScale(U.state.key.root, U.state.key.scale);
  return D.minilab({ from, marks, spell: Object.fromEntries(sp.pcs.map((pc, i) => [pc, sp.notes[i]])) });
}
/* Карточка ответа шага 3: иконка, крупная строка, одна строка «как», «подробнее» */
function answer({ icon = '', say, sub = '', keys = '', btns = '', more = '' }) {
  return `<div class="ans">
    <div class="ans-say">${icon ? `<span class="ans-ic">${icon}</span>` : ''}<h3>${U.esc(say)}</h3></div>
    ${sub ? `<p class="ans-sub">${sub}</p>` : ''}
    ${keys}
    ${btns ? `<div class="row-btns">${btns}</div>` : ''}
    ${more ? `<details class="ans-more"><summary>Подробнее</summary>${more}</details>` : ''}
  </div>`;
}
const stepsList = (list, ctx) => `<ol class="pp-steps">${list.map(s => `<li><b>${U.esc(fill(s.do, ctx))}</b><span>👀 ${U.esc(fill(s.see, ctx))}</span></li>`).join('')}</ol>`;
const octLine = oct => `На MiniLab: <b>${U.esc(D.octHint(oct))}</b>`;
const playNote = m => U.sound(S => S.play([{ midi: Number(m), at: 0, dur: 0.6, vel: 0.8 }]));

window.MidiPage.keybar = { names, shiftText, fill, keyLong, twoColor, answer, stepsList, octLine, playNote, LOW };

/* ---------- шаг 1: тональность ---------- */
if (!host) return;
function scaleChips(list, cur) {
  return list.map(id => `<button class="chip sm ${id === cur ? 'on' : ''}" data-scale="${id}" title="${U.esc(M.SCALES[id].mood)}">${U.esc(M.SCALES[id].name)} <small>${U.esc(M.SCALES[id].ru)}</small></button>`).join('');
}
function render() {
  const key = U.state.key, n = names(key);
  const picker = U.keyPicker({ root: key.root, scale: key.scale, scales: [] }).replace('<div class="chips"></div>', '');
  host.innerHTML = `<section class="step s1">
    <h2><span class="stepn">${U.esc(host.dataset.step || '1')}</span>Тональность трека</h2>
    ${picker}
    <div class="chips">${scaleChips(MAIN_SCALES, key.scale)}</div>
    <details class="kb-more" ${MORE_SCALES.includes(key.scale) ? 'open' : ''}><summary>ещё лады</summary><div class="chips">${scaleChips(MORE_SCALES, key.scale)}</div></details>
    <p class="s1-line">Как в Ableton: Scale → Root Note <b>${U.esc(n.root)}</b>, Scale <b>${U.esc(n.scale)}</b>. ★ — главная нота трека: <b>${U.esc(n.root)}</b>.</p>
  </section>`;
}
U.bindKeyPicker(host, [...MAIN_SCALES, ...MORE_SCALES]);
U.onKey(render);
render();
})();
