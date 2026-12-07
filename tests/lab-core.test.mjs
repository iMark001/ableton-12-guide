/* Лаборатория сведения (_staging/lab/lab-core.js, на проверке у Артёма): звук и подсказки ведут себя как в жизни.
   Пока лаборатория в _staging (вне git) — на чистой копии репозитория тест пропускается. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const PATH = new URL('../js/lab/lab-core.js', import.meta.url);   /* звуковое ядро курса на сайте (рабочая копия — _staging/lab, перенос ref/tools/kurs_publish.py) */
const has = existsSync(PATH);
const L = has ? createRequire(import.meta.url)(fileURLToPath(PATH)) : null;
const t = has ? test : test.skip;
const SR = 44100;
const raw = has ? L.synthAll(SR) : null;
const pairs = (st, cache = {}) => L.render(raw, st, SR, cache).clash.pairs;
const find = (ps, masker, masked) => ps.find(p => p.masker === masker && p.masked === masked);

t('8 партий, каждая на своей громкости; трек по умолчанию без перегрузки', () => {
  assert.equal(L.IDS.length, 8);
  for (const p of L.PARTS) assert.ok(Math.abs(L.gainToDb(L.peakOf(raw[p.id])) - p.peak) < 0.05, p.id);
  const m = L.render(raw, L.defaultState(), SR).master;
  assert.ok(m.peak < -1 && m.clips === 0, `пик ${m.peak}`);
});

t('исходный трек показывает три спора: саб и кик, пэд и бас, кто-то закрывает плак', () => {
  const ps = pairs(L.defaultState());
  assert.ok(find(ps, 'sub', 'kick') && find(ps, 'sub', 'kick').kind === 'time');
  const pb = find(ps, 'pad', 'bass');
  assert.ok(pb && pb.lo < 250, 'пэд мутит бас в низу (до 250 Hz)');
  assert.ok(ps.every(p => !L.BG.has(p.masked)), 'фон (пэд) не считается закрытым');
  assert.ok(ps.every(p => p.kind === 'time' || !['kick', 'clap', 'hats'].includes(p.masked)), 'короткие удары по частотам не сравниваем');
});

t('тихий хвост ноты не считается спором: саб не «закрывает» бас, даже когда саб громче', () => {
  const st = L.defaultState();
  assert.ok(!find(pairs(st), 'sub', 'bass'));
  st.parts.bass.gain = -6;
  assert.ok(!find(pairs(st), 'sub', 'bass'));
});

t('сайдчейн от кика на сабе и басе убирает спор в низу', () => {
  const st = L.defaultState();
  st.parts.sub.sc = st.parts.bass.sc = true;
  const ps = pairs(st);
  assert.ok(!find(ps, 'sub', 'kick') && !find(ps, 'bass', 'kick'));
});

t('Low Cut на пэде освобождает низ для баса, пэд тише — спор уходит совсем', () => {
  const st = L.defaultState(), cache = {};
  st.parts.pad.lowcut = 250;
  const pb = find(pairs(st, cache), 'pad', 'bass');
  assert.ok(!pb || pb.lo >= 200, 'ниже 200 Hz пэд больше не мешает');
  st.parts.pad.gain = -5;
  assert.ok(!find(pairs(st, cache), 'pad', 'bass'));
});

t('урок «Подружи кик и бас»: сайдчейн на сабе и басе + Low Cut 300 Hz на пэде — в низу ни одного спора', () => {
  const st = L.defaultState();
  st.parts.sub.sc = st.parts.bass.sc = true;
  st.parts.pad.lowcut = 300;
  const r = L.render(raw, st, SR);
  assert.ok(r.clash.pairs.every(p => p.kind === 'freq' && p.lo >= 250), r.clash.pairs.map(p => p.masker + '>' + p.masked).join());
  assert.equal(r.master.clips, 0);
});

