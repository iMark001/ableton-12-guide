/* Новый дизайн: «Компрессор: крутишь → слышишь» — что знает урок про Compressor (экран лаборатории общий: dyn-lab.js).
   Звук и картинки — настоящий кик и бас лаборатории через D.sim из sim-lab.js. Пять ручек Compressor, у каждой зоны
   «мало / в самый раз / перебор», одна фраза, которая меняется вместе с ручкой, и три мини-картинки.
   Названия и диапазоны ручек берутся из data/devices/compressor.js. Зоны — стартовые точки гида, доводить на слух. */
(function () {
'use strict';
const D = window.D, e = D.esc, S = D.sim;
const KNOBS = ['threshold', 'ratio', 'attack', 'release', 'out'];

function fmt(id, v) {
  if (id === 'ratio') return v >= 100 ? '∞ : 1' : (v < 10 ? v.toFixed(1) : Math.round(v)) + ' : 1';
  if (id === 'attack' || id === 'release') return (v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : Math.round(v)) + ' ms';
  return D.fmtDb(Math.round(v * 10) / 10);
}
function snap(id, v) {
  if (id === 'threshold' || id === 'out') return Math.round(v * 2) / 2;
  if (id === 'ratio') return v > 60 ? 100 : Math.round(v * 10) / 10;
  return v < 1 ? Math.round(v * 100) / 100 : v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
}

/* зоны в единицах ручки для партии kind */
const FIXED = {
  ratio: { all: [[1, 1.5, 'low'], [1.5, 8, 'ok'], [8, 100, 'over']] },
  attack: { kick: [[0.01, 5, 'over'], [5, 60, 'ok'], [60, 1000, 'low']], bass: [[0.01, 0.3, 'over'], [0.3, 40, 'ok'], [40, 1000, 'low']] },
  release: { kick: [[1, 25, 'over'], [25, 250, 'ok'], [250, 3000, 'over']], bass: [[1, 20, 'over'], [20, 300, 'ok'], [300, 3000, 'over']] },
};
const LEGEND = {
  threshold: ['перебор: сжимает слишком сильно', 'в самый раз', 'мало: почти не сжимает'],
  ratio: ['мало', 'в самый раз', 'перебор: почти лимитер'],
  attack: ['перебор: срезает начало', 'в самый раз', 'мало: опаздывает'],
  release: ['слишком быстро: дрожит', 'в самый раз', 'слишком долго: не отпускает'],
  out: ['тихо', 'в самый раз', 'перебор: выше 0 dB'],
};
function classifyThr(gr) { return gr < 1 ? 'low' : gr <= 6 ? 'ok' : 'over'; }
/* раскраска Threshold зависит от сигнала и остальных ручек, но не от самого порога: считаем один раз на набор */
const thrZones = new Map();
function zones(id, c, st, sig) {
  if (id === 'threshold') {
    const key = st.kind + sig.wave.length + JSON.stringify({ ...st.p, threshold: 0, out: 0, makeup: 0 });
    if (!thrZones.has(key)) {
      const segs = [];
      for (let v = c.min; v <= c.max; v += 2) {
        const k = classifyThr(S.grLoud(sig, { ...st.p, threshold: v })), last = segs[segs.length - 1];
        if (last && last[2] === k) last[1] = v + 2; else segs.push([v, v + 2, k]);
      }
      thrZones.set(key, segs);
    }
    return thrZones.get(key);
  }
  if (id === 'out') {
    const base = S.compress(sig, { ...st.p, out: 0 }).outPeakDb;
    return [[c.min, -18 - base, 'low'], [-18 - base, -base, 'ok'], [-base, c.max, 'over']];
  }
  return FIXED[id][st.kind] || FIXED[id].all;
}

/* одна фраза под ручкой: меняется вместе со значением */
function verdict(id, k, st, res, side) {
  const v = fmt(id, st.p[id]), gr = res.grLoud.toFixed(1), kick = st.kind === 'kick';
  const T = {
    threshold: { low: `Порог высоко: сжимаются только верхушки, срезано около ${gr} dB. Разницу почти не слышно.`,
      ok: kick ? `Срезано около ${gr} dB на ударах. Кик плотнее, удар живой.` : `Срезано около ${gr} dB на громких нотах. Ноты стали ровнее по громкости.`,
      over: `Срезано ${gr} dB: звук прижат и плоский. Это перебор, подними порог.` },
    ratio: { low: `Ratio ${v}: почти не сжимает. Звук как без компрессора.`,
      ok: `Ratio ${v}: ${st.p.ratio <= 4 ? 'мягко' : 'плотно'}. Громкие места тише, звук ещё живой.`,
      over: `Ratio ${v}: почти лимитер. Всё, что выше порога, упирается в потолок. Звук плоский.` },
    attack: kick
      ? { over: `Attack ${v}: компрессор срезает щелчок сразу. Кик звучит мягче и тупее.`, ok: `Attack ${v}: щелчок успевает пройти до сжатия. Удар звучит сильнее.`, low: `Attack ${v}: компрессор опаздывает к короткому кику и почти ничего не делает.` }
      : { over: `Attack ${v}: слишком быстро для баса, волна может искажаться.`, ok: `Attack ${v}: громкие ноты сжимаются, начало ноты остаётся.`, low: `Attack ${v}: компрессор не успевает к нотам, разница громкости остаётся.` },
    release: { over: side === 'left' ? `Release ${v}: компрессор отпускает слишком быстро, звук дрожит.` : `Release ${v}: компрессор не успевает отпустить. Следующий ${kick ? 'удар' : 'звук'} уже прижат, всё тише и площе.`,
      ok: kick ? `Release ${v}: компрессор отпускает до следующего удара.` : `Release ${v}: отпускает между нотами, бас не качает.` },
    out: { low: `Out ${v}: на выходе тихо. Сравнивать нечестно: тихое всегда кажется хуже.`, ok: `Out ${v}: громкость нормальная, пики ниже 0 dB.`, over: `Out ${v}: пики выше 0 dB. На мастере это перегруз.` },
  };
  return T[id][k];
}
const LR = {
  threshold: ['порог ниже, сжатия больше', 'порог выше, сжатия меньше'],
  ratio: ['мягче, до 1 : 1 (сжатия нет)', 'жёстче, до ∞ : 1 (лимитер)'],
  attack: ['быстрее, срезает начало звука', 'медленнее, пропускает удар'],
  release: ['отпускает быстрее, может дрожать', 'отпускает дольше, может прижимать'],
  out: ['тише', 'громче'],
};
/* три мини-картинки: мало · в самый раз · перебор */
const MINI = {
  threshold: { kick: [[-8, 'low', 'почти не сжимает'], [-18, 'ok', 'срезано 2…6 dB'], [-40, 'over', 'звук плоский']], bass: [[-10, 'low', 'почти не сжимает'], [-21.5, 'ok', 'ноты ровнее'], [-40, 'over', 'звук плоский']] },
  ratio: { all: [[1.2, 'low', 'как без компрессора'], [4, 'ok', 'плотно, живо'], [100, 'over', 'упирается в потолок']] },
  attack: { kick: [[300, 'low', 'опаздывает'], [20, 'ok', 'щелчок проходит'], [0.05, 'over', 'щелчок срезан']], bass: [[200, 'low', 'опаздывает'], [10, 'ok', 'ноты ровнее'], [0.05, 'over', 'может искажать']] },
  release: { all: [[5, 'over', 'дрожит'], [80, 'ok', 'отпускает вовремя'], [1500, 'over', 'не отпускает']] },
  out: { all: [[-20, 'low', 'тихо'], [0, 'ok', 'нормально'], [12, 'over', 'выше 0 dB']] },
};

/* Attack, Release и Ratio слышно, только когда порог в разумной зоне: иначе компрессор жмёт всё время или стоит.
   Порог оцениваем при обычных Ratio 4 : 1, Attack 10 ms, Release 100 ms — не по той ручке, которую сейчас крутят */
function hint(id, st, sig) {
  if (!['attack', 'release', 'ratio'].includes(id)) return '';
  const tk = classifyThr(S.grLoud(sig, { threshold: st.p.threshold, ratio: 4, attack: 10, release: 100, knee: 0 }));
  if (tk === 'ok') return '';
  return tk === 'over' ? 'Сейчас порог слишком низко: компрессор жмёт всё время, и эту ручку слышно хуже. Верни Threshold в зелёную зону.'
    : 'Сейчас порог высоко: компрессор почти не работает, и эта ручка почти ничего не меняет. Опусти Threshold в зелёную зону.';
}
function readout(res, st, sig) {
  const off = S.compress(sig, { ...st.p, threshold: 6, ratio: 1, makeup: false, out: 0 });
  const parts = [`Срезано на громких местах: <b>${e(res.grLoud.toFixed(1))} dB</b>`];
  if (st.kind === 'kick') {
    const d = S.punch(res) - S.punch(off);
    parts.push(`Щелчок кика: <b>${d > 0.8 ? 'сильнее' : d < -0.8 ? 'слабее' : 'как был'}</b>`);
  } else parts.push(`Разница громких и тихих нот: <b>${e(Math.round(S.spread(off)))} → ${e(Math.round(S.spread(res)))} dB</b>`);
  parts.push(`Пик на выходе: <b style="color:${res.outPeakDb > 0 ? 'var(--c-bad-text)' : 'inherit'}">${e(D.fmtDb(Math.round(res.outPeakDb * 10) / 10))}</b>`);
  return parts;
}

D.compLab = function (host, opts) {
  const C = Object.fromEntries(D.DEV.compressor.controls.map(c => [c.id, c]));
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt, snap, zones,
    legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout,
    tag: (id, k, side) => (id === 'release' && k === 'over' ? (side === 'left' ? 'быстро' : 'долго') : ''),
    kinds: [{ id: 'kick', t: 'Кик' }, { id: 'bass', t: 'Бас' }], color: kind => D.PART_COLOR[kind === 'kick' ? 'kick' : 'bass'],
    devName: 'Compressor', toggle: { key: 'makeup', term: 'makeup', label: 'Makeup', sub: 'громкость возвращается сама' },
    signal: S.signal, process: S.compress, audio: S.audio, line: p => ({ thrDb: p.threshold }), lineName: 'порог', full: 0.6,
    note: 'Звук и картинка сделаны в браузере и показывают принцип. В Live смотри индикатор GR на самом устройстве.',
  });
};
D.compFmt = fmt;
})();
