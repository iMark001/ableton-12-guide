/* Новый дизайн: лаборатория «Споры частот» (модуль «Частоты», урок 2). Экран общий (dyn-lab.js), EQ и картинка — из eq-lab.js.
   Споры считает движок (js/lab/lab-core.js, L.clashes): партия закрыта, если другая в той же полосе не тише её больше чем на 6 dB.
   В мини-треке движок находит: пэд закрывает плак (317 Hz…1.6 kHz) и пэд закрывает бас (159…252 Hz). Уступает пэд — фон.
   Спектр пэда после EQ = спектр до + кривая EQ (та же формула, что звучит), поэтому спор пересчитывается сразу. */
(function () {
'use strict';
const D = window.D, e = D.esc, LB = D.lab, L = LB.L, SR = LB.SR, Q = D.eqSim;
const FC = L.BANDS.map(b => b.c), B = FC.length;
const KNOBS = ['lcfreq', 'pkfreq', 'pkgain', 'pkq'];
const PAIRS = { pluck: { masker: 'pad', masked: 'pluck' }, bass: { masker: 'pad', masked: 'bass' } };
const NM = { pad: ['Пэд', 'пэд', 'пэда'], pluck: ['Плак', 'плак', 'плака'], bass: ['Бас', 'бас', 'баса'] };
const specs = {};
const specOf = id => specs[id] || (specs[id] = L.spectrogram(LB.getRaw()[id], SR));

/* спор пары после EQ у той, что уступает */
function clashOf(pair, p) {
  const cb = L.eqCurve(p, FC, SR), sp = specOf(pair.masker);
  const eqd = { frames: sp.frames, data: Float32Array.from(sp.data, (v, i) => v + cb[i % B]) };
  const r = L.clashes({ [pair.masker]: eqd, [pair.masked]: specOf(pair.masked) }, [pair.masker, pair.masked]);
  return r.pairs.find(x => x.masker === pair.masker && x.masked === pair.masked) || null;
}
const sigs = {};
function signal(kind) {
  if (!sigs[kind]) {
    const pair = PAIRS[kind];
    sigs[kind] = { kind, pair, wave: LB.getRaw()[pair.masker], avg: L.avgSpectrum(specOf(pair.masker)), maskedAvg: L.avgSpectrum(specOf(pair.masked)), base: clashOf(pair, Q.FLAT) };
  }
  return sigs[kind];
}
function process(sig, p) {
  const r = Q.process(sig, p), c = clashOf(sig.pair, p);
  return { ...r, clash: c, power: c ? c.score / sig.base.score : 0 };
}
const acache = new Map();
function audio(kind, p, bypass) {
  const key = kind + bypass + JSON.stringify(p);
  if (!acache.has(key)) {
    if (acache.size > 24) acache.delete(acache.keys().next().value);
    const pair = PAIRS[kind], raw = LB.getRaw(), x = raw[pair.masker], m = bypass ? x : L.eq(x, p, SR);
    const other = p.two ? raw[pair.masked] : Q.rest(pair.masker).wave;
    /* «только эти две» — пара поднята до −6 dB по пику (одинаково для «Без» и «С EQ»), в треке — как в миксе */
    let k = 1;
    if (p.two) { let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i] + other[i])); k = L.dbToGain(-6) / Math.max(pk, 1e-9); }
    acache.set(key, Float32Array.from(m, (v, i) => Math.max(-1, Math.min(1, (v + other[i]) * k))));
  }
  return acache.get(key);
}

