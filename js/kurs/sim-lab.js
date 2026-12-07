/* Новый дизайн: уроки модуля «Динамика» на настоящем звуке. Тот же набор функций, что у модели-заглушки дизайнера (sim.js),
   но сигнал — настоящий кик и бас из лаборатории (js/lab/lab-core.js), компрессор и лимитер — её же.
   Источники: kick и bass — петля в 1 такт (урок «Компрессор»); drums — кик, клэп и хэты мини-трека (барабанная группа)
   и mix — весь мини-трек, обе по 2 такта (уроки Glue Compressor и Limiter). Картинка показывает 4 доли (на телефоне 2). */
(function () {
'use strict';
const D = window.D = window.D || {};
const LB = D.lab, L = LB.L, SR = LB.SR;
const FS = SR, BPM = L.BPM, BEAT_MS = 60000 / BPM;
const toDb = a => 20 * Math.log10(Math.max(a, 1e-6));
const toLin = db => Math.pow(10, db / 20);
const maxOf = a => { let m = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } return m; };
const beatsLen = beats => Math.round(beats * BEAT_MS * SR / 1000);

/* огибающая: быстрый подъём, отпускание 30 ms (как стрелка индикатора) */
function follow(wave) {
  const env = new Float32Array(wave.length), rel = Math.exp(-1 / (0.03 * SR));
  let e = 0;
  for (let i = 0; i < wave.length; i++) { const a = Math.abs(wave[i]); e = a > e ? a : e * rel; env[i] = e; }
  return env;
}

const loops = {};
function makeLoop(kind) {
  if (kind === 'mix') return LB.baseRender().master.y;
  if (kind !== 'drums') return L.soloLoop(kind, SR);
  const raw = LB.getRaw(), y = new Float32Array(raw.kick.length);
  for (const id of ['kick', 'clap', 'hats']) { const x = raw[id]; for (let i = 0; i < y.length; i++) y[i] += x[i]; }
  return y;
}
const loopOf = kind => (loops[kind] = loops[kind] || makeLoop(kind));
/* петля в долях: kick и bass — 1 такт, drums и mix — весь мини-трек */
const loopBeats = kind => Math.round(loopOf(kind).length / (BEAT_MS * SR / 1000));
/* kind: 'kick' | 'bass' | 'drums' | 'mix'; beats: сколько долей показать (с начала петли) */
function signal(kind, beats = 4) {
  const full = loopOf(kind), n = Math.min(full.length, beatsLen(beats)), wave = n >= full.length ? full : full.slice(0, n);
  return { kind, wave, env: follow(wave), fs: FS, ms: beats * BEAT_MS, full };
}

/* параметры гида (Threshold, Ratio, Attack, Release, Knee, Makeup, Out) → компрессор лаборатории */
const toLab = p => ({ thr: p.threshold, ratio: p.ratio, atk: p.attack, rel: p.release, knee: p.knee || 0, makeup: !!p.makeup });
function compressWave(x, p) {
  const r = L.compress(x, x, toLab(p), SR), k = toLin(p.out || 0);
  const y = new Float32Array(x.length), gr = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { y[i] = r.y[i] * k; gr[i] = -r.gr[i]; }
  return { y, gr, makeupDb: r.makeup };
}
/* итог для экрана: сколько срезано на громких местах (там, где огибающая не тише четверти пика) и максимум, пики до и после */
function result(sig, y, gr, extra = {}) {
  const env = sig.env || follow(sig.wave), peak = maxOf(env);
  let sum = 0, cnt = 0;
  for (let i = 0; i < env.length; i++) if (env[i] >= peak * 0.25) { sum += gr[i]; cnt++; }
  return { wave: y, env: follow(y), gr, grLoud: cnt ? sum / cnt : 0, grMax: maxOf(gr),
    inPeakDb: toDb(peak), outPeakDb: toDb(maxOf(y)), fs: FS, ms: sig.ms, ...extra };
}
function compress(sig, p) {
  const r = compressWave(sig.wave, p);
  return result(sig, r.y, r.gr, { makeupDb: r.makeupDb });
}
/* насколько кик громче остального (dB): удар — максимум огибающей в первые 30 ms доли,
   остальное — среднее от 150 ms после удара до следующей доли (хэты, хвосты, бас между ударами). Меньше — звуки ближе */
function gap(y) {
  const env = follow(y), per = BEAT_MS * SR / 1000, beats = Math.max(1, Math.round(y.length / per));
  let hit = 0, rest = 0, n = 0;
  for (let b = 0; b < beats; b++) {
    const s = Math.round(b * per), end = Math.min(y.length, Math.round((b + 1) * per));
    let m = 0;
    for (let i = s; i < Math.min(end, s + Math.round(0.03 * SR)); i++) if (env[i] > m) m = env[i];
    hit += toDb(m);
    for (let i = s + Math.round(0.15 * SR); i < end; i++) { rest += env[i]; n++; }
  }
  return hit / beats - toDb(n ? rest / n : 0);
}
/* пик над средней громкостью (dB): чем меньше, тем плотнее звук */
const crest = x => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return toDb(maxOf(x)) - toDb(Math.sqrt(s / Math.max(1, x.length))); };

/* быстрая оценка «сколько срезано» для раскраски ручки Threshold (38 положений): тот же компрессор на прореженном
   сигнале (каждый 8-й отсчёт) — числа те же с точностью до долей dB, а ручка не тормозит */
