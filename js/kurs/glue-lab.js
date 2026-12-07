/* Новый дизайн: урок «Glue Compressor: склейка» — что знает лаборатория про Glue (экран общий: dyn-lab.js).
   Звук: барабанная группа мини-трека (кик, клэп, хэты) и весь мини-трек. Ручки и ступени — data/devices/glue-compressor.js.
   По мануалу Live 12: своей ручки Knee нет, колено жёстче с ростом Ratio; Makeup примерно по стрелке возвращает громкость;
   Release A — две скорости (медленная основа и быстрая на ударах); Dry/Wet смешивает сжатый и исходный звук.
   Колено 6, 3 и 1 dB для Ratio 2, 4 и 10 — наше приближение, на экран не выводится. Зоны замерены на этом звуке, доводить на слух. */
(function () {
'use strict';
const D = window.D, e = D.esc, S = D.sim, L = D.lab.L, SR = D.lab.SR;
const KNOBS = ['threshold', 'ratio', 'attack', 'release', 'makeup', 'drywet'];
const KNEE = { 2: 6, 4: 3, 10: 1 };

/* ── звук ── */
const toLab = p => ({ thr: p.threshold, ratio: +p.ratio, atk: +p.attack, rel: p.release === 'A' ? 100 : +p.release * 1000,
  autoRel: p.release === 'A', knee: KNEE[p.ratio] ?? 3, range: p.range ?? 70 });
/* Makeup — только сжатому звуку, потом смесь с исходным (так работает параллельная склейка в заводском «Drum - Full Parallel») */
function glueWave(x, p) {
  const r = L.compress(x, x, toLab(p), SR), k = S.toLin(p.makeup || 0), w = (p.drywet ?? 100) / 100;
  const y = new Float32Array(x.length), gr = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { y[i] = x[i] * (1 - w) + r.y[i] * k * w; gr[i] = -r.gr[i]; }
  return { y, gr };
}
const process = (sig, p) => { const r = glueWave(sig.wave, p); return S.result(sig, r.y, r.gr); };
const audio = (kind, p, bypass) => S.audioWith('glue', glueWave, kind, p, bypass);
const grLoud = (sig, p) => S.grLoudLab(sig, toLab(p));
/* порог, при котором стрелка покажет target dB: сравнивать настройки честно, при одинаковом сжатии */
function thrFor(sig, p, target) {
  let lo = -40, hi = 0;
  for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (grLoud(sig, { ...p, threshold: mid }) > target) lo = mid; else hi = mid; }
  return Math.round((lo + hi)) / 2;
}
const minGr = res => { let m = Infinity; for (let i = 0; i < res.gr.length; i++) if (res.gr[i] < m) m = res.gr[i]; return m; };

/* ── ручки ── */
function fmt(id, v) {
  if (id === 'ratio') return String(v);                 /* у Glue в Live ступени подписаны 2, 4, 10 */
  if (id === 'attack') return v + ' ms';
  if (id === 'release') return v === 'A' ? 'A' : v + ' s';
  if (id === 'drywet') return Math.round(v) + ' %';
  return D.fmtDb(Math.round(v * 10) / 10);
}
const snap = (id, v) => (id === 'drywet' ? Math.round(v) : Math.round(v * 2) / 2);
/* на шине обычно 1…3 dB, в техно до 4 (гид). В параллели (Dry/Wet меньше 90 %) жмут сильнее: заводской «Drum - Full Parallel»
   ставит Makeup +8.1 dB, а Makeup по мануалу примерно равен стрелке — поэтому там зелёное до 10 dB */
const isPar = p => (p.drywet ?? 100) < 90;
const classify = (gr, par) => (gr < 1 ? 'low' : gr <= (par ? 10 : 4) ? 'ok' : 'over');
/* ступени: Attack 0.01 ms на барабанах ослабляет удар (замер «Щелчок кика: слабее»), на всём миксе так часто делают на мастере */
const STEPZ = {
  ratio: { all: ['ok', 'ok', 'over'] },
  attack: { drums: ['over', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'], mix: ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'] },
  release: { all: ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok'] },
};
const thrZones = new Map();
function zones(id, c, st, sig) {
  if (id === 'threshold') {
    const key = st.kind + sig.wave.length + JSON.stringify({ ...st.p, threshold: 0, makeup: 0, drywet: isPar(st.p) });
    if (!thrZones.has(key)) {
      const segs = [];
      for (let v = c.min; v < c.max; v += 2) {
        const k = classify(grLoud(sig, { ...st.p, threshold: v }), isPar(st.p)), last = segs[segs.length - 1];
        if (last && last[2] === k) last[1] = v + 2; else segs.push([v, v + 2, k]);
      }
      thrZones.set(key, segs);
    }
    return thrZones.get(key);
  }
  if (id === 'makeup') {
    /* «в самый раз» — примерно по стрелке (мануал) и без пиков выше 0 dB */
    const g = grLoud(sig, st.p), head = -process(sig, { ...st.p, makeup: 0 }).outPeakDb;
    const a = Math.max(0, g - 1.5), b = Math.max(a, Math.min(g + 1.5, head));
    return [[0, a, 'low'], [a, b, 'ok'], [b, 20, 'over']];
  }
  if (id === 'drywet') return [[0, 30, 'low'], [30, 100, 'ok']];
  return STEPZ[id][st.kind] || STEPZ[id].all;
}
const LEGEND = {
  threshold: ['перебор: прижимает всё', 'в самый раз', 'мало: почти не сжимает'],
  ratio: ['2: мягкая склейка', 'в самый раз', '10: почти лимитер'],
  attack: ['быстро: срезает начало удара', 'в самый раз', 'медленно: удар проходит'],
  release: ['быстро: качает в такт', 'в самый раз', 'A: сам подстраивается'],
  makeup: ['тише, чем было', 'в самый раз', 'громче, чем было'],
  drywet: ['0 %: только исходный звук', 'в самый раз', '100 %: только сжатый'],
};
const LR = {
  threshold: ['порог ниже, склейки больше', 'порог выше, склейки меньше'],
  ratio: ['мягче', 'жёстче, до почти лимитера'],
  attack: ['быстрее: срезает начало удара', 'медленнее: удар проходит'],
  release: ['быстрее: отпускает до следующего удара', 'медленнее, в конце A (авто)'],
  makeup: ['тише', 'громче'],
  drywet: ['больше исходного звука', 'больше сжатого звука'],
};
const MINI = {
  threshold: { drums: [[-12, 'low', 'почти не сжимает'], [-20, 'ok', 'склейка 1…3 dB'], [-36, 'over', 'всё прижато']],
    mix: [[-8, 'low', 'почти не сжимает'], [-16, 'ok', 'склейка 1…3 dB'], [-32, 'over', 'всё прижато']] },
  ratio: { all: [['2', 'ok', 'мягкая склейка'], ['4', 'ok', 'плотнее'], ['10', 'over', 'почти лимитер', 'жёстко']] },
  attack: { drums: [['0.01', 'over', 'звуки ближе, но удар тише'], ['1', 'ok', 'быстро, удар почти проходит'], ['30', 'ok', 'удар проходит']],
    mix: [['0.01', 'ok', 'микс плотнее и ровнее', 'быстро'], ['1', 'ok', 'быстро, удар почти проходит'], ['30', 'ok', 'удар проходит', 'медленно']] },
  release: { all: [['0.1', 'ok', 'качает в такт ударам', 'быстро'], ['1.2', 'ok', 'держит сжатие между ударами', 'медленно'], ['A', 'ok', 'сам выбирает скорость', 'авто']] },
  makeup: { all: [[0, 'low', 'тише, чем было'], [2, 'ok', 'как было'], [10, 'over', 'громче, чем было']] },
  drywet: { all: [[0, 'low', 'без склейки'], [50, 'ok', 'параллельно', 'параллельно'], [100, 'ok', 'полная склейка']] },
};
function tag(id, k, side, st) {
  if (id === 'ratio' && k === 'over') return 'жёстко';
  if (id !== 'release') return '';
  const v = st.p.release;
  return v === 'A' ? 'авто' : +v <= 0.2 ? 'быстро' : +v >= 0.8 ? 'медленно' : '';
}

/* ── фразы ── */
function verdict(id, k, st, res) {
  const v = fmt(id, st.p[id]), g = res.grLoud.toFixed(1), drums = st.kind === 'drums';
  if (id === 'threshold') return {
    low: `Порог высоко: срезано ${g} dB. Glue почти не работает.`,
    ok: isPar(st.p) ? `Срезано около ${g} dB. В параллели жмут сильнее: исходный звук рядом сохраняет удар.`
      : drums ? `Срезано около ${g} dB на ударах. Вся группа сжимается вместе, барабаны звучат как одно целое.` : `Срезано около ${g} dB. Весь микс сжимается вместе и звучит цельнее.`,
    over: isPar(st.p) ? `Срезано ${g} dB: даже для параллели много. Подними Threshold.` : `Срезано ${g} dB: для склейки это много, группа прижата. На шине обычно 1…3 dB, в техно до 4.`,
  }[k];
  if (id === 'ratio') return { 2: 'Ratio 2: мягкая склейка. С неё начинают на шине и на мастере.',
    4: 'Ratio 4: плотнее. На барабанной шине в проектах из папки это самый частый выбор (87 из 161).',
    10: 'Ratio 10: почти лимитер, удары упираются в порог. На мастере так делают часто: Glue срезает пики перед Limiter.' }[st.p.ratio];
  if (id === 'attack') {
    const a = +st.p.attack;
    if (a === 0.01) return drums ? 'Attack 0.01 ms: срезает самое начало удара. Звуки ближе друг к другу, но удар кика тише.'
      : 'Attack 0.01 ms: срезает начало каждого удара, микс плотнее и ровнее. На мастере в проектах из папки это самый частый выбор (149 из 365).';
    return a < 3 ? `Attack ${v}: быстро. Начало удара почти проходит, группа плотнее.` : `Attack ${v}: начало удара проходит, хвосты подтягиваются. Удар живой.`;
  }
  if (id === 'release') {
    const h = minGr(res).toFixed(1), r = st.p.release;
    if (r === 'A') return `Release A: сам выбирает скорость. По мануалу это две скорости: медленная как основа и быстрая на ударах. Между ударами держит ${h} dB.`;
    if (+r <= 0.2) return +h < 0.15 ? `Release ${v}: отпускает полностью до следующего удара. Группа качает в такт.`
      : `Release ${v}: отпускает до следующего удара, между ударами держит ${h} dB. Группа качает в такт.`;
    if (+r >= 0.8) return `Release ${v}: отпускает медленно, между ударами держит ${h} dB. Ровно, но удар мягче.`;
    return `Release ${v}: между ударами держит ${h} dB. Склейка ровнее, удар чуть мягче.`;
  }
  if (id === 'makeup') return {
    low: `Makeup ${v}: тише, чем до Glue. Сравнивать нечестно: тихое всегда кажется хуже. Стрелка показывает ${g} dB: верни примерно столько.`,
    ok: `Makeup ${v}: громкость как до Glue (стрелка ${g} dB). Теперь сравнение честное.`,
    over: res.outPeakDb > 0 ? `Makeup ${v}: громче, чем было, пики выше 0 dB. Это перегруз.` : `Makeup ${v}: громче, чем было. Громкое кажется лучше, это обман слуха: сравнивай на одной громкости.`,
  }[k];
  const w = Math.round(st.p.drywet);
  return w < 30 ? `Dry/Wet ${w} %: почти только исходный звук, склейки мало.`
    : w < 100 ? `Dry/Wet ${w} %: параллельная склейка. Плотность от сжатого звука и живой удар от исходного.`
      : 'Dry/Wet 100 %: слышен только сжатый звук, полная склейка.';
}
function hint(id, st, sig) {
  if (!['ratio', 'attack', 'release'].includes(id)) return '';
  const tk = classify(grLoud(sig, { threshold: st.p.threshold, ratio: '2', attack: '10', release: 'A' }), isPar(st.p));
  if (tk === 'ok') return '';
  return tk === 'over' ? 'Сейчас порог слишком низко: Glue жмёт всё время, и эту ручку слышно хуже. Верни Threshold в зелёную зону.'
    : 'Сейчас порог высоко: Glue почти не работает, и эта ручка почти ничего не меняет. Опусти Threshold в зелёную зону.';
}
function readout(res, st, sig) {
  const d = S.punch(res) - S.punch(sig), pk = Math.round(res.outPeakDb * 10) / 10;
  return [`Срезано на громких местах: <b>${e(res.grLoud.toFixed(1))} dB</b>`,
    `Щелчок кика: <b>${d > 0.8 ? 'сильнее' : d < -0.8 ? 'слабее' : 'как был'}</b>`,
    `Кик над остальным: <b>${e(Math.round(S.gap(sig.wave)))} → ${e(Math.round(S.gap(res.wave)))} dB</b>`,
    `Пик на выходе: <b style="color:${pk > 0 ? 'var(--c-bad-text)' : 'inherit'}">${e(D.fmtDb(pk))}</b>`];
}

D.glueLab = function (host, opts) {
  const C = Object.fromEntries(D.DEV['glue-compressor'].controls.map(c => [c.id, c]));
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt, snap, zones,
    legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout, tag: (id, k, side) => tag(id, k, side, opts.state),
    kinds: [{ id: 'drums', t: 'Барабаны' }, { id: 'mix', t: 'Весь микс' }], kindsLabel: 'Что склеиваем',
    color: kind => (kind === 'drums' ? D.PART_COLOR.clap : '#ffc93c'), devName: 'Glue',
    signal: S.signal, process, audio, loopBeats: S.loopBeats, line: p => ({ thrDb: p.threshold }), lineName: 'порог',
    full: kind => (kind === 'mix' ? 0.9 : 0.6),
    note: 'Звук и картинка сделаны в браузере и показывают принцип. Порог в вариантах подобран под этот трек: в твоём громкость другая, поэтому смотри на стрелку Glue, а не на число.',
  });
};
D.glueSim = { process, audio, grLoud, thrFor, fmt, toLab };
})();
