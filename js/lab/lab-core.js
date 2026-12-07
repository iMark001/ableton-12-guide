/* Лаборатория сведения: чистые функции (UMD: браузер window.LabCore, node require). 06.12.2026.
   Мини-трек 122 BPM (Deep House, как на странице жанров), 2 такта, ля минор (Am | F): 8 партий синтезом в JS, без файлов.
   Обработка партии: Low Cut (как EQ Eight, 48 dB/oct) → Compressor → сайдчейн от кика → фейдер.
   Мастер: громкость → Limiter (по желанию) → всё выше 0 dB срезается (так звучит перегрузка в колонках и в файле).
   Анализ: огибающая, спектр по полосам во времени, «спор» партий: две партии одинаково громкие в одной полосе в один момент.
   Это упрощённая модель принципа, а не копия устройств Live: цифры в Live подбирают на слух и по индикаторам. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const BPM = 122, BARS = 2, BEAT = 60 / BPM, LOOP_SEC = BARS * 4 * BEAT;
const ROOTS = [45, 41]; /* A2, F2 — корни аккордов по тактам */
const PARTS = [
  { id: 'kick', name: 'Кик', color: '#ffc93c', peak: -9, hit: true, role: 'Удар на каждую долю: низ 50–100 Hz и щелчок 2–5 kHz.' },
  { id: 'sub', name: 'Саб', color: '#ff8a1f', peak: -15, role: 'Самый низ, 40–60 Hz: его больше чувствуешь, чем слышишь.' },
  { id: 'bass', name: 'Бас', color: '#f472b6', peak: -15, role: 'Басовая линия между ударами кика, 80–400 Hz.' },
  { id: 'clap', name: 'Клэп', color: '#60a5fa', peak: -14, hit: true, role: 'Хлопок на 2 и 4, 1–3 kHz.' },
  { id: 'hats', name: 'Хэты', color: '#34d399', peak: -21, hit: true, role: 'Тиканье 16-ми, верх 7–14 kHz.' },
  { id: 'pad', name: 'Пэд', color: '#a78bfa', peak: -16, bg: true, role: 'Аккорды фоном, заполняет середину 100 Hz–2 kHz.' },
  { id: 'lead', name: 'Лид', color: '#f87171', peak: -18, role: 'Главная мелодия, 400 Hz–4 kHz.' },
  { id: 'pluck', name: 'Плак', color: '#22d3ee', peak: -20, role: 'Короткие щипки-арпеджио, 400 Hz–4 kHz.' },
];
const IDS = PARTS.map(p => p.id);
const SIDECHAIN = { thr: -30, ratio: 4, atk: 1, rel: 160, knee: 0 };
const LIMIT_CEIL = -0.3;

const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const dbToGain = d => Math.pow(10, d / 20);
const gainToDb = g => 20 * Math.log10(Math.max(Math.abs(g), 1e-9));
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2147483648 - 1; };
}
const loopLen = sr => Math.round(LOOP_SEC * sr);
function add(b, i, v) { b[i % b.length] += v; }
function scaled(x, g) { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * g; return y; }
function peakOf(x) { let m = 0; for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > m) m = a; } return m; }
function rmsOf(x) { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, x.length)); }

/* Петля играет по кругу: фильтр и компрессор должны входить в неё «прогретыми». Считаем дважды, берём второй круг. */
function steady(fn, ...xs) {
  const n = xs[0].length;
  const twice = xs.map(x => { const y = new Float32Array(n * 2); y.set(x); y.set(x, n); return y; });
  const r = fn(...twice);
  const cut = a => a.slice(n);
  return r instanceof Float32Array ? cut(r) : Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v instanceof Float32Array ? cut(v) : v]));
}

/* ---------- фильтры ---------- */
function biquadCoefs(type, f, q, sr) {
  const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
  else if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; } /* полосовой, 0 dB в центре */
  const a0 = 1 + al;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: -2 * cs / a0, a2: (1 - al) / a0 };
}
const biquad = (x, type, f, q, sr) => runBiquad(x, biquadCoefs(type, f, q, sr));
function runBiquad(x, c) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}
/* Low Cut 48 dB/oct: четыре фильтра по 12 dB/oct подряд (Баттерворт 8-го порядка) */
const BUTTER8 = [0.5098, 0.6013, 0.9000, 2.5629];
function lowCut(x, f, sr) {
  if (!(f > 0)) return x;
  return steady(y => BUTTER8.reduce((s, q) => biquad(s, 'hp', f, q, sr), y), x);
}
/* EQ Eight (мануал Live 12): Low Cut 48 или 12 dB/oct, колокол Peak (формулы RBJ: на своей частоте ровно Gain),
   High Cut 12 dB/oct. p: { lcfreq, lctype, pkfreq, pkgain, pkq, hcfreq }. Low Cut до 20 Hz и High Cut от 20 kHz не слышны — их не считаем. */