t('Low Cut 48 dB/oct: 50 Hz срезается сильно, 2 kHz проходит', () => {
  const sine = f => Float32Array.from({ length: SR }, (_, i) => 0.5 * Math.sin(2 * Math.PI * f * i / SR));
  const drop = f => L.gainToDb(L.rmsOf(L.lowCut(sine(f), 200, SR))) - L.gainToDb(L.rmsOf(sine(f)));
  assert.ok(drop(50) < -40, `50 Hz: ${drop(50)}`);
  assert.ok(drop(2000) > -1, `2 kHz: ${drop(2000)}`);
});

t('перегрузка: мастер +8 dB даёт клипы, лимитер держит пик на потолке без клипов', () => {
  const st = L.defaultState();
  st.master.gain = 8;
  assert.ok(L.render(raw, st, SR).master.clips > 0);
  st.master.limiter = true;
  const m = L.render(raw, st, SR).master;
  assert.equal(m.clips, 0);
  assert.ok(m.peak <= L.LIMIT_CEIL + 0.01 && m.peak > L.LIMIT_CEIL - 1, `пик ${m.peak}`);
});

t('компрессор: выше порога сжимает по Ratio, Makeup возвращает громкость', () => {
  const x = Float32Array.from({ length: SR }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 200 * i / SR)); /* пик −6 dB */
  const r = L.compress(x, x, { thr: -18, ratio: 4, atk: 1, rel: 50, knee: 0, makeup: false }, SR);
  let mn = 0;
  for (const v of r.gr) mn = Math.min(mn, v);
  assert.ok(mn < -8.5 && mn > -9.5, `сжато на ${mn} dB, ждали около −9 (12 dB над порогом × 3/4)`);
  const m = L.compress(x, x, { thr: -18, ratio: 4, atk: 1, rel: 50, knee: 0, makeup: true }, SR);
  assert.ok(Math.abs(L.gainToDb(L.rmsOf(m.y)) - L.gainToDb(L.rmsOf(x))) < 0.5);
  const off = L.compress(x, x, { thr: 0, ratio: 4, atk: 1, rel: 50, knee: 0, makeup: false }, SR);
  assert.ok(Math.abs(L.gainToDb(L.rmsOf(off.y)) - L.gainToDb(L.rmsOf(x))) < 0.01, 'порог выше сигнала — не трогает');
});

t('Solo и Mute: в миксе звучат только выбранные партии', () => {
  const st = L.defaultState();
  st.parts.hats.solo = true;
  const r = L.render(raw, st, SR);
  assert.ok(Math.abs(r.master.peak - L.PARTS.find(p => p.id === 'hats').peak) < 0.05);
  st.parts.hats.solo = false; st.parts.kick.mute = true;
  assert.ok(!L.audible(st.parts, 'kick') && L.audible(st.parts, 'sub'));
});

t('урок «Компрессор»: кик и бас — петли в 1 такт с пиком −6 dB, ноты баса нарочно неровные', () => {
  const n = Math.round(4 * L.BEAT * SR);
  for (const k of ['kick', 'bass']) {
    const x = L.soloLoop(k, SR);
    assert.equal(x.length, n, k);
    assert.ok(Math.abs(L.gainToDb(L.peakOf(x)) - L.SOLO_PEAK) < 0.05, k);
  }
  const v = L.BASS_NOTES.map(nt => nt[2]);
  assert.ok(L.gainToDb(Math.max(...v) / Math.min(...v)) > 6, 'разброс нот больше 6 dB');
});

