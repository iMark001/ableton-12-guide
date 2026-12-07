/* Новый дизайн: лаборатория Saturator (модуль «Перегруз», урок 1). Экран общий (dyn-lab.js), здесь — что лаборатория знает про Saturator.
   Звук: партия мини-трека (саб, бас, кик) с пиком −6 dB через L.saturate (js/lab/lab-core.js: Drive → кривая → Dry/Wet → Output).
   Картинка как в Live 12.1: кривая с сигналом на ней (мануал: сатурация там, где сигнал заходит в изгиб) + спектр до и после.
   «Как на телефоне» — упрощённая модель маленького динамика: срез ниже 120 Hz (ref/research/D-thirdparty.md: «читаемость на телефоне», 100–120 Hz).
   Ручки — data/devices/saturator.js. Зелёные зоны Drive: средняя половина проектов из папки SORT (ref/research/projects/als_stats.md,
   «Saturator и Drum Buss по партиям»), расширенная до значений гида, где гид шире. */
(function () {
'use strict';
const D = window.D, e = D.esc, LB = D.lab, L = LB.L, SR = LB.SR;
const KNOBS = ['drive', 'type', 'output', 'drywet'];
const PHONE = 120, FC = L.BANDS.map(b => b.c), BEND = '#ffc93c';
const NAME = { sub: ['Саб', 'саба', 'саб'], bass: ['Бас', 'баса', 'бас'], kick: ['Кик', 'кика', 'кик'] };
/* Drive: зелёная зона [от, до]; Dry/Wet: ниже — почти без обработки */
const Z = { sub: { drive: [2, 7], dw: 30 }, bass: { drive: [4, 8], dw: 50 }, kick: { drive: [2, 8], dw: 40 } };
const HARSH = new Set(['Sinoid Fold', 'Digital Clip']);
const OFF = { type: 'Analog Clip', drive: 0, output: 0, drywet: 100 };

/* ── звук и спектры ── */
const toDb = a => 10 * Math.log10(Math.max(a, 1e-12));
const power = (avg, f) => avg.reduce((s, v, k) => (f(FC[k]) ? s + Math.pow(10, v / 10) : s), 0);
const specOf = x => L.avgSpectrum(L.spectrogram(x, SR));
const sigs = {};
function signal(kind) {
  if (!sigs[kind]) {
    const raw = LB.getRaw()[kind], k = L.dbToGain(-6) / Math.max(L.peakOf(raw), 1e-9), full = Float32Array.from(raw, v => v * k);
    const wave = full.slice(0, Math.round(2 * L.BEAT * SR)), avg = specOf(wave);
    sigs[kind] = { kind, full, wave, avg, peak: L.peakOf(wave), rms: L.rmsOf(wave), all: power(avg, () => true) };
    sigs[kind].crest = L.gainToDb(sigs[kind].peak / sigs[kind].rms);
  }
  return sigs[kind];
}
const rel = (sig, avg, f) => toDb(power(avg, f)) - toDb(sig.all);
const isPhone = f => f >= PHONE, isHigh = f => f >= 2000;
/* громкость без ручки Output: Output — чистая громкость после смеси, поэтому громкость = эта + Output */
const lcache = new Map();
function loudNoOut(sig, p) {
  const key = sig.kind + p.type + p.drive + p.drywet;
  if (!lcache.has(key)) { if (lcache.size > 200) lcache.clear(); lcache.set(key, L.gainToDb(L.rmsOf(L.saturate(sig.wave, { ...p, output: 0 })) / sig.rms)); }
  return lcache.get(key);
}
const matchedOut = (sig, p) => Math.max(-36, Math.min(0, Math.round(-loudNoOut(sig, p) * 2) / 2));
function process(sig, p) {
  const y = L.saturate(sig.wave, p), avg = specOf(y), lo = loudNoOut(sig, p);
  return { y, avg, phone: rel(sig, avg, isPhone), phone0: rel(sig, sig.avg, isPhone), hi: rel(sig, avg, isHigh), hi0: rel(sig, sig.avg, isHigh),
    loud: lo + p.output, matched: matchedOut(sig, p), driven: sig.peak * L.dbToGain(p.drive),
    dense: sig.crest - L.gainToDb(L.peakOf(y) / Math.max(L.rmsOf(y), 1e-9)) };
}
const acache = new Map();
function audio(kind, p, bypass) {
  const key = kind + bypass + JSON.stringify(p);
  if (!acache.has(key)) {
    if (acache.size > 24) acache.delete(acache.keys().next().value);
    const x = signal(kind).full, y = bypass ? x : L.saturate(x, p), z = p.phone ? L.lowCut(y, PHONE, SR) : y;
    acache.set(key, Float32Array.from(z, v => Math.max(-1, Math.min(1, v))));
  }
  return acache.get(key);
}

/* ── картинка: слева кривая с сигналом на ней, справа спектр до и после ── */
function fit(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(10, cv.clientWidth), h = Math.max(10, cv.clientHeight);
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  return { g, w, h };
}
const R = 2.4, YM = 1.15;
const bent = (type, x) => Math.abs(L.satCurve(type, x) - x) > 0.05 * Math.abs(x) + 1e-4;
function drawCurve(g, x0, W, H, o) {
  const p = o.st.p, mini = o.mini, pad = mini ? 4 : 8, top = mini ? 4 : 22, bot = mini ? 4 : 18;
  const px = x => x0 + pad + (x + R) / (2 * R) * (W - 2 * pad), py = y => top + (YM - y) / (2 * YM) * (H - top - bot);
  g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(x0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(px(0), py(YM)); g.lineTo(px(0), py(-YM)); g.moveTo(px(-R), py(0)); g.lineTo(px(R), py(0)); g.stroke();
  g.setLineDash([3, 3]); g.strokeStyle = 'rgba(255,255,255,.16)';
  [1, -1].forEach(v => { g.beginPath(); g.moveTo(px(-R), py(v)); g.lineTo(px(R), py(v)); g.stroke(); });
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(px(-YM), py(-YM)); g.lineTo(px(YM), py(YM)); g.stroke(); g.setLineDash([]);
  const seg = (a, b, col, lw, f) => { g.beginPath(); for (let i = 0; i <= 80; i++) { const x = a + (b - a) * i / 80; i ? g.lineTo(px(x), py(f(x))) : g.moveTo(px(x), py(f(x))); } g.strokeStyle = col; g.lineWidth = lw; g.stroke(); };
  const f = x => L.satCurve(p.type, x, p.bassthr);
  seg(-R, R, o.bypass ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.5)', mini ? 1.2 : 2, f);
  /* сигнал на кривой: прямой участок — цвет партии, изгиб — оранжевый (тут обертоны) */
  const a = Math.min(R, o.sig.peak * (o.bypass ? 1 : L.dbToGain(p.drive))), lw = mini ? 3 : 5, N = 60;
  for (let i = 0; i < N; i++) {
    const x1 = -a + 2 * a * i / N, x2 = -a + 2 * a * (i + 1) / N, xm = (x1 + x2) / 2;
    seg(x1, x2, o.bypass || !bent(p.type, xm) ? o.color : BEND, lw, o.bypass ? x => x : f);
  }
  if (!o.bypass && o.sig.peak * L.dbToGain(p.drive) > R) { g.fillStyle = BEND; g.beginPath(); g.moveTo(px(R) - 1, py(f(R)) - 7); g.lineTo(px(R) - 1, py(f(R)) + 7); g.lineTo(px(R) - 8, py(f(R))); g.fill(); }
  if (mini) return;
  g.font = '600 10px Manrope, sans-serif'; g.fillStyle = 'rgba(236,235,243,.6)'; g.textAlign = 'left';
  g.fillText(o.bypass ? 'Без Saturator' : p.type, x0 + 6, 13);
  g.textAlign = 'right'; g.fillText('0 dB', x0 + W - 4, py(1) - 3); g.fillText('вход →', x0 + W - 4, H - 5);
}
const F0 = 25, F1 = 16000;
const BANDS = [[25, 60, 'Саб'], [60, 250, 'Низ'], [250, 500, 'Гул'], [500, 2000, 'Середина'], [2000, 6000, 'Верх'], [6000, 16000, 'Воздух']];
/* спектр в полосе холста: { inAvg, outAvg (null — без устройства), phone (true — затемнить, false — пунктир, нет — ничего), color, mini } */
function drawSpec(g, x0, W, H, o) {
  const mini = o.mini, top = mini ? 4 : 22, bot = mini ? 4 : 18, ph = H - top - bot, narrow = W < 300;
  const x = f => x0 + Math.log(Math.max(f, F0) / F0) / Math.log(F1 / F0) * W;
  const peak = Math.max(...o.inAvg), y = db => top + Math.min(1, Math.max(0, (peak + 3 - db) / 80)) * ph;
  BANDS.forEach(([a, b, s], i) => {
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.02)' : 'rgba(255,255,255,.045)'; g.fillRect(x(a), top, x(b) - x(a), ph);
    if (!mini && !narrow) { g.fillStyle = 'rgba(236,235,243,.5)'; g.font = '600 10px Manrope, sans-serif'; g.textAlign = 'center'; g.fillText(s, (x(a) + x(b)) / 2, 13); }
  });
  if (!mini) {
    g.font = '600 10px Manrope, sans-serif'; g.textAlign = 'center';
    (narrow ? [[100, '100'], [1000, '1k'], [10000, '10k']] : [[50, '50'], [100, '100'], [200, '200'], [500, '500'], [1000, '1k'], [2000, '2k'], [5000, '5k'], [10000, '10k']])
      .forEach(([f, s]) => { g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x(f), top, 1, ph); g.fillStyle = 'rgba(236,235,243,.55)'; g.fillText(s, x(f), H - 5); });
  }
  const path = (a, fill) => {
    g.beginPath(); a.forEach((v, k) => (k ? g.lineTo(x(FC[k]), y(v)) : g.moveTo(x(FC[k]), y(v))));
    if (fill) { g.lineTo(x(FC[FC.length - 1]), top + ph); g.lineTo(x(FC[0]), top + ph); g.closePath(); }
  };
  if (o.outAvg) { path(o.outAvg, true); g.globalAlpha = 0.28; g.fillStyle = o.color; g.fill(); g.globalAlpha = 1; path(o.outAvg); g.strokeStyle = o.color; g.lineWidth = mini ? 1.5 : 2; g.stroke(); }
  path(o.inAvg); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.setLineDash([3, 3]); g.stroke(); g.setLineDash([]);
  /* «Как на телефоне»: всё ниже 120 Hz затемнено, этого телефон не играет */
  if (o.phone === true) {
    g.fillStyle = 'rgba(8,8,12,.62)'; g.fillRect(x0, top, x(PHONE) - x0, ph);
    g.strokeStyle = 'rgba(236,235,243,.5)'; g.beginPath(); g.moveTo(x(PHONE), top); g.lineTo(x(PHONE), top + ph); g.stroke();
    if (!mini) { g.fillStyle = 'rgba(236,235,243,.8)'; g.font = '700 10px Manrope, sans-serif'; g.textAlign = 'left'; g.fillText('← телефон', x(PHONE) + 4, top + 11); g.fillText('не играет', x(PHONE) + 4, top + 23); }
  } else if (o.phone === false) { g.setLineDash([2, 3]); g.strokeStyle = 'rgba(236,235,243,.35)'; g.beginPath(); g.moveTo(x(PHONE), top); g.lineTo(x(PHONE), top + ph); g.stroke(); g.setLineDash([]); }
}
function draw(cv, o) {
  const { g, w, h } = fit(cv), cw = Math.round(o.mini ? Math.min(h * 1.15, w * 0.32) : Math.min(h * 0.95, w * 0.36)), gap = o.mini ? 6 : 10;
  drawCurve(g, 0, cw, h, o);
  drawSpec(g, cw + gap, w - cw - gap, h, { inAvg: o.sig.avg, outAvg: o.bypass ? null : o.res.avg, phone: !!o.st.p.phone, color: o.color, mini: o.mini });
}

/* ── ручки ── */
const fmt = (id, v) => (id === 'type' ? String(v) : id === 'drywet' ? `${Math.round(v)} %` : D.fmtDb(Math.round(v * 10) / 10));
const snap = (id, v) => (id === 'drywet' ? Math.round(v) : Math.round(v * 2) / 2);
let cur = null; /* состояние лаборатории: нужно зонам и мини-картинкам Output, они зависят от Drive */
const outZone = v => { const l = loudNoOut(signal(cur.kind), cur.p) + v; return l > 1.5 ? 'over' : l < -1.5 ? 'low' : 'ok'; };
function zones(id, c, st) {
  const z = Z[st.kind];
  if (id === 'drive') return [[c.min, z.drive[0], 'low'], [z.drive[0], z.drive[1], 'ok'], [z.drive[1], c.max, 'over']];
  if (id === 'type') return L.SAT_TYPES.map(t => (HARSH.has(t) ? 'over' : 'ok'));
  if (id === 'output') { const lo = loudNoOut(signal(st.kind), st.p); return [[c.min, -lo - 1.5, 'low'], [-lo - 1.5, -lo + 1.5, 'ok'], [-lo + 1.5, c.max, 'over']]; }
  return [[c.min, z.dw, 'low'], [z.dw, c.max, 'ok']];
}
const LEGEND = { drive: ['меньше: чище', 'в самый раз', 'больше: грязнее'], type: ['мягкие и плотные', '', 'жёсткие'], output: ['тише', 'как было', 'громче'], drywet: ['исходный звук', '', 'только обработка'] };
const LR = {
  drive: ['меньше Drive: чище и тише', 'больше Drive: обертонов больше, звук громче'], type: ['к Analog Clip и Soft Sine: мягче', 'к Sinoid Fold и Digital Clip: жёстче'],
  output: ['тише', 'громче'], drywet: ['больше исходного звука', 'больше обработанного'],
};
const OUT_T = { over: 'громче: кажется лучше', ok: 'громкость как была', low: 'тише' };
const MINI = {
  drive: { sub: [[0, 'low', 'чистый синус'], [5, 'ok', 'слышно на телефоне'], [15, 'over', 'рычит и хрипит']],
    bass: [[0, 'low', 'как есть'], [6, 'ok', 'плотнее'], [18, 'over', 'грязь']], kick: [[0, 'low', 'как есть'], [5, 'ok', 'плотнее'], [18, 'over', 'хрустит']] },
  type: { all: [['Soft Sine', 'ok', 'мягко'], ['Analog Clip', 'ok', 'плотно'], ['Digital Clip', 'over', 'жёстко', 'жёстко']] },
  output: { get all() { const m = matchedOut(signal(cur.kind), cur.p); return [Math.min(0, m + 6), m, Math.max(-36, m - 6)].map(v => { const k = outZone(v); return [v, k, OUT_T[k], k === 'over' ? 'громко' : '']; }); } },
  drywet: { all: [[15, 'low', 'почти исходный звук'], [60, 'ok', 'параллельно'], [100, 'ok', 'только обработка', 'полностью']] },
};

/* ── фразы ── */
const lv = v => (v < -90 ? 'нет звука' : `${v < 0 ? '−' : ''}${Math.abs(Math.round(v))} dB`);
const r1 = v => Math.round(v * 10) / 10;
const TYPE_TXT = {
  'Analog Clip': 'до порога звук идёт прямо, дальше плавный изгиб. Плотно, как перегруженный пульт.',
  'Soft Sine': 'самая мягкая кривая: понемногу гнёт весь сигнал. Тепло без жёсткой грязи.',
  'Bass Shaper': 'сделана для 808 и баса: на большом Drive спектр ровнее, чем у Analog Clip (мануал). Здесь порог −50 dB: мягко.',
  'Medium Curve': 'изгиб средней жёсткости.', 'Hard Curve': 'изгиб жёстче: звук агрессивнее.',
  'Sinoid Fold': 'на верху кривой волна складывается обратно: металлический звук, это для эффектов.',
  'Digital Clip': 'до 0 dB звук не трогает, выше режет ровно. Жёстко: на сабе и басе обычно грубо.',
};
function verdict(id, k, st, res) {
  const v = fmt(id, st.p[id]), [, gen, nom] = NAME[st.kind], p = st.p, z = Z[st.kind];
  if (id === 'drive') {
    if (k === 'low') return `Drive ${v}: сигнал идёт по прямой части кривой, обертонов почти нет. На телефоне: ${lv(res.phone)}.`;
    if (k === 'over') return `Drive ${v}: много. Сигнал далеко за изгибом, ${nom} рычит и хрипит. Сверху грязь: верх от 2 kHz ${lv(res.hi)} (было ${lv(res.hi0)}).`;
    const what = st.kind === 'sub' ? `саб заходит в изгиб и получает обертоны. На телефоне: ${lv(res.phone)} (было ${lv(res.phone0)}).`
      : st.kind === 'bass' ? `пики баса заходят в изгиб: бас плотнее (плотность ${D.fmtDb(r1(res.dense))}) и заметнее в миксе.`
      : `удар кика плотнее (плотность ${D.fmtDb(r1(res.dense))}), обертоны помогают ему читаться на маленьких колонках.`;
    return `Drive ${v}: ${what} Гид и проекты: ${z.drive[0]}…${z.drive[1]} dB.`;
  }
  if (id === 'type') {
    const idle = (p.type === 'Digital Clip' && res.driven <= 1) || (p.type === 'Sinoid Fold' && res.driven <= Math.PI / 2);
    return `${p.type}: ${TYPE_TXT[p.type]}${idle ? ' Сейчас сигнал не дошёл до верха кривой, поэтому разница маленькая: подними Drive.' : ''}`;
  }
  if (id === 'output') {
    const d = `${r1(Math.abs(res.loud))} dB`;
    if (k === 'ok') return `Output ${v}: громкость как без Saturator. Так сравнивать честно: на одной громкости.`;
    return k === 'over' ? `Output ${v}: громче на ${d}. Громче всегда кажется «лучше», это обман слуха. Поставь Output около ${fmt('output', res.matched)}.`
      : `Output ${v}: тише на ${d}. Поставь Output около ${fmt('output', res.matched)}, чтобы сравнить на одной громкости.`;
  }
  if (k === 'low') return `Dry/Wet ${v}: обработки почти не слышно, звучит в основном исходный ${nom}.`;
  if (p.drywet >= 100) return `Dry/Wet 100 %: слышно только обработанный звук.${st.kind === 'sub' ? ' Гид для саба: 30…60 %, чтобы чистый синус остался основой.' : ''}`;
  return `Dry/Wet ${v}: параллельная сатурация. Чистая основа ${gen} остаётся, обертоны добавляются сверху.`;
}
function hint(id, st) {
  const sig = signal(st.kind), lo = loudNoOut(sig, st.p) + st.p.output, m = matchedOut(sig, st.p);
  if (id === 'drive' && lo > 1.5) return `Звук громче на ${r1(lo)} dB: верни громкость ручкой Output, около ${fmt('output', m)}.`;
  if (id === 'output' && Math.abs(lo) > 1.5 && Math.abs(m + st.p.drive) > 1.5) return `Правило «Output ≈ −Drive» примерное. Здесь громкость как без Saturator при Output ${fmt('output', m)}.`;
  return '';
}
function readout(res, st) {
  const ph = st.bypass ? res.phone0 : res.phone, hi = st.bypass ? res.hi0 : res.hi;
  const was = (a, b) => (st.bypass || lv(a) === lv(b) ? '' : ` <span class="d-xs">было ${e(lv(b))}</span>`);
  return [`${D.term('phone', 'На телефоне')}: <b>${e(lv(ph))}</b>${was(ph, res.phone0)}`, `Громкость: <b>${e(D.fmtDb(st.bypass ? 0 : r1(res.loud)))}</b>`,
    `Верх от 2 kHz: <b>${e(lv(hi))}</b>${was(hi, res.hi0)}`, `${D.term('density', 'Плотность')}: <b>${e(D.fmtDb(st.bypass ? 0 : r1(res.dense)))}</b>`];
}
const TAG = { drive: { low: 'почти чисто', over: 'грязь' }, type: { over: 'жёстко' }, output: { over: 'громче', low: 'тише' }, drywet: { low: 'почти без обработки' } };

D.satLab = function (host, opts) {
  cur = opts.state;
  const DC = Object.fromEntries(D.DEV.saturator.controls.map(c => [c.id, c]));
  const C = { drive: { ...DC.drive, name: 'Drive' }, type: { ...DC.type, name: 'Тип', title: 'Curve Type', opts: L.SAT_TYPES, range: '8 кривых; здесь 7, Waveshaper со своими ручками не показан' },
    output: { ...DC.output, name: 'Output' }, drywet: { ...DC.drywet, name: 'Dry/Wet' } };
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt, snap, zones, legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout,
    tag: (id, k) => (TAG[id] && TAG[id][k]) || '',
    kinds: ['sub', 'bass', 'kick'].map(id => ({ id, t: NAME[id][0] })), kindsLabel: 'Какая партия', color: kind => D.PART_COLOR[kind], devName: 'Saturator',
    toggle: { key: 'phone', term: 'phone', label: 'Как на телефоне', sub: 'самый низ не звучит', keep: true },
    signal: kind => signal(kind), process, audio, draw: (cv, o) => draw(cv, { ...o, color: D.PART_COLOR[o.st.kind] }),
    legendItems: [['background:repeating-linear-gradient(90deg,rgba(255,255,255,.5) 0 3px,transparent 3px 6px);height:2px', 'до'], ['lc', 'после'],
      [`background:${BEND}`, 'сигнал на изгибе: тут обертоны'], ['background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.25)', 'телефон не играет']],
    line: () => ({}), full: 1,
    note: 'Звук и картинка сделаны в браузере и показывают принцип. Партия входит в Saturator с пиком −6 dB: тише вход, меньше обертонов при той же ручке Drive. Телефон здесь упрощён: всё ниже 120 Hz убрано. Кривые похожи на Live, но не точь-в-точь.',
  });
};
D.satSim = { process, audio, fmt, signal, draw, OFF, Z, PHONE, matchedOut, fit, drawSpec, specOf, power };
})();