/* ── ручки ── */
function zones(id, c, st) {
  const base = signal(st.kind).base;
  if (id === 'lcfreq') return [[c.min, Q.Z.pad.lc[0], 'low'], [Q.Z.pad.lc[0], Q.Z.pad.lc[1], 'ok'], [Q.Z.pad.lc[1], c.max, 'over']];
  if (id === 'pkfreq') return Math.abs(st.p.pkgain) < 0.05 ? [[c.min, c.max, 'low']] : [[c.min, base.lo, 'low'], [base.lo, base.hi, 'ok'], [base.hi, c.max, 'low']];
  if (id === 'pkgain') return [[c.min, -6.25, 'over'], [-6.25, -2, 'ok'], [-2, 2, 'low'], [2, c.max, 'over']];
  return [[c.min, 0.7, 'low'], [0.7, 4, 'ok'], [4, c.max, 'over']];
}
const LEGEND = {
  lcfreq: ['ниже: низ пэда остаётся', 'в самый раз', 'выше: пэд тонкий'], pkfreq: ['мимо', 'там, где спор', 'мимо'],
  pkgain: ['глубоко', 'едва слышно', 'подъём: спор сильнее'], pkq: ['широко', 'в самый раз', 'узко'],
};
const LR = {
  lcfreq: ['срез ниже: у пэда больше низа', 'срез выше: низ свободен для баса'], pkfreq: ['колокол ближе к низу', 'колокол ближе к верху'],
  pkgain: ['вырез: пэд уступает место', 'подъём: пэд закрывает ещё сильнее'], pkq: ['колокол шире', 'колокол уже'],
};
const MINI = {
  lcfreq: { bass: [[100, 'low', 'спор остался'], [250, 'ok', 'спора нет'], [900, 'over', 'пэд тонкий']],
    pluck: [[30, 'low', 'как есть'], [250, 'ok', 'плак не освободил'], [900, 'over', 'пэд тонкий']] },
  pkfreq: { pluck: [[150, 'low', 'низ пэда', 'мимо'], [900, 'ok', 'там, где плак'], [5000, 'low', 'верх пэда', 'мимо']],
    bass: [[60, 'low', 'самый низ', 'мимо'], [200, 'ok', 'там, где бас'], [2000, 'low', 'середина', 'мимо']] },
  pkgain: { all: [[-12, 'over', 'дыра в пэде', 'глубоко'], [-6, 'ok', 'спор слабее'], [6, 'over', 'спор сильнее', 'подъём']] },
  pkq: { all: [[0.3, 'low', 'весь пэд тише', 'широко'], [0.71, 'ok', 'спор слабее'], [8, 'over', 'почти без толку', 'узко']] },
};

/* ── фразы ── */
const pct = res => Math.round(res.power * 100);
const range = c => `${Q.hzTxt(c.lo)}…${Q.hzTxt(c.hi)}`;
const left = res => (res.clash ? `Спор остался на ${range(res.clash)}: ${pct(res)} % от того, что было.` : 'Спора больше нет.');
function verdict(id, k, st, res, side) {
  const v = Q.fmt(id, st.p[id]), m = NM[signal(st.kind).pair.masked], base = signal(st.kind).base, p = st.p;
  if (id === 'lcfreq') {
    if (k === 'over') return `Low Cut ${v}: ${left(res)} Но пэд тонкий: срез задел его тело. Опусти, пока красная зона не начнёт появляться.`;
    if (st.kind === 'pluck') return `Low Cut ${v}: на спор с плаком почти не влияет: плак живёт выше, на ${range(base)}. Тут нужен колокол.`;
    return res.clash ? `Low Cut ${v}: ${left(res)} Подними Low Cut выше, пока красная зона не исчезнет.` : `Low Cut ${v}: ниже среза у пэда ничего нет, низ свободен для баса. ${left(res)}`;
  }
  if (id === 'pkfreq') {
    if (Math.abs(p.pkgain) < 0.05) return `Peak Freq ${v}: Gain стоит на 0 dB, колокол ничего не меняет.`;
    return k === 'ok' ? `Peak Freq ${v}: колокол там, где пэд закрывает ${m[1]}. ${left(res)}` : `Peak Freq ${v}: мимо. ${m[0]} спорит с пэдом на ${range(base)}: перенеси колокол туда.`;
  }
  if (id === 'pkgain') {
    if (k === 'low') return `Peak Gain ${v}: почти ничего не меняет. ${left(res)}`;
    if (k === 'ok') return `Вырез ${v}: пэд уступает место, ${m[1]} слышнее. ${left(res)}`;
    return side === 'left' ? `Вырез ${v}: ${left(res)} Но в пэде дыра: у пэдов в проектах из твоей папки режут до −6 dB.` : `Подъём ${v}: пэд закрывает ${m[1]} ещё сильнее. Тут нужен вырез, а не подъём.`;
  }
  return { low: `Q ${v}: колокол очень широкий, тише стал весь пэд. ${left(res)}`, ok: `Q ${v}: ${left(res)}`,
    over: `Q ${v}: узкий колокол задевает мало. ${left(res)} На этом треке лучше всего широкий колокол, Q около 0.7.` }[k];
}
function hint(id, st) {
  return (id === 'pkfreq' || id === 'pkq') && Math.abs(st.p.pkgain) < 0.05 ? 'Сначала поставь Peak Gain, например −6 dB: тогда видно и слышно, где колокол.' : '';
}
function readout(res, st) {
  const m = NM[signal(st.kind).pair.masked];
  return [`Пэд закрывает ${e(m[1])}: <b>${res.clash ? e(pct(res) + ' %') : 'спора нет'}</b> <span class="d-xs">(было 100 %)</span>`,
    `Где спорят: <b>${res.clash ? e(range(res.clash)) : 'нигде'}</b>`, `Громкость пэда: <b>${e(D.fmtDb(Math.round(res.total * 10) / 10))}</b>`];
}
const TAG = { lcfreq: { over: 'тонко' }, pkfreq: { low: 'мимо' }, pkgain: { low: 'едва слышно', over: '' }, pkq: { low: 'широко', over: 'узко' } };

