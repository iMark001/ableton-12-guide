/* Новый дизайн: лаборатория «Перегруз на мастере» (глава 3, модуль «Громкость»). Экран общий (dyn-lab.js).
   Звук: мини-трек из 8 партий (lab-core через D.lab), фейдеры по нулям дают пик мастера −2.2 dB.
   Цепочка как в Live: все партии (общий сдвиг фейдеров) → сумма на мастере → Limiter на мастере → мастер-фейдер → выход.
   Устройства дорожки стоят до её фейдера (мануал, Routing and I/O: Post FX — после устройств, но до микшера).
   Выше 0 dB на выходе звук срезается (CLIP): внутри Live 32 бита, срез только на Main, на выходе и в экспорте (мануал, Mixing).
   Зелёная зона: пик мастера −9…−3 dB вокруг −6 dB (гид: data/parts-mix.js, master — «пики перед лимитером около −6 dBFS»;
   data/tut-mix.js — «в Limiter приходит −6…−3, Limiter срезает не больше 3–6 dB»). Потолок Limiter −1 dB (data/devices/limiter.js).
   Мастер-фейдер: у 545 проектов середина 0 dB (ref/research/projects/als_stats.md). */
(function () {
'use strict';
const D = window.D, e = D.esc, T = D.term, LB = D.lab, L = LB.L, SR = LB.SR;
const CEIL = -1, OK = [-9, -3], LIM_MAX = 6, COLOR = '#ffc93c', RED = '#dc3c3d';
const KNOBS = ['allparts', 'mfader'];
const FLAT = { allparts: 0, mfader: 0, lim: false };
const r1 = v => Math.round(v * 10) / 10;
const dd = v => D.fmtDb(r1(v));

/* ── звук ── */
let base = null;
const sum = () => (base = base || L.mix(LB.baseRender().stems, L.defaultState().parts));
const basePeak = () => L.gainToDb(L.peakOf(sum()));
function chain(x, p) {
  let y = Float32Array.from(x, v => v * L.dbToGain(p.allparts)), gr = 0;
  const pre = L.gainToDb(L.peakOf(y));
  if (p.lim) { const r = L.limit(y, CEIL, SR, 80, 3); y = r.y; gr = -r.gr.reduce((m, v) => Math.min(m, v), 0); }
  const g = L.dbToGain(p.mfader);
  let clips = 0;
  for (let i = 0; i < y.length; i++) { y[i] *= g; if (Math.abs(y[i]) > 1) clips++; }
  return { y, pre, gr, peak: L.gainToDb(L.peakOf(y)), clips, share: clips / y.length };
}
function signal(kind, beats) {
  const wave = sum().slice(0, Math.round(beats * L.BEAT * SR));
  return { wave, rms: L.rmsOf(wave) };
}
function process(sig, p) {
  const r = chain(sig.wave, p);
  return { ...r, wave: r.y, loud: L.gainToDb(L.rmsOf(r.y) / sig.rms) };
}
const acache = new Map();
function audio(kind, p, bypass) {
  const q = bypass ? FLAT : p, key = JSON.stringify(q);
  if (!acache.has(key)) {
    if (acache.size > 16) acache.delete(acache.keys().next().value);
    acache.set(key, Float32Array.from(chain(sum(), q).y, v => Math.max(-1, Math.min(1, v))));   /* выше 0 dB срезано: так звучит CLIP */
  }
  return acache.get(key);
}

/* ── картинка: волна мастера (выше 0 dB красным) и индикатор с лампой CLIP ── */
const FULL = L.dbToGain(9);
function fit(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(10, cv.clientWidth), h = Math.max(10, cv.clientHeight);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  return { g, w, h };
}
function cols(y, w) {
  const per = y.length / w, out = [];
  for (let c = 0; c < w; c++) {
    let lo = 0, hi = 0;
    for (let i = Math.floor(c * per); i < Math.min(y.length, Math.floor((c + 1) * per) + 1); i++) { if (y[i] < lo) lo = y[i]; if (y[i] > hi) hi = y[i]; }
    out.push([lo, hi]);
  }
  return out;
}
function drawWave(g, W, H, o) {
  const top = o.mini ? 6 : 22, half = (H - top - 6) / 2, mid = top + half, Y = v => mid - Math.max(-1, Math.min(1, v / FULL)) * half, z = 1 / FULL * half;
  g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, mid - z, W, 2 * z);
  if (o.before) { g.fillStyle = 'rgba(255,255,255,.22)'; cols(o.before, W).forEach(([lo, hi], c) => g.fillRect(c, Y(hi), 1, Math.max(1, Y(lo) - Y(hi)))); }
  cols(o.y, W).forEach(([lo, hi], c) => {
    g.fillStyle = o.color; g.fillRect(c, Y(Math.min(hi, 1)), 1, Math.max(1, Y(Math.max(lo, -1)) - Y(Math.min(hi, 1))));
    g.fillStyle = RED;
    if (hi > 1) g.fillRect(c, Y(hi), 1, Y(1) - Y(hi));
    if (lo < -1) g.fillRect(c, Y(-1), 1, Y(lo) - Y(-1));
  });
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([4, 4]); g.lineWidth = 1;
  [mid - z, mid + z].forEach(y => { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); });
  g.setLineDash([]);
  if (!o.mini) {
    g.font = '700 11px Manrope, sans-serif'; g.fillStyle = '#bdbbc9'; g.textAlign = 'right';
    g.fillText('0 dB: выше срежется', W - 4, mid - z - 5);
    g.textAlign = 'left'; g.fillText('Мастер: один такт', 4, 14);
  }
}
const MLO = -30, MHI = 9;
function drawMeter(g, x0, W, H, peak, clip, mini) {
  const top = mini ? 18 : 40, bot = H - (mini ? 6 : 22), Y = db => bot - (Math.max(MLO, Math.min(MHI, db)) - MLO) / (MHI - MLO) * (bot - top);
  g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x0, top, W, bot - top);
  [[MLO, -6, '#0aac23'], [-6, 0, '#e8b100'], [0, MHI, RED]].forEach(([a, b, c]) => {
    if (peak <= a) return;
    g.fillStyle = c; g.fillRect(x0 + 3, Y(Math.min(peak, b)), W - 6, Y(a) - Y(Math.min(peak, b)));
  });
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(x0, Y(0) + 0.5); g.lineTo(x0 + W, Y(0) + 0.5); g.stroke();
  g.fillStyle = clip ? RED : 'rgba(255,255,255,.10)'; g.fillRect(x0, mini ? 2 : 4, W, mini ? 12 : 16);
  g.font = `800 ${mini ? 8 : 10}px Manrope, sans-serif`; g.textAlign = 'center'; g.fillStyle = clip ? '#fff' : '#9290a2';
  g.fillText('CLIP', x0 + W / 2, mini ? 11 : 16);
  if (!mini) {
    g.font = '700 11px Manrope, sans-serif'; g.fillStyle = '#f3f2f7'; g.fillText(dd(peak), x0 + W / 2, top - 6);
  }
  g.textAlign = 'left';
}
function draw(cv, o) {
  const { g, w, h } = fit(cv), mw = o.mini ? 26 : 54, gap = o.mini ? 6 : 12, ww = w - mw - gap;
  const y = o.bypass ? o.sig.wave : o.res.y, peak = o.bypass ? basePeak() : o.res.peak, clip = !o.bypass && o.res.clips > 0;
  drawWave(g, ww, h, { y, before: o.bypass ? null : o.sig.wave, color: COLOR, mini: o.mini });
  drawMeter(g, ww + gap, mw, h, peak, clip, o.mini);
}