t('быстрый лимитер считает так же, как прямой перебор окна, и держит потолок', () => {
  const rnd = L.rng(3), sr = 8000, ceil = -1;
  const x = Float32Array.from({ length: 4000 }, (_, i) => (rnd() * 2 - 1) * (i % 700 < 40 ? 2.5 : 0.4));
  const c = L.dbToGain(ceil), Lk = Math.round(0.003 * sr), aR = Math.exp(-1 / (0.08 * sr));
  const need = Array.from(x, v => Math.min(1, c / Math.max(Math.abs(v), 1e-9)));
  /* прямой расчёт по определению, по одному кругу петли (без «прогрева», поэтому сравниваем второй круг с steady) */
  const naive = xs => { let g = 1; const nd = xs.map(v => Math.min(1, c / Math.max(Math.abs(v), 1e-9))); return xs.map((v, i) => { let m = 1; for (let j = i; j < Math.min(xs.length, i + Lk + 1); j++) m = Math.min(m, nd[j]); g = m < g ? m : aR * g + (1 - aR) * m; return v * g; }); };
  const twice = [...x, ...x], ref = naive(twice).slice(x.length);
  const y = L.limit(x, ceil, sr).y;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff = Math.max(diff, Math.abs(y[i] - ref[i]));
  assert.ok(diff < 1e-5, `расхождение ${diff}`);
  assert.ok(L.gainToDb(L.peakOf(y)) <= ceil + 0.01);
  assert.ok(need.some(v => v < 1), 'в сигнале есть пики выше потолка');
});

/* уроки Glue Compressor и Limiter */
const burst = (sr, on, total) => Float32Array.from({ length: Math.round(total * sr) }, (_, i) => (i < on * sr ? 0.9 * Math.sin(i * 0.05) : 0));
const grAt = (gr, sr, sec) => gr[Math.round(sec * sr)];

t('Glue Range: сжимает не больше, чем на Range dB; Range 0 — сжатия нет (мануал)', () => {
  const x = burst(SR, 0.3, 0.6);
  const r = L.compress(x, x, { thr: -40, ratio: 10, atk: 0.01, rel: 100, range: 6 }, SR);
  let mn = 0;
  for (const v of r.gr) mn = Math.min(mn, v);
  assert.ok(mn >= -6.001 && mn < -5.5, `сжато на ${mn} dB, ждали ровно до −6`);
  const z = L.compress(x, x, { thr: -40, ratio: 10, atk: 0.01, rel: 100, range: 0 }, SR);
  assert.ok(Math.abs(L.rmsOf(z.y) - L.rmsOf(x)) < 1e-6, 'Range 0 dB: звук не меняется');
});

t('Glue Auto Release: после короткого удара отпускает быстро, после долгого громкого куска — медленно (мануал: две скорости)', () => {
  const sr = 8000, p = { thr: -20, ratio: 4, atk: 1, rel: 100, autoRel: true };
  const short = L.compress(burst(sr, 0.05, 3), burst(sr, 0.05, 3), p, sr).gr;
  const long = L.compress(burst(sr, 1.5, 3), burst(sr, 1.5, 3), p, sr).gr;
  const peakS = Math.min(...short), peakL = Math.min(...long);
  assert.ok(grAt(short, sr, 0.05 + 0.3) > peakS * 0.2, 'короткий удар: через 0.3 s осталось меньше 20 % сжатия');
  assert.ok(grAt(long, sr, 1.5 + 0.3) < peakL * 0.4, 'долгий кусок: через 0.3 s держит больше 40 % сжатия');
  const fixed = L.compress(burst(sr, 0.05, 3), burst(sr, 0.05, 3), { ...p, autoRel: false }, sr).gr;
  assert.deepEqual(Array.from(fixed.slice(0, 50)), Array.from(L.compress(burst(sr, 0.05, 3), burst(sr, 0.05, 3), { thr: -20, ratio: 4, atk: 1, rel: 100 }, sr).gr.slice(0, 50)), 'без Auto — как раньше');
});