const Q12 = Math.SQRT1_2;
function peakCoefs(f, gainDb, q, sr) {
  const A = Math.pow(10, gainDb / 40), w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al / A;
  return { b0: (1 + al * A) / a0, b1: -2 * cs / a0, b2: (1 - al * A) / a0, a1: -2 * cs / a0, a2: (1 - al / A) / a0 };
}
function eqStages(p, sr) {
  const st = [];
  if (p.lcfreq > 20) (p.lctype === '12 dB/oct' ? [Q12] : BUTTER8).forEach(q => st.push(biquadCoefs('hp', p.lcfreq, q, sr)));
  if (Math.abs(p.pkgain) > 0.05) st.push(peakCoefs(p.pkfreq, p.pkgain, p.pkq, sr));
  if (p.hcfreq < 20000) st.push(biquadCoefs('lp', p.hcfreq, Q12, sr));
  return st;
}
function eq(x, p, sr) {
  const st = eqStages(p, sr);
  return st.length ? steady(y => st.reduce((a, c) => runBiquad(a, c), y), x) : x;
}
/* сколько dB EQ добавляет или убирает на каждой частоте (та же формула, что звучит) */
function magDb(c, f, sr) {
  const w = 2 * Math.PI * f / sr, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = c.b0 + c.b1 * c1 + c.b2 * c2, ni = -(c.b1 * s1 + c.b2 * s2), dr = 1 + c.a1 * c1 + c.a2 * c2, di = -(c.a1 * s1 + c.a2 * s2);
  return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di) + 1e-30);
}
const eqCurve = (p, freqs, sr) => { const st = eqStages(p, sr); return freqs.map(f => st.reduce((a, c) => a + magDb(c, f, sr), 0)); };

/* Saturator (мануал Live 12.1): Drive → кривая → смесь Dry/Wet → Output. Кривые упрощены, форма как в Live:
   Analog Clip — прямо до порога и плавный изгиб, Soft Sine — мягкий синус, Bass Shaper — изгиб от своего порога (−50 dB: мягко),
   Medium и Hard Curve — изгиб разной жёсткости, Sinoid Fold — волна складывается обратно, Digital Clip — жёсткий срез на 0 dB.
   Waveshaper (6 своих ручек) здесь не показан. p: { type, drive, output, drywet (0…100), bassthr? } */
const SAT_TYPES = ['Analog Clip', 'Soft Sine', 'Bass Shaper', 'Medium Curve', 'Hard Curve', 'Sinoid Fold', 'Digital Clip'];
const knee = (a, t) => (a <= t ? a : t + (1 - t) * Math.tanh((a - t) / (1 - t)));
const sigm = (a, n) => a / Math.pow(1 + Math.pow(a, n), 1 / n);
function satCurve(type, x, thrDb = -50) {
  const a = Math.abs(x), s = x < 0 ? -1 : 1;
  if (type === 'Soft Sine') return a < Math.PI / 2 ? Math.sin(x) : s;
  if (type === 'Bass Shaper') return s * knee(a, Math.min(0.99, dbToGain(thrDb)));
  if (type === 'Medium Curve') return s * sigm(a, 2.5);
  if (type === 'Hard Curve') return s * sigm(a, 6);
  if (type === 'Sinoid Fold') return Math.sin(x);
  if (type === 'Digital Clip') return Math.max(-1, Math.min(1, x));
  return s * knee(a, 0.7); /* Analog Clip: прямо до −3 dB, плавный переход около точки клиппинга (мануал) */
}
function saturate(x, p) {
  const g = dbToGain(p.drive), o = dbToGain(p.output), w = Math.max(0, Math.min(1, p.drywet / 100)), y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = o * ((1 - w) * x[i] + w * satCurve(p.type, x[i] * g, p.bassthr));
  return y;
}

