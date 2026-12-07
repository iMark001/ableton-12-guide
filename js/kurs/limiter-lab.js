/* Новый дизайн: урок «Limiter: потолок и громкость» — что знает лаборатория про Limiter (экран общий: dyn-lab.js).
   Звук: весь мини-трек. Ручки — data/devices/limiter.js, работа — по мануалу Live 12: с Maximize ручка Ceiling становится Threshold,
   Input Gain — Output; опускаешь Threshold — сигнал поднимается на столько же, потолок задаёт Output. Lookahead здесь 3 ms, Auto Release нет:
   Release показан ручкой, чтобы было слышно, что он делает. Зоны: срезано до 6 dB (мануал: больше 6 dB заметно меняет звук), Output по гиду. */
(function () {
'use strict';
const D = window.D, e = D.esc, S = D.sim, L = D.lab.L, SR = D.lab.SR;
const KNOBS = ['threshold', 'output', 'release'];

/* ── звук: Maximize = поднять на (Output − Threshold) и не пустить выше Output ── */
function limWave(x, p) {
  const k = S.toLin(p.output - p.threshold), pre = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) pre[i] = x[i] * k;
  const r = L.limit(pre, p.output, SR, p.release, 3);
  return { y: r.y, gr: Float32Array.from(r.gr, v => -v) };
}
function process(sig, p) {
  const r = limWave(sig.wave, p);
  return S.result(sig, r.y, r.gr, { louder: S.toDb(L.rmsOf(r.y)) - S.toDb(L.rmsOf(sig.wave)) });
}
const audio = (kind, p, bypass) => S.audioWith('lim', limWave, kind, p, bypass);

/* ── ручки ── */
function fmt(id, v) {
  if (id === 'release') return (v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : Math.round(v)) + ' ms';
  return D.fmtDb(Math.round(v * 10) / 10);
}
function snap(id, v) {
  if (id === 'release') return v < 1 ? Math.round(v * 100) / 100 : v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
  return id === 'output' && v > -3 ? Math.round(v * 10) / 10 : Math.round(v * 2) / 2;
}
const classify = gm => (gm < 1 ? 'low' : gm <= 6 ? 'ok' : 'over');
/* раскраска Threshold — по наибольшему срезу: он равен тому, насколько самый громкий пик выше потолка,
   и не зависит ни от Output (громкость поднимается вместе с потолком), ни от Release */
const thrZones = new Map();
function zones(id, c, st, sig) {
  if (id === 'threshold') {
    const key = st.kind + sig.wave.length;
    if (!thrZones.has(key)) {
      const segs = [];
      for (let v = c.min; v < c.max; v += 1) {
        const k = classify(process(sig, { threshold: v, output: 0, release: 100 }).grMax), last = segs[segs.length - 1];
        if (last && last[2] === k) last[1] = v + 1; else segs.push([v, v + 1, k]);
      }
      thrZones.set(key, segs);
    }
    return thrZones.get(key);
  }
  if (id === 'output') return [[c.min, -3, 'low'], [-3, -0.3, 'ok'], [-0.3, c.max, 'over']];
  return [[c.min, 10, 'over'], [10, 1000, 'ok'], [1000, c.max, 'over']];
}
const LEGEND = {
  threshold: ['перебор: всё сплющено', 'в самый раз', 'мало: почти не работает'],
  output: ['тише', 'в самый раз', 'впритык к 0 dB'],
  release: ['быстро: низ может хрипеть', 'в самый раз', 'долго: трек проседает'],
};
const LR = {
  threshold: ['ниже: громче, но площе', 'выше: тише, но живее'],
  output: ['потолок ниже, трек тише', 'потолок выше, до 0 dB'],
  release: ['отпускает быстрее: громче и жёстче', 'отпускает дольше: мягче, но тише'],
};
const MINI = {
  threshold: { all: [[-2, 'low', 'почти не работает'], [-5, 'ok', 'громче, удар живой'], [-14, 'over', 'сплющено']] },
  output: { all: [[-6, 'low', 'тише'], [-1, 'ok', 'запас для стримингов'], [0, 'over', 'впритык к 0 dB']] },
  release: { all: [[0.3, 'over', 'низ может хрипеть', 'быстро'], [100, 'ok', 'отпускает вовремя'], [2000, 'over', 'трек проседает', 'долго']] },
};

/* ── фразы ── */
function verdict(id, k, st, res, side) {
  const v = fmt(id, st.p[id]), gm = res.grMax.toFixed(1), up = D.fmtDb(Math.round(res.louder * 10) / 10);
  if (id === 'threshold') return {
    low: `Threshold ${v}: Limiter почти не работает, срезано ${gm} dB. Трек тише, чем мог бы быть.`,
    ok: `Threshold ${v}: срезает до ${gm} dB на самых громких ударах. Трек громче на ${up}, удар живой.`,
    over: `Threshold ${v}: срезает ${gm} dB. Громко, но удар кика сплющен, трек плоский. Если нужно резать больше 6 dB, лучше поправить микс.`,
  }[k];
  if (id === 'output') {
    if (k === 'low') return `Output ${v}: трек тише, чем мог бы быть.`;
    if (k === 'over') return `Output ${v}: впритык к 0 dB. После перевода в mp3 пики чуть вырастут и выйдут выше 0: может быть треск.`;
    return st.p.output <= -1 ? `Output ${v}: пики не выше ${v}. Запас нужен: после перевода в mp3 и aac пики чуть вырастают.`
      : `Output ${v}: так часто делают для клубного WAV. Для стримингов лучше −1 dB.`;
  }
  if (k === 'ok') return `Release ${v}: отпускает между ударами, трек дышит. Громче на ${up}.`;
  return side === 'left' ? `Release ${v}: очень быстро. Громче и жёстче, но громкость меняется внутри каждой волны баса: низ может хрипеть.`
    : `Release ${v}: отпускает слишком долго. После каждого удара кика весь трек тише: громче всего на ${up}.`;
}
function hint(id, st, sig) {
  if (id !== 'release') return '';
  const gm = process(sig, { ...st.p, output: 0 }).grMax;
  return gm < 1 ? 'Сейчас Limiter почти не срезает: Release слышно, только когда он работает. Опусти Threshold в зелёную зону.' : '';
}
function readout(res, st, sig) {
  const pk = Math.round(res.outPeakDb * 10) / 10;
  return [`Срезано: <b>до ${e(res.grMax.toFixed(1))} dB</b>`, `Громче на: <b>${e(D.fmtDb(Math.round(res.louder * 10) / 10))}</b>`,
    `Кик над остальным: <b>${e(Math.round(S.gap(sig.wave)))} → ${e(Math.round(S.gap(res.wave)))} dB</b>`,
    `Пик на выходе: <b style="color:${pk > 0 ? 'var(--c-bad-text)' : 'inherit'}">${e(D.fmtDb(pk))}</b>`];
}

D.limLab = function (host, opts) {
  const DC = Object.fromEntries(D.DEV.limiter.controls.map(c => [c.id, c]));
  const C = {
    threshold: { ...DC.ceiling, id: 'threshold', name: 'Threshold' },
    output: { ...DC.output, name: 'Output' },
    release: { ...DC.release, range: '0.01…3000 ms' },
  };
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt, snap, zones,
    legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout,
    tag: (id, k, side) => (id === 'release' && k === 'over' ? (side === 'left' ? 'быстро' : 'долго') : ''),
    kinds: [{ id: 'mix', t: 'Весь микс' }], color: () => '#ffc93c', devName: 'Limiter',
    signal: S.signal, process, audio, loopBeats: S.loopBeats, line: p => ({ ceilingDb: p.output }), lineName: 'потолок', full: 1,
    note: 'Звук и картинка сделаны в браузере и показывают принцип. Здесь включён Maximize: ручки называются Threshold и Output. Без Maximize в Live это Ceiling и Input Gain. Lookahead здесь 3 ms.',
  });
};
D.limSim = { process, audio, fmt, limWave };
})();