/* ── ручки ── */
const fmt = (id, v) => D.fmtDb(Math.round(v * 2) / 2);
const snap = (id, v) => Math.round(v * 2) / 2;
let cur = null;
/* пик на выходе без звука: по ручкам (сумма партий даёт пик basePeak) */
function outPeak(p) {
  const pre = basePeak() + p.allparts;
  return { pre, out: (p.lim ? Math.min(pre, CEIL) : pre) + p.mfader, gr: p.lim ? Math.max(0, pre - CEIL) : 0 };
}
function zones(id, c, st) {
  const bp = basePeak();
  if (id === 'mfader') return [[c.min, -1, 'low'], [-1, 1, 'ok'], [1, c.max, 'over']];
  if (st.p.lim) return [[c.min, OK[0] - bp, 'low'], [OK[0] - bp, CEIL + LIM_MAX - bp, 'ok'], [CEIL + LIM_MAX - bp, c.max, 'over']];
  const m = st.p.mfader;
  return [[c.min, OK[0] - bp - m, 'low'], [OK[0] - bp - m, OK[1] - bp - m, 'ok'], [OK[1] - bp - m, c.max, 'over']];
}
const LEGEND = { allparts: ['тише', '', 'громче'], mfader: ['тише на выходе', '', 'громче на выходе'] };
const LR = {
  allparts: ['все партии тише, запас до 0 dB больше', 'все громче, ближе к CLIP'],
  mfader: ['тише на выходе, CLIP прячется', 'громче на выходе, CLIP раньше'],
};
const MINI = {
  allparts: { all: [[-10, 'low', 'тише нужного'], [-4, 'ok', 'запас около 6 dB', 'гид'], [6, 'over', 'выше 0 dB срезано', 'CLIP']] },
  mfader: { all: [[-8, 'low', 'CLIP спрятан', 'прячешь'], [0, 'ok', 'как у профи', '0 dB'], [4, 'over', 'громче на выходе']] },
};
/* метка у фразы: CLIP красным при любом положении ручки, если на выходе выше 0 dB ([текст, цвет зоны]) */
function tag(id, k) {
  if (!cur) return '';
  if (outPeak(cur.p).out > 0) return ['CLIP', 'over'];
  if (id === 'mfader' && k === 'low') return 'прячешь';
  if (k !== 'over') return '';
  if (id === 'allparts' && cur.p.lim) return 'давит';
  return id === 'mfader' ? 'громче' : 'впритык';
}