/* ---------- синтез партий ---------- */
function voice(b, sr, start, dur, freqs, o) {
  const s0 = Math.round(start * sr), n = Math.round((dur + o.rel) * sr), ph = freqs.map(() => 0);
  let y1 = 0, y2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let x = 0;
    for (let j = 0; j < freqs.length; j++) {
      ph[j] = (ph[j] + freqs[j] / sr) % 1;
      const p = ph[j], w = o.weights ? o.weights[j] : 1;
      x += w * (o.wave === 'square' ? (p < 0.5 ? 1 : -1) : o.wave === 'sine' ? Math.sin(2 * Math.PI * p) : 2 * p - 1);
    }
    let env = Math.min(1, t / o.atk) * (o.dec ? Math.exp(-t / o.dec) : 1);
    if (t > dur) env *= Math.max(0, 1 - (t - dur) / o.rel);
    if (o.lp) {
      const fc = o.lp + (o.env ? o.env * Math.exp(-t / o.envT) : 0), a = 1 - Math.exp(-2 * Math.PI * fc / sr);
      y1 += a * (x - y1); y2 += a * (y1 - y2); x = y2;
    }
    add(b, s0 + i, env * x);
  }
}
const detuned = (m, c = 7) => [hz(m) * Math.pow(2, -c / 1200), hz(m) * Math.pow(2, c / 1200)];
const SYNTH = {
  kick(sr) {
    const b = new Float32Array(loopLen(sr)), n = Math.round(0.4 * sr), rnd = rng(7);
    for (let k = 0; k < BARS * 4; k++) {
      const s0 = Math.round(k * BEAT * sr);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr, f = 48 + 112 * Math.exp(-t / 0.035);
        ph += 2 * Math.PI * f / sr;
        const amp = Math.min(1, t / 0.001) * Math.exp(-t / 0.12), click = t < 0.004 ? rnd() * 0.35 * (1 - t / 0.004) : 0;
        add(b, s0 + i, amp * Math.sin(ph) + click);
      }
    }
    return b;
  },
  sub(sr) {
    const b = new Float32Array(loopLen(sr)), bar = 4 * BEAT, n = Math.round(bar * sr);
    ROOTS.forEach((m, k) => {
      const s0 = Math.round(k * bar * sr), f = hz(m - 12);
      let ph = 0;
      for (let i = 0; i < n; i++) {
        ph += 2 * Math.PI * f / sr;
        const amp = Math.min(1, i / (0.01 * sr)) * Math.min(1, (n - i) / (0.02 * sr));
        add(b, s0 + i, amp * Math.sin(ph));
      }
    });
    return b;
  },
  bass(sr) {
    const b = new Float32Array(loopLen(sr));
    ROOTS.forEach((m, bar) => [0, 1, 2, 3].forEach(q => voice(b, sr, (bar * 4 + q + 0.5) * BEAT, 0.42 * BEAT, [hz(m)], { wave: 'saw', atk: 0.003, rel: 0.02, lp: 400 })));
    return b;
  },
  clap(sr) {
    const b = new Float32Array(loopLen(sr)), rnd = rng(11), n = Math.round(0.25 * sr);
    for (let k = 1; k < BARS * 4; k += 2) {
      const s0 = Math.round(k * BEAT * sr);
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        const bursts = [0, 0.011, 0.022].reduce((a, d) => a + (t >= d && t < d + 0.012 ? Math.exp(-(t - d) / 0.004) : 0), 0);
        add(b, s0 + i, rnd() * (bursts + (t >= 0.03 ? 0.7 * Math.exp(-(t - 0.03) / 0.08) : 0)));
      }
    }
    return steady(x => biquad(x, 'bp', 1300, 1.0, sr), b);
  },
  hats(sr) {
    const b = new Float32Array(loopLen(sr)), rnd = rng(23), n = Math.round(0.06 * sr);
    for (let k = 0; k < BARS * 16; k++) {
      const s0 = Math.round(k * BEAT / 4 * sr), a = k % 4 === 2 ? 1 : 0.45;
      for (let i = 0; i < n; i++) add(b, s0 + i, rnd() * a * Math.exp(-(i / sr) / 0.018));
    }
    return steady(x => biquad(x, 'hp', 7000, 0.7, sr), b);
  },
  pad(sr) {
    const b = new Float32Array(loopLen(sr)), CH = [[45, 57, 60, 64], [41, 57, 60, 65]];
    CH.forEach((notes, bar) => {
      const freqs = notes.flatMap(m => detuned(m)), weights = notes.flatMap((m, i) => (i === 0 ? [3, 3] : [1, 1]));
      voice(b, sr, bar * 4 * BEAT, 4 * BEAT - 0.1, freqs, { wave: 'saw', atk: 0.25, rel: 0.1, lp: 1800, weights });
    });
    return b;
  },
  lead(sr) {
    const b = new Float32Array(loopLen(sr)), MEL = [[76, null, 74, 72, null, 69, 72, null], [77, null, 76, 72, null, 69, null, null]];
    MEL.forEach((row, bar) => row.forEach((m, j) => m && voice(b, sr, (bar * 4 + j * 0.5) * BEAT, 0.45 * BEAT, [hz(m)], { wave: 'square', atk: 0.005, rel: 0.03, lp: 3500 })));
    return b;
  },
  pluck(sr) {
    const b = new Float32Array(loopLen(sr)), ARP = [[69, 72, 76, 81], [65, 69, 72, 77]];
    ARP.forEach((ns, bar) => { for (let j = 0; j < 16; j++) voice(b, sr, (bar * 4 + j * 0.25) * BEAT, 0.2 * BEAT, [hz(ns[j % 4])], { wave: 'saw', atk: 0.002, dec: 0.09, rel: 0.05, lp: 300, env: 3500, envT: 0.06 }); });
    return b;
  },
};
/* Все партии, каждая приведена к своему пику (как будто громкость уже выставлена по сэмплам) */
function synthAll(sr) {
  const out = {};
  for (const p of PARTS) { const x = SYNTH[p.id](sr); out[p.id] = scaled(x, dbToGain(p.peak) / Math.max(peakOf(x), 1e-9)); }
  return out;
}

