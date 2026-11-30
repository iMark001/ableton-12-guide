/* Пиано-ролл для «Ноты по жанрам» — как на странице-образце Note Examples: слева клавиши с именами нот
   (как в Live, C3 — середина), сверху номера тактов, строки тональности светлее, 1 клетка = 1/16.
   Цвет — голос (оранжевый — основной, синий — бас/второй, зелёный — третий), фиолетовый — нота не из тональности;
   обводка — акцент, бледная — тихая нота, хвост — слайд. notes: [[midi, start16, len16, flags, voice]]. */
(function () {
'use strict';
const M = window.MusicCore;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY_W = 50, RULER_H = 18, BLACK = [1, 3, 6, 8, 10];

function roll({ notes, bars, key }) {
  const steps = bars * 16, ps = notes.map(n => n[0]);
  const lo = Math.min(...ps) - 1, hi = Math.max(...ps) + 1, count = hi - lo + 1;
  const rowH = count <= 20 ? 16 : count <= 44 ? 13 : 11, cellW = Math.max(8, Math.min(26, Math.floor(1000 / steps)));
  const W = KEY_W + steps * cellW, H = RULER_H + count * rowH;
  const sc = new Set(M.scalePcs(key.root, key.scale)), root = M.mod12(key.root);
  const sp = M.spellScale(key.root, key.scale), spelled = new Map(sp.pcs.map((pc, i) => [pc, sp.notes[i]]));
  const name = m => M.pretty(M.midiName(m, spelled.get(M.mod12(m))));
  const yOf = m => RULER_H + (hi - m) * rowH, out = [];
  for (let m = hi; m >= lo; m--) {
    const pc = M.mod12(m), y = yOf(m), black = BLACK.includes(pc);
    out.push(`<rect class="x-row ${sc.has(pc) ? 'sc' : ''} ${pc === root ? 'rt' : ''}" x="${KEY_W}" y="${y}" width="${steps * cellW}" height="${rowH}"/>`);
    out.push(`<rect class="x-key ${black ? 'bk' : 'wk'} ${pc === root ? 'rt' : ''}" x="0" y="${y}" width="${KEY_W - 2}" height="${rowH - 0.5}" data-m="${m}"/>`);
    if (rowH >= 10) out.push(`<text class="x-lab ${black ? 'bk' : ''}" x="${KEY_W - 6}" y="${y + rowH - 3}">${esc(name(m))}</text>`);
  }
  for (let s = 0; s <= steps; s++) {
    const x = KEY_W + s * cellW;
    out.push(`<line class="${s % 16 === 0 ? 'x-bar' : s % 4 === 0 ? 'x-beat' : 'x-step'}" x1="${x}" y1="${RULER_H}" x2="${x}" y2="${H}"/>`);
    if (s % 16 === 0 && s < steps) out.push(`<text class="x-num" x="${x + 4}" y="13">${s / 16 + 1}</text>`);
  }
  for (const [m, start, len, flags = '', voice = 1] of notes) {
    const x = KEY_W + start * cellW + 1, y = yOf(m) + 1, w = Math.max(4, len * cellW - 2);
    const cls = [`v${Math.min(voice, 3)}`, sc.has(M.mod12(m)) ? '' : 'out', flags.includes('a') ? 'acc' : '', flags.includes('g') ? 'gh' : ''].join(' ');
    out.push(`<rect class="x-note ${cls}" x="${x}" y="${y}" width="${w}" height="${rowH - 2}" rx="2"><title>${esc(name(m))}</title></rect>`);
    if (flags.includes('s')) out.push(`<rect class="x-slide ${cls}" x="${x + w}" y="${y + rowH / 2 - 2}" width="${Math.min(cellW, 8)}" height="2"/>`);
    if (w >= 16 && rowH >= 12) out.push(`<text class="x-nn" x="${x + 3}" y="${y + rowH - 5}">${esc(name(m))}</text>`);
  }
  out.push(`<line class="g-ph" data-x0="${KEY_W}" x1="${KEY_W}" y1="${RULER_H}" x2="${KEY_W}" y2="${H}"/>`);
  return `<div class="g-wrap"><svg class="sgrid exr" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Пиано-ролл">${out.join('')}</svg></div>`;
}

window.ExRoll = { roll };
})();