t('Limiter: Release и Lookahead меняют отпускание, потолок держится всегда', () => {
  const rnd = L.rng(5), sr = 8000;
  const x = Float32Array.from({ length: 8000 }, (_, i) => (rnd() * 2 - 1) * (i % 2000 < 60 ? 2.5 : 0.5));
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length;
  const fast = L.limit(x, -1, sr, 1), slow = L.limit(x, -1, sr, 1000);
  assert.ok(mean(slow.gr) < mean(fast.gr) - 1, `долгий Release держит сжатие дольше: ${mean(slow.gr)} против ${mean(fast.gr)}`);
  for (const [rel, la] of [[0.01, 1.5], [80, 3], [3000, 6], [100, 1.5]]) {
    const y = L.limit(x, -1, sr, rel, la).y;
    assert.ok(L.gainToDb(L.peakOf(y)) <= -0.99, `Release ${rel}, Lookahead ${la}: пик ${L.gainToDb(L.peakOf(y))}`);
  }
  const def = L.limit(x, -1, sr).y, same = L.limit(x, -1, sr, 80, 3).y;
  assert.deepEqual(Array.from(def.slice(0, 100)), Array.from(same.slice(0, 100)), 'по умолчанию — 80 ms и 3 ms, как раньше');
});

t('EQ Eight: колокол даёт ровно Gain на своей частоте, кривая совпадает со звуком', () => {
  const flat = { lcfreq: 10, lctype: '48 dB/oct', pkfreq: 1000, pkgain: 0, pkq: 0.71, hcfreq: 22000 };
  assert.deepEqual(L.eqCurve(flat, [50, 1000, 10000], SR).map(v => Math.round(v * 100) / 100), [0, 0, 0]);
  for (const g of [-6, 4]) assert.ok(Math.abs(L.eqCurve({ ...flat, pkgain: g }, [1000], SR)[0] - g) < 0.05, 'Gain ' + g);
  /* Low Cut 48 dB/oct: на частоте среза −3 dB, октавой ниже около −48 dB; 12 dB/oct — около −12 dB */
  const [at, oct] = L.eqCurve({ ...flat, lcfreq: 200 }, [200, 100], SR);
  assert.ok(Math.abs(at + 3) < 0.3 && oct < -44 && oct > -52, `48: ${at} ${oct}`);
  const oct12 = L.eqCurve({ ...flat, lcfreq: 200, lctype: '12 dB/oct' }, [100], SR)[0];
  assert.ok(oct12 < -10 && oct12 > -14, `12: ${oct12}`);
  /* синус 1 kHz через колокол −6 dB: тише на 6 dB, как показывает кривая */
  const n = SR, sine = Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin(2 * Math.PI * 1000 * i / SR));
  const y = L.eq(sine, { ...flat, pkgain: -6, pkq: 2 }, SR);
  assert.ok(Math.abs(L.gainToDb(L.rmsOf(y) / L.rmsOf(sine)) + 6) < 0.1);
  /* выключенный EQ не трогает звук */
  assert.equal(L.eq(sine, flat, SR), sine);
});

t('Saturator: Drive 0 и тихий вход — звук как был, Digital Clip режет на 0 dB, Output и Dry/Wet как в мануале', () => {
  const sine = (a, f = 55, n = SR) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * f * i / SR));
  const x = sine(0.5), same = L.saturate(x, { type: 'Analog Clip', drive: 0, output: 0, drywet: 100 });
  assert.ok(x.every((v, i) => Math.abs(v - same[i]) < 1e-6), 'Analog Clip прямой до порога');
  const hot = L.saturate(sine(1), { type: 'Digital Clip', drive: 12, output: 0, drywet: 100 });
  assert.ok(Math.abs(L.peakOf(hot) - 1) < 1e-6, 'Digital Clip: выше 0 dB не пускает');
  const q = L.saturate(x, { type: 'Analog Clip', drive: 0, output: -6, drywet: 100 });
  assert.ok(Math.abs(L.gainToDb(L.peakOf(q)) - L.gainToDb(0.5) + 6) < 0.01, 'Output −6 dB делает тише ровно на 6 dB');
  const dry = L.saturate(x, { type: 'Digital Clip', drive: 24, output: 0, drywet: 0 });
  assert.ok(x.every((v, i) => Math.abs(v - dry[i]) < 1e-6), 'Dry/Wet 0 %: исходный звук');
  for (const type of L.SAT_TYPES) {
    for (const a of [0.01, 0.3, 1, 3, 10]) {
      const y = L.satCurve(type, a);
      assert.ok(Math.abs(y) <= 1 + 1e-9 && Math.abs(L.satCurve(type, -a) + y) < 1e-9, `${type}: не выше 0 dB и симметрична`);
    }
    assert.ok(Math.abs(L.satCurve(type, 0.01) - 0.01) < 0.001, `${type}: тихий звук почти не меняется`);
  }
  /* больше Drive — больше обертонов: у синуса растёт всё, что выше основного тона */
  const harm = d => { const y = L.saturate(sine(0.5), { type: 'Soft Sine', drive: d, output: 0, drywet: 100 }); return L.rmsOf(L.lowCut(y, 120, SR)) / L.rmsOf(y); };
  assert.ok(harm(0) < harm(4) && harm(4) < harm(12), 'обертоны растут с Drive');
  assert.ok(Math.abs(L.satCurve('Sinoid Fold', 2.5)) < Math.abs(L.satCurve('Sinoid Fold', 1.5)), 'Sinoid Fold складывает волну обратно');
});