/* ---------- компрессор (порог, Ratio, Attack, Release, Knee; key — откуда слушает: сама дорожка или кик) ---------- */
/* Glue Compressor: range — сколько максимум может сжать (0 — не сжимает), autoRel — Release «A».
   По мануалу Auto Release у Glue — две скорости: медленная как основа и быстрая для ударов.
   Здесь это 0.1 s и 1.2 s (крайние ступени Release у Glue): приближение принципа, не копия устройства */
const AUTO_FAST = 100, AUTO_SLOW = 1200;
function compressRaw(x, key, p, sr) {
  const aA = Math.exp(-1 / (Math.max(p.atk, 0.01) * 1e-3 * sr)), aR = Math.exp(-1 / (Math.max(p.rel, 1) * 1e-3 * sr));
  const slope = p.ratio >= 100 ? 1 : 1 - 1 / Math.max(1, p.ratio), K = p.knee || 0;
  const floor = Number.isFinite(p.range) ? -Math.max(0, p.range) : -Infinity;
  const auto = !!p.autoRel, aF = Math.exp(-1 / (AUTO_FAST * 1e-3 * sr)), aS = Math.exp(-1 / (AUTO_SLOW * 1e-3 * sr));
  const y = new Float32Array(x.length), gr = new Float32Array(x.length);
  let g = 0, gs = 0;
  for (let i = 0; i < x.length; i++) {
    const over = 20 * Math.log10(Math.abs(key[i]) + 1e-9) - p.thr;
    let target = 0;
    if (K > 0 && 2 * Math.abs(over) <= K) target = -slope * (over + K / 2) * (over + K / 2) / (2 * K);
    else if (over > 0) target = -slope * over;
    if (target < floor) target = floor;
    if (auto) {
      g = target < g ? aA * g + (1 - aA) * target : aF * g + (1 - aF) * target;
      gs = aS * gs + (1 - aS) * target;
      gr[i] = Math.min(g, gs);
    } else {
      g = target < g ? aA * g + (1 - aA) * target : aR * g + (1 - aR) * target;
      gr[i] = g;
    }
    y[i] = x[i] * Math.pow(10, gr[i] / 20);
  }
  return { y, gr };
}
/* Drum Buss (мануал Live 12): Comp → Drive + искажение → Crunch → Damp → Transients (выше 100 Hz) → Boom → Dry/Wet. Упрощённо.
   Comp: «быстрая атака, средний релиз, умеренный Ratio, много makeup» — здесь возвращает прежнюю среднюю громкость.
   Искажение: Soft — плавный изгиб (waveshaping), Medium — ограничение пиков, Hard — клиппинг с подъёмом баса. Drive 0…100 % = 0…+18 dB.
   Crunch — синусное искажение средне-высоких (выше 2 kHz), Damp — срез верха 12 dB/oct, Transients: плюс — удар и хвост сильнее,
   минус — удар сильнее, хвост короче. Boom — резонанс на Freq, Decay — как долго он звенит.
   p: { comp, type, drive, crunch, damp, transients, boom, freq, decay, drywet } */
