/* Новый дизайн: лаборатория EQ Eight (модуль «Частоты», урок 1). Экран общий (dyn-lab.js), здесь — что знает лаборатория про EQ.
   Звук: партия мини-трека (пэд, бас, хэты, кик) одна или в треке, через EQ движка (js/lab/lab-core.js: L.eq — Low Cut 48/12 dB/oct,
   колокол Peak, High Cut 12 dB/oct). Картинка: средний спектр партии до и после + кривая EQ (та же формула, что звучит).
   Ручки и стартовые точки — data/devices/eq-eight.js. Зелёные зоны — средняя половина проектов из папки SORT
   (ref/research/projects/als_stats.md, раздел «EQ Eight: срез низа и подъёмы по партиям»), расширенная до значений гида, где гид шире. */
(function () {
'use strict';
const D = window.D, e = D.esc, LB = D.lab, L = LB.L, SR = LB.SR;
const KNOBS = ['lcfreq', 'lctype', 'pkfreq', 'pkgain', 'pkq', 'hcfreq'];
const FC = L.BANDS.map(b => b.c);
const FINE = Array.from({ length: 140 }, (_, i) => 22 * Math.pow(16500 / 22, i / 139));
const toDb = a => 10 * Math.log10(Math.max(a, 1e-12));
const NAME = { pad: ['Пэд', 'пэда'], bass: ['Бас', 'баса'], hats: ['Хэты', 'хэтов'], kick: ['Кик', 'кика'] };

/* зоны по партиям: lc — Low Cut, hc — ниже этого High Cut глушит, cut/boost — где режут и поднимают колоколом, g — Gain [вырез от, до, подъём от, до] */
const Z = {
  pad: { lc: [116, 385], hc: 2314, cut: [276, 1186], boost: [559, 3669], g: [-5.95, -2, 1.86, 5.08] },
  bass: { lc: [80, 120], hc: 284, cut: [147, 646], boost: [129.5, 1471], g: [-5.58, -1.86, 1.61, 4.59] },
  hats: { lc: [156, 1226], hc: 5993, cut: [843, 10000], boost: [1467, 7912], g: [-7.09, -2, 2.11, 5.33] },
  kick: { lc: [25, 57], hc: 480, cut: [212, 1264], boost: [94, 2666], g: [-8.31, -2, 1.61, 4.09] },
};
const FLAT = { lcfreq: 10, lctype: '48 dB/oct', pkfreq: 1000, pkgain: 0, pkq: 0.71, hcfreq: 22000 };

/* ── звук и спектры ── */
const sigs = {}, rests = {};
function signal(kind) {
  if (!sigs[kind]) { const wave = LB.getRaw()[kind]; sigs[kind] = { kind, wave, avg: L.avgSpectrum(L.spectrogram(wave, SR)) }; }
  return sigs[kind];
}
/* остальной трек без этой партии: для звука «в треке» и серой заливки на картинке */
function rest(kind) {
  if (!rests[kind]) {
    const raw = LB.getRaw(), y = new Float32Array(raw[kind].length);
    for (const id of L.IDS) if (id !== kind) { const x = raw[id]; for (let i = 0; i < y.length; i++) y[i] += x[i]; }
    rests[kind] = { wave: y, avg: L.avgSpectrum(L.spectrogram(y, SR)) };
  }
  return rests[kind];
}
const power = (avg, f) => avg.reduce((s, v, k) => (f(FC[k]) ? s + Math.pow(10, v / 10) : s), 0);
/* насколько изменилась полоса частот; null — у партии там почти нет звука (тише всей партии больше чем на 30 dB) */
function zoneDelta(sig, out, f) {
  const pin = power(sig.avg, f), all = power(sig.avg, () => true);
  return toDb(pin) < toDb(all) - 30 ? null : toDb(power(out, f)) - toDb(pin);
}
function process(sig, p) {
  const cb = L.eqCurve(p, FC, SR), out = sig.avg.map((v, k) => v + cb[k]);
  const top = Math.max(...sig.avg), kq = FC.reduce((b, f, i) => (Math.abs(Math.log(f / p.pkfreq)) < Math.abs(Math.log(FC[b] / p.pkfreq)) ? i : b), 0);
  return { wave: sig.wave, out, fine: L.eqCurve(p, FINE, SR), pkQuiet: sig.avg[kq] < top - 30,
    low: zoneDelta(sig, out, f => f < 150), mid: zoneDelta(sig, out, f => f >= 150 && f < 2000), high: zoneDelta(sig, out, f => f >= 2000),
    total: toDb(power(out, () => true)) - toDb(power(sig.avg, () => true)) };
}
const acache = new Map();
function audio(kind, p, bypass) {
  const key = kind + bypass + JSON.stringify(p);
  if (!acache.has(key)) {
    if (acache.size > 24) acache.delete(acache.keys().next().value);
    const x = signal(kind).wave, y = bypass ? x : L.eq(x, p, SR);
    /* одна партия — поднята до −6 dB по пику (одинаково для «Без» и «С EQ»), в треке — как в миксе */
    const k = p.ctx ? 1 : L.dbToGain(-6) / Math.max(L.peakOf(x), 1e-9), r = p.ctx ? rest(kind).wave : null;
    acache.set(key, Float32Array.from(y, (v, i) => Math.max(-1, Math.min(1, v * k + (r ? r[i] : 0)))));
  }
  return acache.get(key);
}

/* ── картинка: спектр до (серая линия), после (цвет партии), остальной трек (серая заливка), кривая EQ (жёлтая);
   also — другие партии линией, red — зоны спора [{lo, hi, share}] ── */
const F0 = 25, F1 = 16000;
const BANDS = [[25, 60, 'Саб'], [60, 250, 'Низ'], [250, 500, 'Гул'], [500, 2000, 'Середина'], [2000, 6000, 'Верх'], [6000, 16000, 'Воздух']];
const TICKS = [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k']];
function fit(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(10, cv.clientWidth), h = Math.max(10, cv.clientHeight);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  return { g, w, h };
}
function drawSpec(cv, o) {
  const { g, w, h } = fit(cv), mini = !!o.mini;
  const l = 4, r = 4, top = mini ? 4 : 10, bot = mini ? 4 : 26, pw = w - l - r, ph = h - top - bot;
  const x = f => l + Math.log(Math.max(f, F0) / F0) / Math.log(F1 / F0) * pw;
  const peak = Math.max(...o.inAvg, ...(o.rest ? o.rest : [])), y = db => top + Math.min(1, Math.max(0, (peak + 3 - db) / 60)) * ph;
  BANDS.forEach(([a, b, s], i) => {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.02)' : 'rgba(255,255,255,.045)'; g.fillRect(x(a), top, x(b) - x(a), ph);
    if (!mini) { g.fillStyle = 'rgba(236,235,243,.5)'; g.font = '600 10px Manrope, sans-serif'; g.textAlign = 'center'; g.fillText(s, (x(a) + x(b)) / 2, top + 12); }
  });
  if (!mini) {
    g.font = '600 10px Manrope, sans-serif'; g.textAlign = 'center';
    TICKS.forEach(([f, s]) => { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x(f), top, 1, ph); g.fillStyle = 'rgba(236,235,243,.55)'; g.fillText(s, x(f), h - 9); });
  }
  const path = (a, fill) => {
    g.beginPath(); a.forEach((v, k) => (k ? g.lineTo(x(FC[k]), y(v)) : g.moveTo(x(FC[k]), y(v))));
    if (fill) { g.lineTo(x(FC[FC.length - 1]), top + ph); g.lineTo(x(FC[0]), top + ph); g.closePath(); }
  };
  if (o.rest) { path(o.rest, true); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill(); }
  /* споры: красная зона на частотах, где одна партия закрывает другую (насыщенность — сила спора) */
  (o.red || []).forEach(z => { g.fillStyle = `rgba(220,60,61,${0.12 + 0.3 * Math.min(1, z.share)})`; g.fillRect(x(z.lo), top, x(Math.min(z.hi, F1)) - x(z.lo), ph); g.fillStyle = '#dc3c3d'; g.fillRect(x(z.lo), top, x(Math.min(z.hi, F1)) - x(z.lo), 3); });
  (o.also || []).forEach(a => { path(a.avg); g.strokeStyle = a.color; g.lineWidth = mini ? 1.5 : 2.5; g.stroke(); });
  if (o.outAvg) { path(o.outAvg, true); g.globalAlpha = 0.28; g.fillStyle = o.color; g.fill(); g.globalAlpha = 1; path(o.outAvg); g.strokeStyle = o.color; g.lineWidth = mini ? 1.5 : 2; g.stroke(); }
  path(o.inAvg); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
  if (!o.fine) return;
  /* кривая EQ: 0 dB — середина, ±18 dB — до краёв */
  const yc = db => top + ph / 2 - Math.max(-1, Math.min(1, db / 18)) * (ph / 2 - 4);
  g.strokeStyle = 'rgba(255,201,60,.25)'; g.beginPath(); g.moveTo(l, yc(0)); g.lineTo(l + pw, yc(0)); g.stroke();
  g.beginPath(); o.fine.forEach((v, k) => (k ? g.lineTo(x(FINE[k]), yc(v)) : g.moveTo(x(FINE[k]), yc(v))));
  g.strokeStyle = '#ffc93c'; g.lineWidth = mini ? 1.5 : 2.5; g.stroke();
  if (mini || !o.p) return;
  const p = o.p, lab = (t, px, py) => { g.font = '700 11px Manrope, sans-serif'; const tw = g.measureText(t).width; const tx = Math.max(l + 2, Math.min(px - tw / 2, l + pw - tw - 2)); g.fillStyle = 'rgba(15,15,20,.8)'; g.fillRect(tx - 3, py - 9, tw + 6, 16); g.fillStyle = '#ffc93c'; g.textAlign = 'left'; g.fillText(t, tx, py + 3); };
  if (Math.abs(p.pkgain) > 0.05) { const px = x(p.pkfreq), py = yc(p.pkgain); g.fillStyle = '#ffc93c'; g.beginPath(); g.arc(px, py, 5, 0, 7); g.fill(); lab('Peak ' + D.fmtDb(p.pkgain), px, p.pkgain > 0 ? py - 14 : py + 16); }
  if (p.lcfreq > 20) lab('Low Cut', x(p.lcfreq), yc(0) - 14);
  if (p.hcfreq < 20000) lab('High Cut', x(p.hcfreq), yc(0) - 14);
}

/* ── ручки ── */
const hzTxt = v => (v >= 1000 ? (v / 1000).toFixed(v < 10000 ? 1 : 0).replace('.0', '') + ' kHz' : Math.round(v) + ' Hz');
function fmt(id, v) {
  if (id === 'lctype') return String(v);
  if (id === 'pkgain') return D.fmtDb(Math.round(v * 10) / 10);
  if (id === 'pkq') return v < 1 ? v.toFixed(2) : v.toFixed(1);
  return hzTxt(v);
}
function snap(id, v) {
  if (id === 'pkgain') return Math.round(v * 2) / 2;
  if (id === 'pkq') return v < 1 ? Math.round(v * 20) / 20 : Math.round(v * 10) / 10;
  const s = v < 100 ? 1 : v < 1000 ? 5 : v < 10000 ? 50 : 500;
  return Math.round(v / s) * s;
}
const pkRange = (kind, p) => (p.pkgain < 0 ? Z[kind].cut : Z[kind].boost);
function zones(id, c, st) {
  const z = Z[st.kind];
  if (id === 'lcfreq') return [[c.min, z.lc[0], 'low'], [z.lc[0], z.lc[1], 'ok'], [z.lc[1], c.max, 'over']];
  if (id === 'lctype') return ['ok', 'ok'];
  if (id === 'pkfreq') { if (Math.abs(st.p.pkgain) < 0.05) return [[c.min, c.max, 'low']]; const [a, b] = pkRange(st.kind, st.p); return [[c.min, a, 'low'], [a, b, 'ok'], [b, c.max, 'low']]; }
  if (id === 'pkgain') return [[c.min, z.g[0], 'over'], [z.g[0], z.g[1], 'ok'], [z.g[1], z.g[2], 'low'], [z.g[2], z.g[3], 'ok'], [z.g[3], c.max, 'over']];
  if (id === 'pkq') return [[c.min, 0.7, 'low'], [0.7, 4, 'ok'], [4, c.max, 'over']];
  return [[c.min, z.hc, 'over'], [z.hc, c.max, 'ok']];
}
const LEGEND = {
  lcfreq: ['ниже: низ остаётся', 'в самый раз', 'выше: звук тонкий'], lctype: ['48: круто', 'оба годятся', '12: мягко'],
  pkfreq: ['мимо', 'тут режут и поднимают профи', 'мимо'], pkgain: ['вырез', 'едва слышно', 'подъём'],
  pkq: ['широко', 'в самый раз', 'узко'], hcfreq: ['ниже: глухо', 'в самый раз', 'как без среза'],
};
const LR = {
  lcfreq: ['срез ниже: низа остаётся больше', 'срез выше: низа меньше, звук тоньше'], lctype: ['48 dB/oct: ниже частоты почти ничего', '12 dB/oct: низ уходит плавно'],
  pkfreq: ['колокол ближе к низу', 'колокол ближе к верху'], pkgain: ['убрать полосу', 'поднять полосу'],
  pkq: ['меньше Q: колокол шире', 'больше Q: колокол уже'], hcfreq: ['срез ниже: темнее и дальше', 'срез выше: ярче, до 22 kHz как без среза'],
};
const MINI = {
  lcfreq: { pad: [[30, 'low', 'низ остаётся'], [200, 'ok', 'басу свободно'], [900, 'over', 'пэд тонкий']],
    bass: [[30, 'low', 'спорит с сабом'], [100, 'ok', 'низ у саба'], [300, 'over', 'бас без тела']],
    hats: [[30, 'low', 'как есть'], [400, 'ok', 'чисто'], [3000, 'over', 'тонко и колко']],
    kick: [[10, 'low', 'как есть'], [30, 'ok', 'гул убран'], [150, 'over', 'кик без низа']] },
  lctype: { all: [['48 dB/oct', 'ok', 'ниже частоты почти ничего', 'круто'], ['12 dB/oct', 'ok', 'низ уходит плавно', 'мягко']] },
  pkfreq: { pad: [[100, 'low', 'низ пэда', 'мимо'], [350, 'ok', 'гул 250…500 Hz'], [5000, 'low', 'верх пэда', 'мимо']],
    bass: [[50, 'low', 'самый низ', 'мимо'], [300, 'ok', 'муть 250…400 Hz'], [3000, 'low', 'верх баса', 'мимо']],
    hats: [[300, 'low', 'низ хэтов', 'мимо'], [8000, 'ok', 'резкость 6…10 kHz'], [15000, 'low', 'воздух', 'мимо']],
    kick: [[60, 'low', 'низ кика', 'мимо'], [400, 'ok', 'картон 300…500 Hz'], [8000, 'low', 'верх', 'мимо']] },
  pkgain: { all: [[-12, 'over', 'в звуке дыра', 'много'], [-3, 'ok', 'чище, звук тот же'], [9, 'over', 'бубнит или режет', 'много']] },
  pkq: { all: [[0.3, 'low', 'задевает соседей', 'широко'], [2, 'ok', 'аккуратно'], [12, 'over', 'один тон', 'узко']] },
  hcfreq: { pad: [[1200, 'over', 'глухо, как за стеной'], [12000, 'ok', 'уходит назад'], [22000, 'ok', 'как есть', 'без среза']],
    bass: [[150, 'over', 'только гул'], [2000, 'ok', 'без шипения'], [22000, 'ok', 'как есть', 'без среза']],
    hats: [[2000, 'over', 'хэтов не слышно'], [12000, 'ok', 'мягче'], [22000, 'ok', 'как есть', 'без среза']],
    kick: [[200, 'over', 'без щелчка'], [5000, 'ok', 'щелчок мягче'], [22000, 'ok', 'как есть', 'без среза']] },
};

/* ── фразы ── */
const where = f => (f < 60 ? 'саб' : f < 250 ? 'низ' : f < 500 ? 'гул' : f < 2000 ? 'середина' : f < 6000 ? 'верх' : 'воздух');
const nb = v => (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(Math.round(v));
const dd = v => (v === null ? 'почти нет звука' : v < -30 ? 'убрано почти всё' : D.fmtDb(Math.round(v * 10) / 10));
const LC_TXT = {
  low: { pad: 'низ пэда остаётся и спорит с басом. Гид: 150…300 Hz.', bass: 'бас и саб спорят за самый низ. Гид: 80…120 Hz, если саб на своей дорожке.', hats: 'низ хэтам не нужен. Гид: 300…500 Hz.', kick: 'ниже 25 Hz почти ничего не убрано. Гид: 25…30 Hz.' },
  ok: { pad: 'Басу и кику свободнее. Пэд легче и тише: громкость верни фейдером, если нужно.', bass: 'Самый низ теперь у саба, бас ему не мешает.', hats: 'Хэты чистые: низ им не нужен.', kick: 'Убран только гул, которого не слышно. Удар на месте.' },
  over: { pad: 'Пэд тонкий: срез задел его тело.', bass: 'Бас без тела: срез забрал его основной тон.', hats: 'Хэты тонкие и колючие.', kick: 'Кик без низа: остался щелчок.' },
};
function verdict(id, k, st, res, side) {
  const v = fmt(id, st.p[id]), [, gen] = NAME[st.kind], p = st.p;
  if (id === 'lcfreq') {
    const lowTxt = res.low === null ? 'Внизу у партии почти нет звука, поэтому разница маленькая.' : `Низ до 150 Hz: ${dd(res.low)}.`;
    return `Low Cut ${v}: ${LC_TXT[k][st.kind]} ${lowTxt}`;
  }
  if (id === 'lctype') return p.lctype === '48 dB/oct' ? '48 dB/oct: ниже частоты почти ничего не остаётся. Гид так советует для баса, кика и хэтов.'
    : '12 dB/oct: низ уходит плавно, звук теплее. Гид так советует для пэда и саба.';
  if (id === 'pkfreq') {
    if (Math.abs(p.pkgain) < 0.05) return `Peak Freq ${v}: Gain стоит на 0 dB, колокол ничего не меняет.`;
    const [a, b] = pkRange(st.kind, p), verb = p.pkgain < 0 ? 'режут' : 'поднимают';
    return k === 'ok' ? `Peak Freq ${v} (${where(p.pkfreq)}): здесь у ${gen} чаще всего ${verb} в проектах из твоей папки, ${hzTxt(a)}…${hzTxt(b)}.`
      : `Peak Freq ${v} (${where(p.pkfreq)}): у ${gen} здесь ${verb} редко. В проектах из твоей папки чаще ${hzTxt(a)}…${hzTxt(b)}.`;
  }
  if (id === 'pkgain') {
    const z = Z[st.kind], g = p.pkgain;
    if (res.pkQuiet && k !== 'low') return `Peak Gain ${v} на ${hzTxt(p.pkfreq)}: у ${gen} там почти нет звука, поэтому разницы почти не слышно. Перенеси Peak Freq туда, где у партии звук.`;
    if (k === 'low') return `Peak Gain ${v}: почти ничего не меняет. Чтобы услышать, поставь −3 dB.`;
    if (k === 'ok') return g < 0 ? `Вырез ${v} на ${hzTxt(p.pkfreq)}: ${where(p.pkfreq)} ${gen} тише, звук чище. Профи режут на ${nb(z.g[1])}…${nb(z.g[0])} dB.`
      : `Подъём ${v} на ${hzTxt(p.pkfreq)}: ${where(p.pkfreq)} ${gen} заметнее. Профи поднимают на ${nb(z.g[2])}…${nb(z.g[3])} dB.`;
    return side === 'left' ? `Вырез ${v}: в звуке дыра. Профи режут не глубже ${nb(z.g[0])} dB.`
      : `Подъём ${v}: много, звук ${p.pkfreq < 1000 ? 'бубнит' : 'режет уши'}. Профи поднимают не больше ${nb(z.g[3])} dB.`;
  }
  if (id === 'pkq') return { low: `Q ${v}: колокол очень широкий и задевает соседние частоты.`, ok: `Q ${v}: колокол средней ширины. Гид советует для вырезов Q около 1.5…2.`,
    over: `Q ${v}: узкий колокол. Так ищут и вырезают один звенящий тон.` }[k];
  if (p.hcfreq >= 20000) return `High Cut ${v}: верх не трогаем.`;
  return k === 'over' ? `High Cut ${v}: звук ${gen} глухой. Верх от 2 kHz: ${dd(res.high)}.`
    : `High Cut ${v}: ${st.kind === 'pad' ? 'пэд темнее и уходит назад, как советует гид: 10…14 kHz.' : 'звук чуть мягче.'} Верх от 2 kHz: ${dd(res.high)}.`;
}
function hint(id, st) {
  return (id === 'pkfreq' || id === 'pkq') && Math.abs(st.p.pkgain) < 0.05 ? 'Сначала поставь Peak Gain, например −3 dB: тогда слышно, где колокол.' : '';
}
function readout(res, st) {
  return [`Низ до 150 Hz: <b>${e(dd(res.low))}</b>`, `Середина: <b>${e(dd(res.mid))}</b>`, `Верх от 2 kHz: <b>${e(dd(res.high))}</b>`,
    `Громкость ${e(NAME[st.kind][1])}: <b>${e(D.fmtDb(Math.round(res.total * 10) / 10))}</b>`];
}
const TAG = { lcfreq: { over: 'тонко' }, pkfreq: { low: 'мимо' }, pkgain: { low: 'едва слышно' }, pkq: { low: 'широко', over: 'узко' }, hcfreq: { over: 'глухо' } };

D.eqLab = function (host, opts) {
  const DC = Object.fromEntries(D.DEV['eq-eight'].controls.map(c => [c.id, c]));
  const C = { lcfreq: { ...DC.lcfreq, name: 'Low Cut' }, lctype: { ...DC.lctype, name: 'Тип', title: 'Крутизна Low Cut' },
    pkfreq: { ...DC.pkfreq, name: 'Freq', title: 'Peak Freq' }, pkgain: { ...DC.pkgain, name: 'Gain', title: 'Peak Gain' }, pkq: { ...DC.pkq, name: 'Q', title: 'Peak Q' },
    hcfreq: { ...DC.hcfreq, name: 'High Cut', range: '10 Hz…22 kHz, здесь 12 dB/oct' } };
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt, snap, zones, legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout,
    tag: (id, k) => (TAG[id] && TAG[id][k]) || '',
    kinds: ['pad', 'bass', 'hats', 'kick'].map(id => ({ id, t: NAME[id][0] })), kindsLabel: 'Какая партия', color: kind => D.PART_COLOR[kind], devName: 'EQ',
    toggle: { key: 'ctx', term: 'intrack', label: 'В треке', sub: 'вместе с остальными партиями', keep: true },
    signal: kind => signal(kind), process, audio,
    draw: (cv, o) => drawSpec(cv, { inAvg: o.sig.avg, outAvg: o.bypass ? null : o.res.out, fine: o.bypass ? null : o.res.fine, rest: o.st.p.ctx ? rest(o.st.kind).avg : null,
      color: D.PART_COLOR[o.st.kind], mini: o.mini, p: o.st.p }),
    legendItems: [['background:repeating-linear-gradient(90deg,rgba(255,255,255,.5) 0 3px,transparent 3px 6px);height:2px', 'до'], ['lc', 'после'],
      ['background:#ffc93c;height:3px', 'кривая EQ'], ['background:rgba(255,255,255,.14)', 'остальной трек (если «В треке»)']],
    line: () => ({}), full: 1,
    note: 'Звук и картинка сделаны в браузере и показывают принцип: средний спектр партии за два такта. High Cut здесь 12 dB/oct. Второй колокол и полки EQ Eight в уроке не показаны, они работают так же.',
  });
};
D.eqSim = { process, audio, fmt, signal, rest, drawSpec, Z, FLAT, hzTxt };
})();