D.clashLab = function (host, opts) {
  const DC = Object.fromEntries(D.DEV['eq-eight'].controls.map(c => [c.id, c]));
  const C = { lcfreq: { ...DC.lcfreq, name: 'Low Cut', range: '10 Hz…22 kHz, здесь 48 dB/oct' }, pkfreq: { ...DC.pkfreq, name: 'Freq', title: 'Peak Freq' },
    pkgain: { ...DC.pkgain, name: 'Gain', title: 'Peak Gain' }, pkq: { ...DC.pkq, name: 'Q', title: 'Peak Q' } };
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt: Q.fmt, snap: (id, v) => (id === 'pkgain' ? Math.round(v * 2) / 2 : id === 'pkq' ? (v < 1 ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10) : Math.round(v / (v < 100 ? 1 : v < 1000 ? 5 : 50)) * (v < 100 ? 1 : v < 1000 ? 5 : 50)),
    zones, legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout,
    tag: (id, k, side) => (id === 'pkgain' && k === 'over' ? (side === 'left' ? 'глубоко' : 'хуже') : (TAG[id] && TAG[id][k]) || ''),
    kinds: [{ id: 'pluck', t: 'Пэд и плак' }, { id: 'bass', t: 'Пэд и бас' }], kindsLabel: 'Какой спор', color: () => D.PART_COLOR.pad, devName: 'EQ у пэда',
    toggle: { key: 'two', term: 'mask', label: 'Только эти две', sub: 'без остального трека', keep: true },
    signal, process, audio,
    draw: (cv, o) => {
      const sg = o.sig, c = o.bypass ? sg.base : o.res.clash;
      Q.drawSpec(cv, { inAvg: sg.avg, outAvg: o.bypass ? sg.avg : o.res.out, fine: o.bypass ? null : o.res.fine, color: D.PART_COLOR.pad, mini: o.mini, p: o.st.p,
        also: [{ avg: sg.maskedAvg, color: D.PART_COLOR[sg.pair.masked] }], red: c ? [{ lo: c.lo, hi: c.hi, share: c.share }] : [] });
    },
    legendItems: [['lc', 'пэд'], [`background:${D.PART_COLOR.pluck}`, 'плак'], [`background:${D.PART_COLOR.bass}`, 'бас'], ['background:#ffc93c;height:3px', 'кривая EQ у пэда'], ['background:rgba(220,60,61,.5)', 'спор']],
    line: () => ({}), full: 1,
    note: 'Звук и картинка сделаны в браузере и показывают принцип. Спор считает лаборатория: партия закрыта, если другая на тех же частотах не тише её больше чем на 6 dB. Варианты подобраны под этот трек: в твоём частоты другие, смотри на свои партии в Spectrum.',
  });
};
D.clashSim = { signal, process, audio, clashOf, PAIRS };
})();
