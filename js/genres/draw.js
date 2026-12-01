/* Страница «Жанры»: отрисовка разделов в порядке страниц жанров ableton.onefootstep.us —
   звучание, элементы («Загрузи / Поставь / Должен услышать»), сетки барабанов, аранжировка, сведение, ошибки.
   Только разметка из данных (data/genres/*.js), всё текстовое — через esc. */
(function () {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IS_TEST = /\/test_[^/]*$/.test(location.pathname);
const DEVICES_PAGE = IS_TEST ? 'test_view.html' : 'devices.html';
const byName = new Map(CATALOG.map(d => [d.name.toLowerCase(), d]));
const VEL = { X: 120, x: 90, g: 45, r: 75, '.': 0 };

/* ---------- звучание ---------- */
function signature(sub) {
  const note = sub.assembled ? `<p class="gen-note">Отдельной страницы этого жанра у источника нет — собрано из близких жанров. Числа — стартовые точки, доводи на слух.</p>` : '';
  return `<p class="gen-lead">${esc(sub.summary)}</p>${note}
    <dl class="gen-sig">${sub.sig.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
}

/* ---------- элементы: «Загрузи / Поставь / Должен услышать» ---------- */
function deviceChip(name) {
  const d = byName.get(name.toLowerCase());
  return d ? `<a class="gen-dev" href="${DEVICES_PAGE}#d-${esc(d.id)}">${esc(d.name)}</a>` : `<span class="gen-dev">${esc(name)}</span>`;
}
function element(e, i) {
  return `<article class="gen-el">
    <h3><span class="gen-n">${i + 1}</span>${esc(e.title)}</h3>
    <dl class="gen-qs">
      <div><dt>Загрузи</dt><dd>${e.load.map(deviceChip).join('')}</dd></div>
      <div><dt>Поставь</dt><dd><ul>${e.set.map(s => `<li>${esc(s)}</li>`).join('')}</ul></dd></div>
      <div class="hear"><dt>Должен услышать</dt><dd>${esc(e.hear)}</dd></div>
    </dl>
  </article>`;
}

/* ---------- барабаны: сетка как на сайте (X — громко, x — обычно, g — тихо, r — дробь) ---------- */
function drumGrid(d, i) {
  const rows = d.rows.map(r => `<div class="gd-row"><span class="gd-name">${esc(r.name)}</span><div class="gd-cells" style="--n:${d.steps}">${
    [...r.pattern].map((c, k) => `<i class="gd-c ${c === '.' ? '' : `v-${c}`} ${k % 4 === 0 ? 'beat' : ''} ${k % 16 === 0 ? 'bar' : ''}"></i>`).join('')}</div></div>`).join('');
  return `<figure class="gen-drum"><div class="gd-grid">${rows}</div><figcaption>${esc(d.cap)}</figcaption><div class="gd-player" data-drum="${i}"></div></figure>`;
}
/* сетка → пример для плеера уроков (TutGroove): A — ровно, B — свинг жанра */
function drumDemo(d, sub) {
  const swing = sub.swing > 50 ? (sub.swing - 50) / 50 : 0;
  const tracks = sw => d.rows.map(r => ({ sound: r.sound, steps: [...r.pattern].map(c => VEL[c] ?? 0), swing: r.sound === 'kick' || r.sound === 'bass' ? 0 : sw }));
  return { bpm: sub.bpmMain, bars: d.steps / 16, keepKick: true,
    a: { label: 'ровно', tracks: tracks(0) }, b: { label: swing ? `свинг ${sub.swing} %` : 'как в жанре', tracks: tracks(swing) } };
}

/* ---------- аранжировка: разделы сверху, дорожки по партиям ---------- */
const SEC_COLORS = ['#ffc93c', '#ff8a1f', '#a78bfa', '#22d3ee', '#34d399', '#f472b6', '#facc15', '#60a5fa'];
function arrangement(a, bpm) {
  const LW = 110, W = 900, rowH = 24, top = 46, barW = (W - LW) / a.bars, H = top + a.lanes.length * rowH + 6;
  const x = b => LW + b * barW, out = [];
  a.sections.forEach(([name, from, to], i) => {
    out.push(`<rect class="ga-sec" x="${x(from)}" y="0" width="${(to - from) * barW - 1}" height="22" rx="4" style="fill:${SEC_COLORS[i % SEC_COLORS.length]}"/>`);
    if ((to - from) * barW > 40) out.push(`<text class="ga-sect" x="${x(from) + 5}" y="15">${esc(name)}</text>`);
  });
  const step = a.bars > 128 ? 32 : 16;
  for (let b = 0; b <= a.bars; b += step) {
    out.push(`<text class="ga-bar" x="${x(b) + 2}" y="38">${b}</text><line class="ga-grid" x1="${x(b)}" y1="26" x2="${x(b)}" y2="${H}"/>`);
  }
  a.lanes.forEach(([name, blocks], i) => {
    const y = top + i * rowH;
    out.push(`<text class="ga-lane" x="${LW - 8}" y="${y + 16}">${esc(name)}</text><rect class="ga-track" x="${LW}" y="${y + 2}" width="${W - LW}" height="${rowH - 4}" rx="4"/>`);
    blocks.forEach(([from, to, label]) => {
      const w = (to - from) * barW - 1;
      out.push(`<rect class="ga-blk ${label ? 'lab' : ''}" x="${x(from)}" y="${y + 3}" width="${w}" height="${rowH - 6}" rx="4"><title>${esc(name)}: такты ${from}–${to}${label ? ` (${esc(label)})` : ''}</title></rect>`);
      if (label && w > label.length * 5.5) out.push(`<text class="ga-blkt" x="${x(from) + 4}" y="${y + 16}">${esc(label)}</text>`);
    });
  });
  const minutes = a.bars * 4 / bpm, mm = Math.floor(minutes), ss = Math.round((minutes - mm) * 60);
  return `<div class="ga-wrap"><svg class="ga" viewBox="0 0 ${W} ${H}" role="img" aria-label="Аранжировка по тактам">${out.join('')}</svg></div>
    <p class="gen-cap">${a.bars} тактов ≈ ${mm}:${String(ss).padStart(2, '0')} при ${bpm} BPM. Цифры сверху — номера тактов, как в Arrangement View.</p>`;
}

/* ---------- сведение и ошибки ---------- */
const mix = rows => `<dl class="gen-sig mix">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const mistakes = rows => `<ul class="gen-mis">${rows.map(([bad, fix]) => `<li><p class="bad">✗ ${esc(bad)}</p><p class="fix">✓ ${esc(fix)}</p></li>`).join('')}</ul>`;

window.GenreDraw = { esc, signature, element, drumGrid, drumDemo, arrangement, mix, mistakes, IS_TEST };
})();