const DB_COMP = { thr: -18, ratio: 3, atk: 1, rel: 120, knee: 6 };
const DB_CURVE = { Soft: a => sigm(a, 2), Medium: a => sigm(a, 5), Hard: a => Math.min(a, 1) };
function follow(x, atkMs, relMs, sr) {
  const aA = Math.exp(-1 / (atkMs * 1e-3 * sr)), aR = Math.exp(-1 / (relMs * 1e-3 * sr)), y = new Float32Array(x.length);
  let v = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); v = a > v ? aA * v + (1 - aA) * a : aR * v + (1 - aR) * a; y[i] = v; }
  return y;
}
function drumBussRaw(x, p, sr) {
  let y = x;
  if (p.comp) { const r = compressRaw(y, y, DB_COMP, sr).y; y = scaled(r, rmsOf(y) / Math.max(rmsOf(r), 1e-9)); }
  if (p.type === 'Hard') { const lo = runBiquad(y, biquadCoefs('lp', 100, Q12, sr)); y = Float32Array.from(y, (v, i) => v + 0.6 * lo[i]); }
  const g = dbToGain(18 * p.drive / 100), f = DB_CURVE[p.type] || DB_CURVE.Soft;
  y = Float32Array.from(y, v => (v < 0 ? -1 : 1) * f(Math.abs(v) * g));
  if (p.crunch > 0) { const c = p.crunch / 100, hi = runBiquad(y, biquadCoefs('hp', 2000, Q12, sr)); y = Float32Array.from(y, (v, i) => v + c * (0.1 * Math.sin(20 * hi[i]) - hi[i])); }
  if (p.damp < 19500) y = runBiquad(y, biquadCoefs('lp', p.damp, Q12, sr));
  if (Math.abs(p.transients) > 0.5) {
    /* удар — где быстрая огибающая выше своей сглаженной копии (20 ms): на спаде копия отстаёт сверху, и это уже хвост */
    const T = p.transients / 100, hi = runBiquad(y, biquadCoefs('hp', 100, Q12, sr)), fast = follow(hi, 0.3, 60, sr), slow = follow(fast, 20, 20, sr);
    y = Float32Array.from(y, (v, i) => {
      const att = Math.max(0, Math.min(1, (fast[i] / Math.max(slow[i], 1e-6) - 1.1) / 1));
      return v - hi[i] + hi[i] * dbToGain(8 * Math.abs(T) * att + 9 * T * (1 - att));
    });
  }
  if (p.boom > 0) { const bp = runBiquad(y, biquadCoefs('bp', p.freq, 2 + 28 * p.decay / 100, sr)), k = 4 * p.boom / 100; y = Float32Array.from(y, (v, i) => v + k * bp[i]); }
  const w = Math.max(0, Math.min(1, p.drywet / 100));
  return w >= 1 ? y : Float32Array.from(y, (v, i) => (1 - w) * x[i] + w * v);
}
const drumBuss = (x, p, sr) => steady(a => drumBussRaw(a, p, sr), x);
/* Makeup: возвращает среднюю громкость (RMS) к исходной — честное сравнение «до/после» на одной громкости */
function compress(x, key, p, sr) {
  const r = steady((a, b) => compressRaw(a, b, p, sr), x, key);
  const makeup = p.makeup ? Math.min(24, Math.max(0, gainToDb(rmsOf(x)) - gainToDb(rmsOf(r.y)))) : 0;
  return { y: makeup ? scaled(r.y, dbToGain(makeup)) : r.y, gr: r.gr, makeup };
}

/* ---------- партия и мастер ---------- */
const defaultComp = () => ({ on: false, thr: -20, ratio: 4, atk: 10, rel: 80, knee: 6, makeup: true });
const defaultPart = () => ({ gain: 0, mute: false, solo: false, lowcut: 0, sc: false, comp: defaultComp() });
const defaultState = () => ({ parts: Object.fromEntries(IDS.map(id => [id, defaultPart()])), master: { gain: 0, limiter: false } });

function processPart(raw, kick, s, sr) {
  let x = lowCut(raw, s.lowcut, sr);
  const info = {};
  if (s.comp && s.comp.on) { const r = compress(x, x, s.comp, sr); x = r.y; info.gr = r.gr; info.makeup = r.makeup; }
  if (s.sc) { const r = compress(x, kick, SIDECHAIN, sr); x = r.y; info.scGr = r.gr; }
  return { y: scaled(x, dbToGain(s.gain)), ...info };
}
const audible = (parts, id) => { const any = IDS.some(k => parts[k].solo); return !parts[id].mute && (!any || parts[id].solo); };
function mix(stems, parts) {
  const n = stems[IDS[0]].length, y = new Float32Array(n);
  for (const id of IDS) if (audible(parts, id)) { const s = stems[id]; for (let i = 0; i < n; i++) y[i] += s[i]; }
  return y;
}
/* Лимитер: смотрит на laMs вперёд (Lookahead, по умолчанию 3 ms) и опускает громкость так, чтобы пик не прошёл выше потолка;
   отпускает за relMs (Release, по умолчанию 80 ms) */
