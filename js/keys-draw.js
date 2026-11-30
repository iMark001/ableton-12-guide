/* Клавиатура как у Arturia MiniLab 3: 25 клавиш (две октавы от C + верхняя C),
   на каждой клавише — нота в обозначениях Ableton (MIDI 60 = C3).
   marks: { midi: { cls, badge } }, cls: rt ★ главная · fi +7 · sc своя · sf безопасная ·
   sh общая · fo чужая · mi нет в лупе · pt нота-подход. Клик по клавише — data-m с MIDI-нотой. */
(function () {
'use strict';
const M = window.MusicCore;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IS_BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const KEYS = 25, WW = 30, WH = 124, BW = 19, BH = 76;

/* spell: { pc: 'Bb' } — как подписывать ноты тональности (как в Live со Scale), остальные — с диезом */
function keyLabel(midi, x, y, cls, spell) {
  return `<text class="kn ${cls}" x="${x}" y="${y}">${esc(M.pretty(M.midiName(midi, spell && spell[M.mod12(midi)])))}</text>`;
}
function badge(mk, x, y) {
  return mk && mk.badge ? `<text class="kb" x="${x}" y="${y}">${esc(mk.badge)}</text>` : '';
}
function minilab({ from = 48, marks = {}, cls = '', label = 'Клавиатура MiniLab 3', spell = null } = {}) {
  const whites = [], blacks = [];
  let x = 0;
  for (let m = from; m < from + KEYS; m++) {
    const mk = marks[m], kc = mk ? mk.cls : '';
    if (!IS_BLACK[M.mod12(m)]) {
      whites.push(`<g class="mk w ${esc(kc)}" data-m="${m}"><rect x="${x}" y="0" width="${WW - 2}" height="${WH}" rx="5"/>
        ${badge(mk, x + WW / 2 - 1, WH - 30)}${keyLabel(m, x + WW / 2 - 1, WH - 10, 'w', spell)}</g>`);
      x += WW;
    } else {
      const bx = x - BW / 2 - 1;
      blacks.push(`<g class="mk b ${esc(kc)}" data-m="${m}"><rect x="${bx}" y="0" width="${BW}" height="${BH}" rx="3"/>
        ${badge(mk, bx + BW / 2, BH - 24)}${keyLabel(m, bx + BW / 2, BH - 8, 'b', spell)}</g>`);
    }
  }
  return `<svg class="mlk ${esc(cls)}" viewBox="-1 -1 ${x + 1} ${WH + 2}" role="img" aria-label="${esc(label)}">${whites.join('')}${blacks.join('')}</svg>`;
}

/* Подсказка, как сдвинуть MiniLab: «Oct − 2 раза» */
function octHint(oct) {
  if (!oct) return 'Oct 0 — как после включения';
  const n = Math.abs(oct), times = n === 1 ? 'раз' : n < 5 ? 'раза' : 'раз';
  return `${oct < 0 ? 'Oct −' : 'Oct +'} ${n} ${times}`;
}
const windowText = from => `${M.pretty(M.midiName(from))}…${M.pretty(M.midiName(from + KEYS - 1))}`;

/* Легенда цветов: [[cls, подпись], …] */
const legend = items => `<div class="mlk-legend">${items.map(([c, t]) => `<span><i class="sw ${esc(c)}"></i>${esc(t)}</span>`).join('')}</div>`;

window.KeysDraw = { minilab, octHint, windowText, legend, KEYS };
})();
