/* Новый дизайн (макет): картинки виджетов. Волна «до / после» с порогом и полосой «срезано», мини-картинки,
   индикатор мастера, ручка с зонами, низ по времени (кик и бас), карта частот с зонами «каши».
   Подписи в SVG проходят через D.esc. */
(function () {
'use strict';
const D = window.D = window.D || {};
const e = s => D.esc(s);
const C = { grid: 'rgba(255,255,255,.07)', in: 'rgba(255,255,255,.20)', thr: '#ffc93c', bad: '#dc3c3d', text: '#9290a2', text2: '#bdbbc9' };
const PART_COLOR = { kick: '#338ced', sub: '#e76624', bass: '#00a888', clap: '#d28e05', hats: '#e24d8b', pad: '#0aac23', lead: '#9887ef', pluck: '#eb6263' };
D.PART_COLOR = PART_COLOR;

function fit(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(10, cv.clientWidth), h = Math.max(10, cv.clientHeight);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  return { x, w, h };
}
/* заливка волны: минимум и максимум в каждом столбце */
function fillWave(x, wave, w, top, half, color, clipMask, full = 1) {
  const n = wave.length, per = n / w;
  x.fillStyle = color;
  for (let c = 0; c < w; c++) {
    let lo = 0, hi = 0;
    const a = Math.floor(c * per), b = Math.min(n, Math.floor((c + 1) * per) + 1);
    for (let i = a; i < b; i++) { const v = wave[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    const cl = v => Math.max(-1.04, Math.min(1.04, v / full));
    const y1 = top + half - cl(hi) * half, y2 = top + half - cl(lo) * half;
    x.fillRect(c, y1, 1, Math.max(1, y2 - y1));
    if (clipMask && (hi > 1 || lo < -1)) { x.save(); x.fillStyle = C.bad; x.fillRect(c, top - 4, 1.5, 6); x.fillRect(c, top + 2 * half - 2, 1.5, 6); x.restore(); }
  }
}

/* o: { inWave, outWave, gr, thrDb, color, mini, clip, ceilingDb, playhead, full } — full: какая громкость (0…1) занимает всю высоту */
D.drawWave = function (cv, o) {
  const { x, w, h } = fit(cv);
  const grH = o.gr ? (o.mini ? 12 : 30) : 0;
  const pad = o.mini ? 4 : 10;
  const top = grH + pad + (o.mini ? 2 : 6), half = (h - top - pad) / 2;
  /* сетка: 4 доли */
  x.strokeStyle = C.grid; x.lineWidth = 1;
  for (let b = 1; b < 4; b++) { const xx = Math.round(w * b / 4) + 0.5; x.beginPath(); x.moveTo(xx, top); x.lineTo(xx, top + 2 * half); x.stroke(); }
  x.beginPath(); x.moveTo(0, top + half + 0.5); x.lineTo(w, top + half + 0.5); x.stroke();
  /* граница 0 dB */
  x.strokeStyle = 'rgba(255,255,255,.16)';
  [top, top + 2 * half].forEach(y => { x.beginPath(); x.moveTo(0, y + 0.5); x.lineTo(w, y + 0.5); x.stroke(); });
  const full = o.full || 1;
  if (o.inWave) fillWave(x, o.inWave, w, top, half, C.in, false, full);
  if (o.outWave) fillWave(x, o.outWave, w, top, half, o.color || '#ffc93c', o.clip, full);
  /* порог или потолок */
  const lineDb = o.thrDb ?? o.ceilingDb;
  if (lineDb !== undefined && lineDb < 0.5) {
    const a = Math.min(1.04, Math.pow(10, lineDb / 20) / full) * half;
    x.strokeStyle = o.ceilingDb !== undefined ? C.text2 : C.thr; x.setLineDash([5, 4]); x.lineWidth = 1.5;
    [top + half - a, top + half + a].forEach(y => { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); });
    x.setLineDash([]);
    if (!o.mini) {
      x.font = '700 11px Manrope, sans-serif';
      const t = o.ceilingDb !== undefined ? `потолок ${fmtDb(lineDb)}` : `порог ${fmtDb(lineDb)}`;
      const tw = x.measureText(t).width, ty = Math.max(top + 12, top + half - a - 5);
      x.fillStyle = 'rgba(13,13,17,.8)'; x.fillRect(w - tw - 12, ty - 11, tw + 8, 15);
      x.fillStyle = o.ceilingDb !== undefined ? C.text2 : C.thr;
      x.fillText(t, w - tw - 8, ty);
    }
  }
  /* полоса «срезано» сверху */
  if (o.gr) {
    const n = o.gr.length, per = n / w, maxDb = 24;
    x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(0, 0, w, grH);
    x.fillStyle = C.bad;
    for (let c = 0; c < w; c++) {
      let m = 0; const a = Math.floor(c * per), b = Math.min(n, Math.floor((c + 1) * per) + 1);
      for (let i = a; i < b; i++) if (o.gr[i] > m) m = o.gr[i];
      if (m > 0.05) x.fillRect(c, 0, 1, Math.min(grH, grH * m / maxDb + 1));
    }
    if (!o.mini) { /* подпись внутри полосы, справа, на тёмной подложке */
      x.font = '700 11px Manrope, sans-serif';
      const t = 'срезано (GR) ↓', tw = x.measureText(t).width;
      x.fillStyle = 'rgba(13,13,17,.8)'; x.fillRect(w - tw - 14, grH - 19, tw + 10, 16);
      x.fillStyle = C.text2; x.fillText(t, w - tw - 9, grH - 7);
    }
  }
  if (!o.mini && full >= 1) {
    x.fillStyle = C.text; x.font = '600 10px Manrope, sans-serif';
    x.fillText('0 dB', 4, top + 11);
  }
  if (o.playhead >= 0) { x.fillStyle = '#fff'; x.fillRect(Math.round(o.playhead * w), top, 2, 2 * half); }
};
function fmtDb(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(Math.abs(v) < 10 && v % 1 ? 1 : 0) + ' dB'; }
D.fmtDb = fmtDb;

/* индикатор мастера: шкала −48…+6 dB */
D.drawMeter = function (cv, peakDb) {
  if (cv.clientWidth > cv.clientHeight) return meterH(cv, peakDb);
  const { x, w, h } = fit(cv);
  const lo = -48, hi = 6, y = db => h - 6 - (Math.max(lo, Math.min(hi, db)) - lo) / (hi - lo) * (h - 12);
  const bx = w - 22, bw = 16;
  x.fillStyle = '#1b1b22'; x.fillRect(bx, 6, bw, h - 12);
  const p = Math.max(lo, peakDb);
  const grad = [[lo, -6, '#7d8bb0'], [-6, 0, '#fbb315'], [0, hi, '#dc3c3d']];
  for (const [a, b, col] of grad) {
    if (p <= a) continue;
    x.fillStyle = col; const t = y(Math.min(p, b)), bt = y(a);
    x.fillRect(bx, t, bw, bt - t);
  }
  x.font = '600 10px Manrope, sans-serif'; x.textAlign = 'right';
  for (const db of [6, 0, -6, -12, -24, -48]) {
    const yy = y(db);
    x.fillStyle = db === 0 ? '#fff' : C.text; x.fillText(db > 0 ? '+' + db : db === 0 ? '0' : '−' + (-db), bx - 6, yy + 3);
    x.fillStyle = db === 0 ? '#fff' : 'rgba(255,255,255,.25)'; x.fillRect(bx - 3, yy, db === 0 ? bw + 3 : 3, db === 0 ? 1.5 : 1);
  }
  x.textAlign = 'left';
};

function meterH(cv, peakDb) {
  const { x, w, h } = fit(cv);
  const lo = -48, hi = 6, X = db => 4 + (Math.max(lo, Math.min(hi, db)) - lo) / (hi - lo) * (w - 8);
  x.fillStyle = '#1b1b22'; x.fillRect(4, 4, w - 8, 12);
  const p = Math.max(lo, peakDb);
  for (const [a, b, col] of [[lo, -6, '#7d8bb0'], [-6, 0, '#fbb315'], [0, hi, '#dc3c3d']]) {
    if (p <= a) continue;
    x.fillStyle = col; x.fillRect(X(a), 4, X(Math.min(p, b)) - X(a), 12);
  }
  x.font = '600 10px Manrope, sans-serif'; x.textAlign = 'center';
  for (const db of [0, -12, -24, -48]) {
    x.fillStyle = db === 0 ? '#fff' : C.text;
    x.fillRect(X(db), 2, db === 0 ? 1.5 : 1, 16);
    x.fillText(db === 0 ? '0' : '−' + (-db), Math.max(8, Math.min(w - 8, X(db))), h - 2);
  }
  x.textAlign = 'left';
}

/* ручка с зонами: frac 0…1, zones [{a,b,k}] в долях 0…1 */
D.knobSvg = function (frac, zones = [], on = false) {
  const R = 25, cx = 32, cy = 32, A0 = -135, SPAN = 270;
  const pt = (deg, r) => { const a = (deg - 90) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const arc = (f1, f2, r) => {
    const a1 = A0 + SPAN * f1, a2 = A0 + SPAN * f2, [x1, y1] = pt(a1, r), [x2, y2] = pt(a2, r);
    return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
  };
  const col = { low: '#7d8bb0', ok: '#0aac23', over: '#dc3c3d' };
  const z = zones.map(s => `<path d="${arc(s.a, Math.max(s.a + 0.002, s.b - 0.006), R + 4)}" stroke="${col[s.k]}" stroke-width="3" fill="none" opacity=".85"/>`).join('');
  const f = Math.max(0, Math.min(1, frac));
  const [px, py] = pt(A0 + SPAN * f, R - 9);
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${z}
    <path d="${arc(0, 1, R - 2)}" stroke="#2c2c36" stroke-width="5" fill="none" stroke-linecap="round"/>
    ${f > 0.004 ? `<path d="${arc(0, f, R - 2)}" stroke="${on ? '#ffc93c' : '#d9d7e2'}" stroke-width="5" fill="none" stroke-linecap="round"/>` : ''}
    <circle cx="32" cy="32" r="16" fill="#1f1f27" stroke="#3a3a46"/>
    <line x1="32" y1="32" x2="${px.toFixed(2)}" y2="${py.toFixed(2)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
};

/* ── низ по времени: кик и бас в одном такте ── */
const BEAT = 60000 / 122;
function lowLevels(sc, n) {
  const kick = [], bass = [];
  for (let i = 0; i < n; i++) {
    const t = i / n * 4 * BEAT, tk = t % BEAT, t8 = t % (BEAT / 2);
    kick.push(0.95 * (0.62 * Math.exp(-tk / 150) + 0.38 * Math.exp(-tk / 9)));
    let b = 0.62 * (t8 < 4 ? t8 / 4 : 1 - 0.2 * t8 / (BEAT / 2));
    if (sc) b *= 1 - 0.85 * Math.exp(-Math.max(0, tk - 6) / 140) * (tk < 6 ? tk / 6 : 1);
    bass.push(b);
  }
  return { kick, bass };
}
D.lowTimeline = function (sc, w, uid) {
  const h = w < 500 ? 170 : 200, n = 240, top = 28, bot = h - 26, H = bot - top;
  const { kick, bass } = lowLevels(sc, n);
  const X = i => (i / (n - 1) * w).toFixed(1), Y = v => (bot - v * H).toFixed(1);
  const area = arr => `M0 ${bot} ` + arr.map((v, i) => `L${X(i)} ${Y(v)}`).join(' ') + ` L${w} ${bot} Z`;
  let clash = '', firstClash = -1;
  for (let i = 0; i < n; i++) {
    if (kick[i] > 0.32 && bass[i] > 0.32) {
      if (firstClash < 0) firstClash = i;
      clash += `<rect x="${X(i)}" y="${top}" width="${(w / n + 0.6).toFixed(1)}" height="${H}" fill="url(#hatch${uid})"/>`;
    }
  }
  const beats = [0, 1, 2, 3].map(b => {
    const xx = (b * w / 4).toFixed(1);
    return `<line x1="${xx}" y1="${top}" x2="${xx}" y2="${bot}" stroke="rgba(255,255,255,.12)"/><text x="${(+xx + 4)}" y="${h - 8}" fill="${C.text}" font-size="11" font-weight="700">доля ${b + 1}</text>`;
  }).join('');
  const lab = sc
    ? `<text x="${(w / 4 + 8).toFixed(1)}" y="${top - 10}" fill="${C.text2}" font-size="12" font-weight="700">бас уступает каждому удару</text>`
    : `<text x="8" y="${top - 10}" fill="#ff7b7b" font-size="12" font-weight="700">красное: кик и бас толкаются</text>`;
  return `<svg class="d-lowtl" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${e(sc ? 'Бас проседает на каждом ударе кика' : 'Кик и бас звучат одновременно')}">
    <defs><pattern id="hatch${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="rgba(220,60,61,.10)"/><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(220,60,61,.55)" stroke-width="2"/></pattern></defs>
    ${beats}${clash}
    <path d="${area(bass)}" fill="${PART_COLOR.bass}" fill-opacity=".55" stroke="${PART_COLOR.bass}" stroke-width="2"/>
    <path d="${area(kick)}" fill="${PART_COLOR.kick}" fill-opacity=".75" stroke="#101015" stroke-width="2"/>
    <line x1="0" y1="${bot}" x2="${w}" y2="${bot}" stroke="rgba(255,255,255,.2)"/>
    ${lab}<rect class="ph" x="-4" y="${top}" width="2" height="${H}" fill="#fff"/></svg>`;
};

/* ── карта частот: строки партий, этажи, зоны «каши» ── */
const FLOORS = [[20, 60, 'Саб'], [60, 250, 'Низ'], [250, 2000, 'Середина'], [2000, 6000, 'Верх'], [6000, 20000, 'Воздух']];
D.FLOORS = FLOORS;
/* parts: [{id,name,bands:[[lo,hi,s]],cut,sc}], clashes: [{a,b,lo,hi,label}] (только активные) */
D.freqMap = function (parts, clashes, w, uid) {
  const narrow = w < 520, lw = narrow ? 58 : 92, rowH = narrow ? 22 : 26, gap = 6, top = narrow ? 44 : 48;
  const pw = w - lw - 8, L = Math.log10(20), R = Math.log10(20000);
  const fx = f => lw + (Math.log10(f) - L) / (R - L) * pw;
  const h = top + parts.length * (rowH + gap) + 24;
  const row = i => top + i * (rowH + gap);
  const floors = FLOORS.map(([a, b, t], i) => `<rect x="${fx(a).toFixed(1)}" y="${top - 8}" width="${(fx(b) - fx(a)).toFixed(1)}" height="${h - top - 16}" fill="${i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(255,255,255,.055)'}"/>
    <text x="${((fx(a) + fx(b)) / 2).toFixed(1)}" y="${top - 30 + (narrow ? 4 : 0)}" fill="${C.text2}" font-size="${narrow ? 10 : 12}" font-weight="800" text-anchor="middle">${e(t)}</text>
    <text x="${((fx(a) + fx(b)) / 2).toFixed(1)}" y="${top - 15 + (narrow ? 2 : 0)}" fill="${C.text}" font-size="${narrow ? 9 : 10}" text-anchor="middle">${e(hzTxt(a) + '…' + hzTxt(b))}</text>`).join('');
  const idx = Object.fromEntries(parts.map((p, i) => [p.id, i]));
  const clash = clashes.map(c => {
    const i1 = Math.min(idx[c.a], idx[c.b]), i2 = Math.max(idx[c.a], idx[c.b]);
    if (i1 === undefined || i2 === undefined) return '';
    const x1 = fx(c.lo), x2 = fx(c.hi), y1 = row(i1) - 3, y2 = row(i2) + rowH + 3;
    return `<rect x="${x1.toFixed(1)}" y="${y1}" width="${(x2 - x1).toFixed(1)}" height="${y2 - y1}" rx="4" fill="url(#fh${uid})" stroke="#dc3c3d" stroke-width="1.5"/>`;
  }).join('');
  const rows = parts.map((p, i) => {
    const y = row(i), col = PART_COLOR[p.id];
    const bars = p.bands.map(([a, b, s]) => {
      const cutA = p.cut && a < p.cut ? Math.min(b, p.cut) : null;
      let out = '';
      if (cutA) out += `<rect x="${fx(a).toFixed(1)}" y="${y + 6}" width="${(fx(cutA) - fx(a)).toFixed(1)}" height="${rowH - 12}" rx="3" fill="none" stroke="${col}" stroke-dasharray="3 3" opacity=".7"/>`;
      const a2 = cutA ? cutA : a;
      if (b > a2) out += `<rect x="${fx(a2).toFixed(1)}" y="${y + 2}" width="${(fx(b) - fx(a2)).toFixed(1)}" height="${rowH - 4}" rx="4" fill="${col}" fill-opacity="${(0.35 + 0.6 * s).toFixed(2)}"/>`;
      return out;
    }).join('');
    const badge = p.sc ? `<text x="${(w - 10)}" y="${y + rowH / 2 + 4}" fill="${C.text2}" font-size="10" font-weight="800" text-anchor="end">уступает кику</text>` : '';
    return `<rect x="4" y="${y + rowH / 2 - 5}" width="10" height="10" rx="2" fill="${col}"/><text x="20" y="${y + rowH / 2 + 4}" fill="#f3f2f7" font-size="${narrow ? 11 : 12}" font-weight="700">${e(p.name)}</text>${bars}${badge}`;
  }).join('');
  const placed = [];                 /* номера не налезают друг на друга: сдвигаем вправо только тех, кто рядом по высоте */
  const labels = clashes.map((c, k) => {
    const i1 = Math.min(idx[c.a], idx[c.b]);
    if (i1 === undefined) return '';
    const y0 = row(i1) - 4;
    let x0 = (fx(c.lo) + fx(c.hi)) / 2;
    while (placed.some(q => Math.abs(q.y - y0) < 20 && Math.abs(q.x - x0) < 20)) x0 += 20;
    placed.push({ x: x0, y: y0 });
    const cx = x0.toFixed(1), cy = y0;
    return `<circle cx="${cx}" cy="${cy}" r="9" fill="#dc3c3d" stroke="#101015" stroke-width="2"/><text x="${cx}" y="${cy + 4}" fill="#fff" font-size="11" font-weight="800" text-anchor="middle">${k + 1}</text>`;
  }).join('');
  const ticks = [50, 100, 250, 1000, 5000, 10000].map(f => `<text x="${fx(f).toFixed(1)}" y="${h - 6}" fill="${C.text}" font-size="10" text-anchor="middle">${e(hzTxt(f))}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Карта частот партий">
    <defs><pattern id="fh${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="rgba(220,60,61,.12)"/><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(220,60,61,.6)" stroke-width="2"/></pattern></defs>
    ${floors}${rows}${clash}${labels}${ticks}</svg>`;
};
/* подписи зон «каши» под картой: номер на картинке = номер здесь */
D.clashLegend = clashes => clashes.length ? `<div class="d-legend" style="margin-top:8px">${clashes.map((c, k) => `<span><i style="background:#dc3c3d;border-radius:50%;color:#fff;font-size:9px;font-weight:800;display:inline-grid;place-items:center;width:16px;height:16px;font-style:normal">${k + 1}</i>${e(c.label)} (${e(hzTxt(c.lo) + '…' + hzTxt(c.hi))} Hz)</span>`).join('')}</div>` : '';
function hzTxt(f) { return f >= 1000 ? (f / 1000) + 'k' : String(f); }
})();