function limitRaw(x, ceilDb, sr, relMs = 80, laMs = 3) {
  const c = dbToGain(ceilDb), L = Math.round(laMs * 1e-3 * sr), aR = Math.exp(-1 / (Math.max(relMs, 0.01) * 1e-3 * sr)), n = x.length;
  const need = new Float32Array(n), y = new Float32Array(n), gr = new Float32Array(n);
  for (let i = 0; i < n; i++) need[i] = Math.min(1, c / Math.max(Math.abs(x[i]), 1e-9));
  /* минимум «нужного усиления» в окне [i, i + L] за один проход (очередь с конца), чтобы ручка не тормозила */
  const ahead = new Float32Array(n), dq = new Int32Array(n);
  let h = 0, t = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (t > h && need[dq[t - 1]] >= need[i]) t--;
    dq[t++] = i;
    while (dq[h] > i + L) h++;
    ahead[i] = need[dq[h]];
  }
  let g = 1;
  for (let i = 0; i < n; i++) {
    const t = ahead[i];
    g = t < g ? t : aR * g + (1 - aR) * t;
    y[i] = x[i] * g; gr[i] = gainToDb(g);
  }
  return { y, gr };
}
function masterChain(x, m, sr) {
  let y = scaled(x, dbToGain(m.gain)), gr = null;
  if (m.limiter) { const r = steady(a => limitRaw(a, LIMIT_CEIL, sr), y); y = r.y; gr = r.gr; }
  const peak = gainToDb(peakOf(y));
  const clipped = new Uint8Array(y.length);
  let clips = 0;
  for (let i = 0; i < y.length; i++) if (Math.abs(y[i]) > 1) { clipped[i] = 1; clips++; }
  const pre = clips ? Float32Array.from(y) : y; /* до среза: картинка показывает, что именно отрезано */
  if (clips) { y = Float32Array.from(y); for (let i = 0; i < y.length; i++) if (clipped[i]) y[i] = Math.sign(y[i]); }
  return { y, pre, gr, peak, clips, clipped };
}

/* ---------- анализ ---------- */
function envelope(x, cols) {
  const out = new Float32Array(cols), step = x.length / cols;
  for (let c = 0; c < cols; c++) out[c] = peakOf(x.subarray(Math.floor(c * step), Math.floor((c + 1) * step)));
  return out;
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}
/* Полосы по 1/3 октавы от 25 Hz до 16 kHz */
function bands() {
  const out = [];
  for (let f = 25; f < 16000; f *= Math.pow(2, 1 / 3)) out.push({ lo: f, hi: f * Math.pow(2, 1 / 3), c: f * Math.pow(2, 1 / 6) });
  return out;
}
const BANDS = bands(), FRAME = 4096, HOP = 2048;
/* Спектр во времени: для каждого кадра ~93 ms — уровень каждой полосы в dB (синус на полной громкости ≈ 0 dB) */
function spectrogram(x, sr) {
  const frames = Math.max(1, Math.floor((x.length - FRAME) / HOP) + 1), B = BANDS.length, out = new Float32Array(frames * B);
  const win = new Float32Array(FRAME).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FRAME - 1)));
  const norm = (FRAME / 4) * (FRAME / 4), binHz = sr / FRAME;
  const re = new Float64Array(FRAME), im = new Float64Array(FRAME);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < FRAME; i++) { re[i] = x[f * HOP + i] * win[i]; im[i] = 0; }
    fft(re, im);
    BANDS.forEach((b, k) => {
      const i0 = Math.max(1, Math.ceil(b.lo / binHz)), i1 = Math.max(i0, Math.floor(b.hi / binHz));
      let p = 0;
      for (let i = i0; i <= i1; i++) p += re[i] * re[i] + im[i] * im[i];
      out[f * B + k] = 10 * Math.log10(p / norm + 1e-12);
    });
  }
  return { frames, data: out };
}
function avgSpectrum(sp) {
  const B = BANDS.length, out = new Float32Array(B);
  for (let k = 0; k < B; k++) {
    let s = 0;
    for (let f = 0; f < sp.frames; f++) s += Math.pow(10, sp.data[f * B + k] / 10);
    out[k] = 10 * Math.log10(s / sp.frames + 1e-12);
  }
  return out;
}
/* Спор партий по частотам («маскировка»): полоса важна для партии A, если в этот момент она не тише 10 dB от самой
   громкой полосы A. Если другая партия B в этой полосе не тише A больше чем на 6 dB — B закрывает A.
   Кик с сабом и басом в низу (до 160 Hz) спорят во времени — это считает lowClash, здесь не считаем.
   Кадры, где партия больше чем на 15 dB тише своего самого громкого кадра (хвост или начало ноты), не считаем:
   иначе тихий хвост баса выглядит «закрытым» сабом, хотя на слух его там нет. */