const DEC = 8, decCache = new WeakMap();
/* lab — параметры компрессора лаборатории (thr, ratio, atk, rel, knee, range, autoRel) */
function grLoudLab(sig, lab) {
  let d = decCache.get(sig.wave);
  if (!d) {
    const n = Math.floor(sig.wave.length / DEC), x = new Float32Array(n);
    for (let i = 0; i < n; i++) { let m = 0; for (let j = 0; j < DEC; j++) { const v = sig.wave[i * DEC + j]; if (Math.abs(v) > Math.abs(m)) m = v; } x[i] = m; }
    d = { x, peak: maxOf(x) };
    decCache.set(sig.wave, d);
  }
  const r = L.compress(d.x, d.x, lab, SR / DEC);
  let sum = 0, cnt = 0;
  for (let i = 0; i < d.x.length; i++) if (Math.abs(d.x[i]) >= d.peak * 0.25) { sum -= r.gr[i]; cnt++; }
  return cnt ? sum / cnt : 0;
}
const grLoud = (sig, p) => grLoudLab(sig, toLab(p));

/* звук для проигрывателя: весь такт через компрессор (или как есть, если «Без») */
/* fn(x, p) → { y } — обработка устройства; tag отличает устройства в памяти */
const audioCache = new Map();
function audioWith(tag, fn, kind, p, bypass) {
  if (bypass) return loopOf(kind);
  const key = tag + kind + JSON.stringify(p);
  if (!audioCache.has(key)) {
    if (audioCache.size > 24) audioCache.delete(audioCache.keys().next().value);
    const y = Float32Array.from(fn(loopOf(kind), p).y);
    for (let i = 0; i < y.length; i++) y[i] = Math.max(-1, Math.min(1, y[i]));  /* выше 0 dB колонки срезают так же */
    audioCache.set(key, y);
  }
  return audioCache.get(key);
}
const audio = (kind, p, bypass) => audioWith('comp', compressWave, kind, p, bypass);

/* щелчок кика относительно тела: громкость на 4 ms после удара против 60 ms */
function punch(res) {
  const s = Math.round(4 * SR / 1000), b = Math.round(60 * SR / 1000);
  return toDb(res.env[s] + 1e-6) - toDb(res.env[b] + 1e-6);
}
/* разброс громкости нот баса (только ноты внутри показанного куска): чем меньше, тем ровнее */
function spread(res) {
  const s16 = BEAT_MS / 4, vals = [];
  for (const [st] of L.BASS_NOTES) { const i = Math.round((st * s16 + 40) * SR / 1000); if (i < res.env.length) vals.push(toDb(res.env[i] + 1e-6)); }
  return vals.length > 1 ? Math.max(...vals) - Math.min(...vals) : 0;
}

/* ── цепочка мастера: весь мини-трек → громкость → Compressor → Glue → Limiter → выше 0 dB срез ── */
/* примеры для мини-трека на громкости +6 dB: Compressor срезает 3…6 dB, Glue 1…3 dB (как в тексте урока).
   Release у Glue в гиде — Auto; здесь его заменяет 400 ms: принцип тот же, отпускает медленно и мягко */
const COMP = { threshold: -12, ratio: 4, attack: 10, release: 100, knee: 0, makeup: true, out: 0 };
const GLUE = { threshold: -8, ratio: 2, attack: 10, release: 400, knee: 6, makeup: false, out: 2 };
let mixLoop = null;
const chainCache = new Map();
function grLoudOf(x, gr) {
  const peak = maxOf(x);
  let sum = 0, cnt = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) >= peak * 0.25) { sum += gr[i]; cnt++; }
  return cnt ? sum / cnt : 0;
}
/* ceilingDb — потолок Limiter (Output из гида) */
function chain(drive, on, ceilingDb = -1) {
  const key = [drive, on.comp, on.glue, on.lim, ceilingDb].join();
  if (chainCache.has(key)) return chainCache.get(key);
  mixLoop = mixLoop || LB.baseRender().master.y;
  const k = toLin(drive), gr = { comp: 0, glue: 0, lim: 0 };
  let x = new Float32Array(mixLoop.length);
  for (let i = 0; i < x.length; i++) x[i] = mixLoop[i] * k;
  if (on.comp) { const r = compressWave(x, COMP); gr.comp = grLoudOf(x, r.gr); x = r.y; }
  if (on.glue) { const r = compressWave(x, GLUE); gr.glue = grLoudOf(x, r.gr); x = r.y; }
  if (on.lim) { const r = L.limit(x, ceilingDb, SR); let m = 0; for (const v of r.gr) if (-v > m) m = -v; gr.lim = m; x = r.y; }
  const clipped = new Uint8Array(x.length), out = new Float32Array(x.length);
  let clips = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > 1) { clipped[i] = 1; clips++; } out[i] = Math.max(-1, Math.min(1, x[i])); }
  const bar = beatsLen(4);
  const res = { wave: x.slice(0, bar), audio: out, clipped, clips, peakDb: toDb(maxOf(x)), gr, fs: FS, ms: 4 * BEAT_MS };
  if (chainCache.size > 40) chainCache.delete(chainCache.keys().next().value);
  chainCache.set(key, res);
  return res;
}

/* позиция в петле 0…1: такт для одной партии, 2 такта для цепочки (на картинке первый такт) */
const pos = () => (LB.playing() ? window.LabPlayer.pos() : -1);
D.sim = { FS, BPM, BEAT_MS, toDb, toLin, maxOf, crest, gap, signal, loopOf, loopBeats, follow, result, compress, grLoud, grLoudLab, punch, spread,
  chain, GLUE, COMP, audio, audioWith, pos, barPos: LB.barPos };
})();