/* ── фразы ── */
const clipTxt = res => `Верхушки выше 0 dB срезаны (${r1(res.share * 100)} % времени): на ударах треск.`;
function verdict(id, k, st, res) {
  const v = fmt(id, st.p[id]), pk = dd(res.peak);
  if (id === 'mfader') {
    if (k === 'low') return res.clips ? `Мастер ${v}: этого мало, CLIP горит. ${clipTxt(res)}` : `Мастер ${v}: CLIP спрятан, на выходе пик ${pk}. В Live так можно, но Limiter и Glue на мастере стоят до фейдера и всё равно получают громкий звук. Громкость решай фейдерами партий.`;
    if (k === 'over') return res.clips ? `Мастер ${v}: громче на выходе, и CLIP горит. ${clipTxt(res)}` : `Мастер ${v}: громче на выходе, пик ${pk}. До CLIP осталось ${r1(-res.peak)} dB.`;
    return res.clips ? `Мастер ${v}: как у профи, но CLIP горит. ${clipTxt(res)} Опусти «Все партии».` : `Мастер ${v}: как у профи. Пик на выходе ${pk}.`;
  }
  if (st.p.lim) {
    if (k === 'low') return `Все партии ${v}: тихо. Limiter ничего не срезает, громкость придётся добирать.`;
    if (k === 'over') return `Все партии ${v}: Limiter срезает ${r1(res.gr)} dB. CLIP нет, но удары сплющены и трек плоский. Опусти «Все партии».`;
    return res.gr < 0.1 ? `Все партии ${v}: пик ${dd(res.pre)} ниже потолка Limiter. Он ничего не срезает, только страхует.`
      : `Все партии ${v}: Limiter срезает ${r1(res.gr)} dB, CLIP нет. Граница из урока сведения: не больше 3…6 dB.`;
  }
  if (k === 'low') return `Все партии ${v}: пик мастера ${pk}. Перегруза нет, но тихо: громкость потом придётся сильно добирать.`;
  if (k === 'over') return res.clips ? `Все партии ${v}: пик мастера ${pk}, горит CLIP. ${clipTxt(res)}` : `Все партии ${v}: пик ${pk}. CLIP ещё нет, но впритык: добавишь партию или эффект, и загорится.`;
  return `Все партии ${v}: пик мастера ${pk}, запас ${r1(-res.peak)} dB. Так сдают трек на мастеринг: гид советует пик около −6 dB.`;
}
function hint(id, st) {
  if (id === 'allparts') return 'В Live: выдели все дорожки и двигай фейдер одной из них. Остальные сдвинутся, разница между ними сохранится (мануал).';
  if (id === 'mfader' && st.p.mfader < -1) return 'У 545 проектов из твоей папки мастер-фейдер почти всегда на 0 dB.';
  return '';
}
function readout(res, st) {
  if (st.bypass) return [`Как пришло: фейдеры по нулям, пик мастера <b>${e(dd(basePeak()))}</b>`];
  const out = [`Пик мастера: <b>${e(dd(res.peak))}</b>${res.clips ? ' <span class="d-xs" style="color:#ff7b7b">CLIP</span>' : ''}`,
    `${T('headroom', 'Запас до 0 dB')}: <b>${res.peak < 0 ? e(r1(-res.peak) + ' dB') : 'нет'}</b>`];
  if (res.clips) out.push(`Срезано: <b>${e(r1(res.share * 100) + ' %')}</b> времени`);
  if (st.p.lim) out.push(`Limiter срезает: <b>${e(r1(res.gr) + ' dB')}</b>`);
  out.push(`Громкость: <b>${e(dd(res.loud))}</b>`);
  return out;
}

D.clipLab = function (host, opts) {
  cur = opts.state;
  const C = {
    allparts: { name: 'Все партии', title: 'Все фейдеры партий', kind: 'knob', min: -12, max: 12, range: '−12…+12 dB: сдвиг всех фейдеров сразу' },
    mfader: { name: 'Мастер', title: 'Мастер-фейдер', kind: 'knob', min: -12, max: 6, range: '−12…+6 dB' },
  };
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt, snap, zones, legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout, tag,
    kinds: [{ id: 'mix', t: 'Мини-трек' }], color: () => COLOR, devName: 'Мастер', ab: ['Как пришло', 'Как сейчас'],
    toggle: { key: 'lim', term: 'limiter', label: 'Limiter', sub: 'на мастере, потолок −1 dB' },
    signal, process, audio, draw,
    legendItems: [['background:rgba(255,255,255,.3)', 'как пришло'], ['lc', 'сейчас'], ['background:#dc3c3d', 'выше 0 dB: срежется (CLIP)']],
    line: () => ({}), full: 1,
    note: `Звук и картинка сделаны в браузере и показывают принцип. Мини-трек: 8 партий, фейдеры по нулям дают пик мастера ${dd(basePeak())}. «Все партии» сдвигает все фейдеры сразу. Limiter стоит на мастере до мастер-фейдера, как в Live: сначала устройства, потом микшер (мануал). Выше 0 dB на выходе звук срезается: это и есть CLIP.`,
  });
};
D.clipSim = { process, audio, signal, draw, FLAT, basePeak, outPeak };
})();