const MASK_DB = 6, IMPORTANT_DB = 10, HIT_DB = 6, FLOOR_DB = -50, PAIR_MIN = 0.3, MIN_FRAMES = 3, LOW_HZ = 160, QUIET_DB = 15;
const BG = new Set(PARTS.filter(p => p.bg).map(p => p.id)); /* фон: если его прикрывают — так и задумано, это не спор */
/* короткие удары (кик, клэп, хэты) пробивают микс моментом удара: по частотам их не сравниваем, кик с низом — во времени */
const HIT = new Set(PARTS.filter(p => p.hit).map(p => p.id));
function clashes(specs, all) {
  const ids = all.filter(id => !HIT.has(id));
  if (ids.length < 2) return { perBand: new Float32Array(BANDS.length), pairs: [] };
  const B = BANDS.length, frames = Math.min(...ids.map(id => specs[id].frames));
  const perBand = new Float32Array(B), pair = {}, imp = Object.fromEntries(ids.map(id => [id, new Float32Array(B)]));
  const loudest = Object.fromEntries(ids.map(id => { let m = -Infinity; const d = specs[id].data; for (let i = 0; i < frames * B; i++) if (d[i] > m) m = d[i]; return [id, m]; }));
  for (let f = 0; f < frames; f++) {
    const row = id => specs[id].data.subarray(f * B, f * B + B);
    const rows = Object.fromEntries(ids.map(id => [id, row(id)]));
    const maxOf = Object.fromEntries(ids.map(id => [id, Math.max(...rows[id])]));
    for (let k = 0; k < B; k++) {
      let any = false;
      for (const a of ids) {
        const va = rows[a][k];
        if (BG.has(a) || va < FLOOR_DB || va < maxOf[a] - IMPORTANT_DB || maxOf[a] < loudest[a] - QUIET_DB) continue;
        imp[a][k]++;
        for (const b of ids) {
          if (b === a || rows[b][k] < va - MASK_DB) continue;
          if ((a === 'kick' || b === 'kick') && BANDS[k].hi <= LOW_HZ) continue;
          const key = b + '>' + a, rec = pair[key] = pair[key] || new Float32Array(B);
          rec[k]++; any = true;
        }
      }
      if (any) perBand[k] += 1 / frames;
    }
  }
  /* доля — от того времени, когда партия в этой полосе звучит (бас и клэп звучат не всю петлю) */
  const pairs = Object.entries(pair).map(([key, cnt]) => {
    const [masker, masked] = key.split('>');
    const part = k => (imp[masked][k] >= MIN_FRAMES ? cnt[k] / imp[masked][k] : 0);
    const ks = [...cnt.keys()].filter(k => part(k) >= PAIR_MIN);
    if (!ks.length) return null;
    const share = Math.min(1, ks.reduce((s, k) => s + part(k), 0) / ks.length);
    return { a: masker, b: masked, masker, masked, lo: BANDS[ks[0]].lo, hi: BANDS[ks[ks.length - 1]].hi, share, score: share * ks.length, kind: 'freq' };
  }).filter(Boolean);
  return { perBand, pairs };
}
/* Низ во времени: кусочки по 5 ms, всё ниже 160 Hz. Удар кика — пока кик не тише 6 dB от своего пика.
   Спор — если в момент удара саб или бас не тише кика больше чем на 6 dB. Сайдчейн его убирает. */