t('Drum Buss: ручки делают то, что написано в мануале Live 12', () => {
  const N = Math.round(2 * L.BEAT * SR), k = L.dbToGain(-6);
  const mixd = Float32Array.from(raw.kick, (v, i) => v + raw.clap[i] + raw.hats[i]), pk = L.peakOf(mixd);
  const x = Float32Array.from(mixd.subarray(0, N), v => v * k / pk);
  const FLAT = { comp: false, type: 'Soft', drive: 0, crunch: 0, damp: 20000, transients: 0, boom: 0, freq: 55, decay: 60, drywet: 100 };
  const run = p => L.drumBuss(x, { ...FLAT, ...p }, SR);
  const en = (y, a, b) => { const h = L.lowCut(y, 300, SR); let s = 0; for (const on of [0, Math.round(L.BEAT * SR)]) for (let i = on + Math.round(a * SR); i < on + Math.round(b * SR); i++) s += h[i] * h[i]; return 10 * Math.log10(s); };
  const att = y => en(y, 0, 0.008), tail = y => en(y, 0.04, 0.11), base = run({});
  const plus = run({ transients: 60 }), minus = run({ transients: -60 });
  assert.ok(att(plus) > att(base) + 3 && tail(plus) > tail(base) + 3, 'Transients в плюс: удар и хвост сильнее');
  assert.ok(att(minus) > att(base) + 3 && tail(minus) < tail(base) - 3, 'Transients в минус: удар сильнее, хвост короче (меряем выше 300 Hz: там тарелки, клэп и щелчок)');
  const band = (y, f) => L.avgSpectrum(L.spectrogram(y, SR)).reduce((s, v, i) => (f(L.BANDS[i].c) ? s + Math.pow(10, v / 10) : s), 0);
  assert.ok(band(run({ damp: 3000 }), f => f >= 4000) < band(base, f => f >= 4000) / 10, 'Damp 3 kHz: верх срезан');
  assert.ok(band(run({ boom: 80 }), f => f < 120) > band(base, f => f < 120) * 2, 'Boom: низ сильнее');
  assert.ok(band(run({ crunch: 70 }), f => f >= 4000) > band(base, f => f >= 4000), 'Crunch: верх ярче');
  assert.ok(L.rmsOf(run({ drive: 50 })) > L.rmsOf(base) * 1.5, 'Drive: громче');
  assert.ok(L.peakOf(L.drumBuss(Float32Array.from(x, v => v * 4), { ...FLAT, type: 'Hard', drive: 100 }, SR)) <= 1 + 1e-6, 'Hard: клиппинг, выше 0 dB не пускает');
  const dry = run({ type: 'Hard', drive: 100, crunch: 100, boom: 100, drywet: 0 });
  assert.ok(x.every((v, i) => Math.abs(v - dry[i]) < 1e-6), 'Dry/Wet 0 %: исходный звук');
});
