/* Новый дизайн: мост между настоящей лабораторией (js/lab/lab-core.js + lab-player.js) и картинками дизайна (viz.js).
   Здесь: общий звук мини-трека, имена партий по-русски, «где живёт партия» из настоящего спектра, подписи споров,
   низ по времени (кик против саба и баса) из настоящих огибающих, и D.snd поверх LabPlayer (оболочка урока глушит звук при смене шага). */
(function () {
'use strict';
const D = window.D = window.D || {};
const L = window.LabCore, P = window.LabPlayer;
const SR = 44100;
const e = s => D.esc(s);

/* имя партии: как есть, в винительном (закрывает бас) и в родительном (у баса, фейдер баса) */
const NAMES = {
  kick: ['Кик', 'кик', 'кика'], sub: ['Саб', 'саб', 'саба'], bass: ['Бас', 'бас', 'баса'], clap: ['Клэп', 'клэп', 'клэпа'],
  hats: ['Хэты', 'хэты', 'хэтов'], pad: ['Пэд', 'пэд', 'пэда'], lead: ['Лид', 'лид', 'лида'], pluck: ['Плак', 'плак', 'плака'],
};
const name = id => NAMES[id][0], acc = id => NAMES[id][1], gen = id => NAMES[id][2];

let raw = null, base = null;
const getRaw = () => (raw = raw || L.synthAll(SR));
/* исходный трек (все ручки по умолчанию) — для карты «кто где живёт» */
const baseRender = () => (base = base || L.render(getRaw(), L.defaultState(), SR));
const render = (state, cache) => L.render(getRaw(), state, SR, cache);

/* где живёт партия: полосы 1/3 октавы не тише 20 dB от самой громкой, соседние склеены. s — сила 0…1 для заливки */
const LIVE_DB = 20;
function bandsOf(id, maxHz = 20000) {
  const av = baseRender().avg[id], B = L.BANDS;
  let top = -Infinity;
  for (const v of av) if (v > top) top = v;
  const out = [];
  let run = null;
  B.forEach((b, k) => {
    const s = (av[k] - (top - LIVE_DB)) / LIVE_DB;
    if (s >= 0 && b.lo < maxHz) {
      if (run) { run[1] = b.hi; run.sum += s; run.n++; } else run = Object.assign([b.lo, b.hi, 0], { sum: s, n: 1 });
    } else if (run) { out.push(run); run = null; }
  });
  if (run) out.push(run);
  return out.map(r => [Math.round(r[0]), Math.round(Math.min(r[1], maxHz)), Math.min(1, r.sum / r.n)]);
}

/* спор из движка → зона на карте дизайна */
const pairKey = p => p.masker + '>' + p.masked;
const pairLabel = p => (p.kind === 'time' ? `${name(p.masker)} глушит удар кика` : `${name(p.masker)} закрывает ${acc(p.masked)}`);
const toZone = p => ({ a: p.masker, b: p.masked, lo: Math.round(p.lo), hi: Math.round(p.hi), label: pairLabel(p), key: pairKey(p), kind: p.kind });
/* низ (до 250 Hz) — тема модуля «Кик и бас не спорят»; середина — следующие уроки */
const isLow = p => p.kind === 'time' || p.lo < 250;

/* ── низ по времени: настоящие огибающие ниже 160 Hz, первый такт петли ── */
const LO_DB = -45, HI_DB = -10;
const lvl = db => Math.max(0, Math.min(1, (db - LO_DB) / (HI_DB - LO_DB)));
function lowTimeline(r, w, uid) {
  const h = w < 500 ? 170 : 200, top = 28, bot = h - 26, H = bot - top;
  const n = Math.floor(r.lows.kick.length / L.BARS);           /* один такт */
  const cols = Math.min(n, Math.max(60, Math.round(w / 2))), per = n / cols;
  const pick = (arr, c) => { let m = -Infinity; for (let i = Math.floor(c * per); i < Math.min(n, Math.floor((c + 1) * per) + 1); i++) if (arr[i] > m) m = arr[i]; return m; };
  const kick = [], low = [], hit = [];
  /* штрихуем только то, что движок признал спором (как в задании и на карте), а не отдельные 5 ms на краю удара */
  const sp = new Set(r.low.pairs.map(p => p.masker));
  const cs = sp.has('sub') && r.low.clash.sub, cb = sp.has('bass') && r.low.clash.bass;
  for (let c = 0; c < cols; c++) {
    kick.push(lvl(pick(r.lows.kick, c)));
    low.push(lvl(Math.max(pick(r.lows.sub, c), pick(r.lows.bass, c))));
    let bad = false;
    for (let i = Math.floor(c * per); i < Math.min(n, Math.floor((c + 1) * per) + 1); i++) if ((cs && cs[i]) || (cb && cb[i])) bad = true;
    hit.push(bad);
  }
  const X = i => (i / (cols - 1) * w).toFixed(1), Y = v => (bot - v * H).toFixed(1);
  const area = arr => `M0 ${bot} ` + arr.map((v, i) => `L${X(i)} ${Y(v)}`).join(' ') + ` L${w} ${bot} Z`;
  const clash = hit.map((b, i) => (b ? `<rect x="${X(i)}" y="${top}" width="${(w / cols + 0.6).toFixed(1)}" height="${H}" fill="url(#lh${uid})"/>` : '')).join('');
  const beats = [0, 1, 2, 3].map(b => {
    const xx = (b * w / 4).toFixed(1);
    return `<line x1="${xx}" y1="${top}" x2="${xx}" y2="${bot}" stroke="rgba(255,255,255,.12)"/><text x="${+xx + 4}" y="${h - 8}" fill="#9290a2" font-size="11" font-weight="700">доля ${b + 1}</text>`;
  }).join('');
  const any = hit.some(Boolean);
  const lab = any
    ? `<text x="8" y="${top - 10}" fill="#ff7b7b" font-size="12" font-weight="700">красное: кик и низ звучат вместе, удар тонет</text>`
    : `<text x="8" y="${top - 10}" fill="#bdbbc9" font-size="12" font-weight="700">саб и бас уступают каждому удару</text>`;
  return `<svg class="d-lowtl" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${e(any ? 'Кик и низ звучат одновременно' : 'Низ проседает на каждом ударе кика')}">
    <defs><pattern id="lh${uid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="rgba(220,60,61,.10)"/><line x1="0" y1="0" x2="0" y2="6" stroke="rgba(220,60,61,.55)" stroke-width="2"/></pattern></defs>
    ${beats}${clash}
    <path d="${area(low)}" fill="${D.PART_COLOR.bass}" fill-opacity=".55" stroke="${D.PART_COLOR.bass}" stroke-width="2"/>
    <path d="${area(kick)}" fill="${D.PART_COLOR.kick}" fill-opacity=".75" stroke="#101015" stroke-width="2"/>
    <line x1="0" y1="${bot}" x2="${w}" y2="${bot}" stroke="rgba(255,255,255,.2)"/>
    ${lab}<rect class="ph" x="-4" y="${top}" width="2" height="${H}" fill="#fff"/></svg>`;
}

/* одинаковая громкость для сравнения А/Б: подгоняем Б под А по среднему уровню (не больше ±6 dB) */
function matched(y, ref) {
  const g = Math.max(0.5, Math.min(2, L.rmsOf(ref) / Math.max(1e-9, L.rmsOf(y))));
  if (Math.abs(g - 1) < 0.01) return y;
  const out = new Float32Array(y.length);
  for (let i = 0; i < y.length; i++) out[i] = Math.max(-1, Math.min(1, y[i] * g));
  return out;
}

D.lab = { L, SR, name, acc, gen, getRaw, baseRender, render, bandsOf, pairKey, pairLabel, toZone, isLow, lowTimeline, matched,
  play: y => P.play(y), set: y => P.set(y), stop: () => P.stop(), playing: () => P.playing(),
  /* позиция внутри одного такта (петля — 2 такта) */
  barPos: () => (P.playing() ? (P.pos() * L.BARS) % 1 : -1) };
/* оболочка урока при смене шага зовёт D.snd.stop() */
if (!D.snd) D.snd = { stop: () => P.stop(), playing: () => P.playing(), pos: () => D.lab.barPos(), update() {}, start: () => false };
})();