const BLOCK_MS = 5;
function lowEnvelope(x, sr) {
  const low = steady(y => biquad(biquad(y, 'lp', LOW_HZ, 0.707, sr), 'lp', LOW_HZ, 0.707, sr), x);
  const n = Math.round(BLOCK_MS * 1e-3 * sr), cols = Math.floor(low.length / n), out = new Float32Array(cols);
  for (let c = 0; c < cols; c++) out[c] = gainToDb(peakOf(low.subarray(c * n, (c + 1) * n)));
  return out;
}
function lowClash(lows, ids) {
  const kick = lows.kick, kPeak = Math.max(...kick), hit = [...kick.keys()].filter(c => kick[c] >= kPeak - HIT_DB);
  const res = { hit: new Uint8Array(kick.length), clash: {}, pairs: [] };
  hit.forEach(c => { res.hit[c] = 1; });
  for (const id of ['sub', 'bass']) {
    if (!ids.includes(id) || !ids.includes('kick')) continue;
    const m = res.clash[id] = new Uint8Array(kick.length);
    let n = 0;
    hit.forEach(c => { if (lows[id][c] >= kick[c] - MASK_DB && lows[id][c] >= FLOOR_DB) { m[c] = 1; n++; } });
    const share = hit.length ? n / hit.length : 0;
    if (share >= PAIR_MIN) res.pairs.push({ a: 'kick', b: id, masker: id, masked: 'kick', lo: 30, hi: LOW_HZ, share, score: share * 4, kind: 'time' });
  }
  return res;
}

/* ---------- одна партия для урока «Компрессор»: петля в 1 такт, пик −6 dB ---------- */
/* бас нарочно неровный: громкие и тихие ноты (шестнадцатая, длина в шестнадцатых, сила) — компрессору есть что выравнивать */
const BASS_NOTES = [[2, 2, 0.95], [5, 1, 0.32], [6, 2, 0.8], [10, 2, 1], [13, 1, 0.3], [14, 2, 0.62]];
const SOLO_PEAK = -6;
function soloLoop(kind, sr) {
  const n = Math.round(4 * BEAT * sr);
  let x;
  if (kind === 'kick') x = SYNTH.kick(sr).slice(0, n);
  else {
    x = new Float32Array(n);
    const s16 = BEAT / 4;
    for (const [st, len, v] of BASS_NOTES) {
      const tmp = new Float32Array(n);
      voice(tmp, sr, st * s16, len * s16 - 0.01, [hz(ROOTS[0])], { wave: 'saw', atk: 0.003, rel: 0.02, lp: 400 });
      for (let i = 0; i < n; i++) x[i] += v * tmp[i];
    }
  }
  return scaled(x, dbToGain(SOLO_PEAK) / Math.max(peakOf(x), 1e-9));
}
/* лимитер с потолком ceilDb (в уроке — Output из гида, −1 dB), Release relMs и Lookahead laMs */
const limit = (x, ceilDb, sr, relMs, laMs) => steady(a => limitRaw(a, ceilDb, sr, relMs, laMs), x);

/* ---------- всё вместе: из настроек — звук, картинки и подсказки ---------- */
function render(raw, state, sr, cache = {}) {
  const stems = {}, info = {};
  for (const id of IDS) {
    const key = JSON.stringify([state.parts[id].lowcut, state.parts[id].comp, state.parts[id].sc, state.parts[id].gain]);
    if (!cache[id] || cache[id].key !== key) {
      const r = processPart(raw[id], raw.kick, state.parts[id], sr);
      cache[id] = { key, r, spec: spectrogram(r.y, sr), low: ['kick', 'sub', 'bass'].includes(id) ? lowEnvelope(r.y, sr) : null };
    }
    stems[id] = cache[id].r.y; info[id] = cache[id].r;
  }
  const ids = IDS.filter(id => audible(state.parts, id));
  const specs = Object.fromEntries(IDS.map(id => [id, cache[id].spec]));
  const master = masterChain(mix(stems, state.parts), state.master, sr);
  const act = ids.length ? ids : IDS, clash = clashes(specs, act);
  const low = lowClash({ kick: cache.kick.low, sub: cache.sub.low, bass: cache.bass.low }, act);
  clash.pairs = [...clash.pairs, ...low.pairs].sort((x, y) => y.score - x.score);
  return { stems, info, master, specs, avg: Object.fromEntries(IDS.map(id => [id, avgSpectrum(specs[id])])), clash, low,
    lows: { kick: cache.kick.low, sub: cache.sub.low, bass: cache.bass.low }, cache };
}

return { BPM, BARS, BEAT, LOOP_SEC, PARTS, IDS, BG, BANDS, SIDECHAIN, LIMIT_CEIL, hz, dbToGain, gainToDb, rng, peakOf, rmsOf,
  biquad, lowCut, eq, eqCurve, SAT_TYPES, satCurve, saturate, drumBuss, synthAll, compress, defaultComp, defaultPart, defaultState, processPart, mix, masterChain,
  envelope, fft, spectrogram, avgSpectrum, clashes, lowEnvelope, lowClash, render, audible, BASS_NOTES, SOLO_PEAK, soloLoop, limit };
});
