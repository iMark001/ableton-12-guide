/* Сетка «как в Live со Scale и Fold»: строки — только ноты тональности (подход Ableton Learning Music
   и кнопки Fold в Live 12), строки главной ноты подсвечены, клик по клетке ставит/убирает ноту.
   notes: [[midi, start16, len16, flags]]. Рисует SVG, состояние хранит вызывающий код. */
(function () {
'use strict';
const M = window.MusicCore;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BASE_LABEL_W = 46, MIN_ROWS = 8, MAX_ROWS = 16;

/* строки сетки: ноты тональности между lo и hi (сверху вниз, как в Live) */
function rowsFor(key, lo, hi) {
  const set = new Set(M.scalePcs(key.root, key.scale));
  const rows = [];
  for (let m = hi; m >= lo; m--) if (set.has(M.mod12(m))) rows.push(m);
  return rows;
}
/* диапазон под ноты: не меньше октавы, не больше MAX_ROWS строк */
function rangeFor(key, notes, reg) {
  const ps = notes.map(n => n[0]);
  let lo = ps.length ? Math.min(...ps) : reg[0], hi = ps.length ? Math.max(...ps) : reg[0] + 12;
  lo -= 2; hi += 2;
  while (rowsFor(key, lo, hi).length < MIN_ROWS) { lo -= 1; hi += 1; }
  while (rowsFor(key, lo, hi).length > MAX_ROWS && hi - lo > 12) hi -= 1;
  return { lo, hi };
}
/* key — какие строки показать (Scale в Live), home — главная нота трека (★), по умолчанию key.root */
/* degrees: номер строки 1–7 от главной ноты (по нему видно аккорд «через одну»: 1, 3, 5) */
/* hint: MIDI-ноты строк, которые надо нажать (строка мигает) */
/* allRows: все 12 строк (как в Live без Fold), строки тональности светлее, ноты вне тональности — красные */
/* plain: все 12 строк без подсветки тональности (урок «Ноты») */
function grid({ key, home = key.root, notes, steps, lo, hi, cellW = 26, rowH = 22, degrees = false, hint = [], allRows = false, plain = false }) {
  const LABEL_W = degrees ? 64 : BASE_LABEL_W;
  const scale = plain ? Array.from({ length: 12 }, (_, i) => i) : M.scalePcs(key.root, key.scale), root = plain ? -1 : M.mod12(home);
  const rows = allRows || plain ? Array.from({ length: hi - lo + 1 }, (_, i) => hi - i) : rowsFor(key, lo, hi);
  /* подписи как в Live со Scale: ноты тональности с её знаками (B♭, а не A♯) */
  const sp = M.spellScale(key.root, key.scale), spelled = new Map(sp.pcs.map((pc, i) => [pc, sp.notes[i]]));
  const label = m => M.pretty(M.midiName(m, spelled.get(M.mod12(m))));
  const W = LABEL_W + steps * cellW, H = rows.length * rowH;
  const rowIdx = new Map(rows.map((m, i) => [m, i]));
  const out = [];
  rows.forEach((m, i) => {
    const y = i * rowH, home = M.mod12(m) === root, oc = allRows && !scale.includes(M.mod12(m)) ? 'out' : plain && [1, 3, 6, 8, 10].includes(M.mod12(m)) ? 'bk' : '';
    out.push(`<rect class="g-row ${oc} ${home ? 'home' : ''} ${hint.includes(m) ? 'hint' : ''}" x="${LABEL_W}" y="${y}" width="${steps * cellW}" height="${rowH}"/>`);
    out.push(`<rect class="g-key ${oc} ${home ? 'home' : ''}" x="0" y="${y}" width="${LABEL_W - 3}" height="${rowH - 1}" rx="3" data-m="${m}"/>`);
    const deg = degrees ? `${scale.indexOf(M.mod12(m)) + 1} · ` : '';
    out.push(`<text class="g-lab" x="${LABEL_W / 2 - 1}" y="${y + rowH / 2 + 4}">${deg}${home ? '★ ' : ''}${esc(label(m))}</text>`);
    for (let s = 0; s < steps; s++) out.push(`<rect class="g-cell" x="${LABEL_W + s * cellW}" y="${y}" width="${cellW}" height="${rowH}" data-cell="${m},${s}"/>`);
  });
  for (let s = 0; s <= steps; s++) {
    const x = LABEL_W + s * cellW;
    out.push(`<line class="${s % 16 === 0 ? 'g-bar' : s % 4 === 0 ? 'g-beat' : 'g-step'}" x1="${x}" y1="0" x2="${x}" y2="${H}"/>`);
  }
  for (const [m, start, len, flags = ''] of notes) {
    if (!rowIdx.has(m) || start >= steps) continue;
    const y = rowIdx.get(m) * rowH, x = LABEL_W + start * cellW, w = Math.max(6, Math.min(len, steps - start) * cellW - 2);
    const bad = allRows && !scale.includes(M.mod12(m)) ? 'bad' : '';
    out.push(`<rect class="g-note ${bad} ${M.mod12(m) === root ? 'home' : ''} ${flags.includes('g') ? 'ghost' : ''}" x="${x + 1}" y="${y + 2}" width="${w}" height="${rowH - 4}" rx="4"/>`);
    if (w >= 18) out.push(`<text class="g-nn" x="${x + 5}" y="${y + rowH / 2 + 4}">${esc(label(m))}</text>`);
  }
  out.push(`<line class="g-ph" data-x0="${LABEL_W}" x1="${LABEL_W}" y1="0" x2="${LABEL_W}" y2="${H}"/>`);
  return `<div class="g-wrap"><svg class="sgrid" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Сетка нот тональности">${out.join('')}</svg></div>`;
}
/* поставить или убрать ноту в клетке (новая нота — длиной len шестнадцатых) */
function toggle(notes, m, s, len = 1) {
  const hit = notes.findIndex(n => n[0] === m && s >= n[1] && s < n[1] + n[2]);
  return hit >= 0 ? notes.filter((_, i) => i !== hit) : [...notes, [m, s, len, '']].sort((a, b) => a[1] - b[1]);
}
/* бегущая линия по сетке */
function playhead(host, steps, sec) {
  const svg = host && host.querySelector('svg.sgrid'), line = svg && svg.querySelector('.g-ph');
  if (!line) return;
  const LABEL_W = Number(line.dataset.x0), W = svg.viewBox.baseVal.width, t0 = performance.now(), dur = steps * sec * 1000;
  line.classList.add('on');
  (function frame(now) {
    const k = Math.min(1, (now - t0) / dur), x = LABEL_W + k * (W - LABEL_W);
    line.setAttribute('x1', x); line.setAttribute('x2', x);
    if (k < 1 && line.isConnected) requestAnimationFrame(frame); else line.classList.remove('on');
  })(t0);
}

window.ScaleGrid = { grid, rowsFor, rangeFor, toggle, playhead };
})();
