/* Новый дизайн: лаборатория Drum Buss (модуль «Перегруз», урок 2). Экран общий (dyn-lab.js), спектр — из sat-lab.js (D.satSim.drawSpec).
   Звук: группа барабанов мини-трека (кик + клэп + хэты) или один кик, пик −6 dB, через L.drumBuss (js/lab/lab-core.js, порядок по мануалу).
   Картинка: слева волна до и после (видно удар, хвост и пики выше 0 dB), справа спектр. «Удар» и «Хвост»: у группы выше 300 Hz, у кика по всей полосе.
   Ручки — data/devices/drum-buss.js. Зелёные зоны: средняя половина проектов из папки SORT (ref/research/projects/als_stats.md,
   «Saturator и Drum Buss по партиям»: группа барабанов — 21 Drum Buss, кик — 13), расширенная до значений гида и заводских пресетов
   (Drum Sharpener +52 %, Drum Softener −57 %, Boom in A 45 %). Damp: гид 8…14 kHz, 20 kHz — без среза. */
(function () {
'use strict';
const D = window.D, e = D.esc, LB = D.lab, L = LB.L, SR = LB.SR, S = D.satSim;
const KNOBS = ['dbdrive', 'dbtype', 'crunch', 'damp', 'transients', 'boom'];
const NAME = { drums: ['Группа', 'группы барабанов', 'барабаны'], kick: ['Кик', 'кика', 'кик'] };
const COLOR = { drums: '#d28e05', kick: D.PART_COLOR.kick };
const FLAT = { comp: false, dbtype: 'Soft', dbdrive: 0, crunch: 0, damp: 20000, transients: 0, boom: 0, freq: 55, decay: 60, drywet: 100 };
const Z = {
  drums: { drive: [[0, 10, 'low'], [10, 26, 'ok'], [26, 100, 'over']], crunch: [[0, 6, 'low'], [6, 24, 'ok'], [24, 100, 'over']], boom: [[0, 28, 'ok'], [28, 100, 'over']] },
  kick: { drive: [[0, 20, 'ok'], [20, 100, 'over']], crunch: [[0, 1, 'ok'], [1, 100, 'low']], boom: [[0, 45, 'ok'], [45, 100, 'over']] },
};
const engine = p => ({ ...p, drive: p.dbdrive, type: p.dbtype });

/* ── звук и цифры ── */
const toDb = a => 10 * Math.log10(Math.max(a, 1e-12));
const N2 = () => Math.round(2 * L.BEAT * SR);
/* группа: удар и хвост выше 300 Hz (клэп, хэты, щелчок кика); кик: вся полоса, его хвост — это низ */
const CUT = { drums: 300, kick: 0 };
function onsetEnergy(y, a, b, kind) {
  const h = CUT[kind] ? L.lowCut(y, CUT[kind], SR) : y; let s = 0;
  for (const on of [0, Math.round(L.BEAT * SR)]) for (let i = on + Math.round(a * SR); i < on + Math.round(b * SR); i++) s += h[i] * h[i];
  return toDb(s);
}
const sigs = {};
function signal(kind) {
  if (!sigs[kind]) {
    const raw = LB.getRaw(), src = kind === 'kick' ? raw.kick : Float32Array.from(raw.kick, (v, i) => v + raw.clap[i] + raw.hats[i]);
    const k = L.dbToGain(-6) / Math.max(L.peakOf(src), 1e-9), full = Float32Array.from(src, v => v * k), wave = full.slice(0, N2()), avg = S.specOf(wave);
    sigs[kind] = { kind, full, wave, avg, rms: L.rmsOf(wave), att: onsetEnergy(wave, 0, 0.008, kind), tail: onsetEnergy(wave, 0.04, 0.11, kind),
      low: S.power(avg, f => f < 120), high: S.power(avg, f => f >= 4000) };
  }
  return sigs[kind];
}
function process(sig, p) {
  const y = L.drumBuss(sig.wave, engine(p), SR), avg = S.specOf(y);
  return { y, avg, att: onsetEnergy(y, 0, 0.008, sig.kind) - sig.att, tail: onsetEnergy(y, 0.04, 0.11, sig.kind) - sig.tail,
    low: toDb(S.power(avg, f => f < 120)) - toDb(sig.low), high: toDb(S.power(avg, f => f >= 4000)) - toDb(sig.high),
    loud: L.gainToDb(L.rmsOf(y) / sig.rms), peak: L.gainToDb(L.peakOf(y)) };
}
const acache = new Map();
function audio(kind, p, bypass) {
  const key = kind + bypass + JSON.stringify(p);
  if (!acache.has(key)) {
    if (acache.size > 16) acache.delete(acache.keys().next().value);
    const x = signal(kind).full, y = bypass ? x : L.drumBuss(x, engine(p), SR);
    acache.set(key, Float32Array.from(y, v => Math.max(-1, Math.min(1, v))));
  }
  return acache.get(key);
}

/* ── картинка: волна (до — серая, после — цвет партии, выше 0 dB — красным) и спектр ── */
function drawWave(g, x0, W, H, o) {
  const mini = o.mini, top = mini ? 4 : 22, bot = mini ? 4 : 18, mid = top + (H - top - bot) / 2, half = (H - top - bot) / 2 - 2;
  const cols = Math.max(20, Math.floor(W / 2)), a = L.envelope(o.sig.wave, cols), b = o.y ? L.envelope(o.y, cols) : null, cw = W / cols, FULL = 1.25;
  const h = v => Math.min(1, v / FULL) * half;
  g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(x0, 0, W, H);
  g.setLineDash([3, 3]); g.strokeStyle = 'rgba(255,255,255,.22)';
  [-1, 1].forEach(s => { g.beginPath(); g.moveTo(x0, mid - s * h(1)); g.lineTo(x0 + W, mid - s * h(1)); g.stroke(); }); g.setLineDash([]);
  g.fillStyle = 'rgba(255,255,255,.22)';
  a.forEach((v, i) => g.fillRect(x0 + i * cw, mid - h(v), Math.max(1, cw - 0.5), 2 * h(v)));
  if (b) {
    g.globalAlpha = 0.55; g.fillStyle = o.color;
    b.forEach((v, i) => g.fillRect(x0 + i * cw, mid - h(v), Math.max(1, cw - 0.5), 2 * h(v)));
    g.globalAlpha = 1; g.fillStyle = '#dc3c3d';
    b.forEach((v, i) => { if (v > 1) { g.fillRect(x0 + i * cw, mid - h(v), Math.max(1, cw - 0.5), h(v) - h(1)); g.fillRect(x0 + i * cw, mid + h(1), Math.max(1, cw - 0.5), h(v) - h(1)); } });
  }
  if (mini) return;
  g.font = '600 10px Manrope, sans-serif'; g.fillStyle = 'rgba(236,235,243,.6)'; g.textAlign = 'left';
  g.fillText(o.bypass ? 'Без Drum Buss' : 'Волна: два удара', x0 + 6, 13);
  g.textAlign = 'right'; g.fillText('0 dB', x0 + W - 4, mid - h(1) - 3); g.fillText('время →', x0 + W - 4, H - 5);
}
function draw(cv, o) {
  const { g, w, h } = S.fit(cv), ww = Math.round(w * (o.mini ? 0.5 : 0.56)), gap = o.mini ? 6 : 10, y = o.bypass ? null : o.res.y;
  drawWave(g, 0, ww, h, { ...o, y });
  S.drawSpec(g, ww + gap, w - ww - gap, h, { inAvg: o.sig.avg, outAvg: o.bypass ? null : o.res.avg, color: o.color, mini: o.mini });
}

/* ── ручки ── */
const hzTxt = v => (v >= 19950 ? '20 kHz' : v >= 1000 ? (v / 1000).toFixed(v < 10000 ? 1 : 0).replace('.0', '') + ' kHz' : Math.round(v) + ' Hz');
function fmt(id, v) {
  if (id === 'dbtype') return String(v);
  if (id === 'damp') return hzTxt(v);
  if (id === 'transients') return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))} %`;
  return `${Math.round(v)} %`;
}
const snap = (id, v) => (id === 'damp' ? Math.round(v / (v < 10000 ? 100 : 500)) * (v < 10000 ? 100 : 500) : Math.round(v));
function zones(id, c, st) {
  const z = Z[st.kind];
  if (id === 'dbdrive') return z.drive;
  if (id === 'crunch') return z.crunch;
  if (id === 'boom') return z.boom;
  if (id === 'dbtype') return ['ok', 'ok', 'ok'];
  if (id === 'damp') return [[c.min, 8000, 'over'], [8000, c.max, 'ok']];
  return [[c.min, -60, 'over'], [-60, 55, 'ok'], [55, c.max, 'over']];
}
const LEGEND = { dbdrive: ['меньше: чище', '', 'больше: грязнее'], dbtype: ['Soft', '', 'Hard'], crunch: ['меньше хруста', '', 'больше: шипит'],
  damp: ['ниже: глухо', '', 'выше: ярко'], transients: ['суше', '', 'удар и хвост'], boom: ['чистый низ', '', 'гул'] };
const LR = {
  dbdrive: ['меньше Drive: чище и тише', 'больше Drive: плотнее, громче и грязнее'], dbtype: ['к Soft: мягче', 'к Hard: жёстче, тяжелее низ'],
  crunch: ['меньше хруста сверху', 'больше хруста: клэп и хэты ярче'], damp: ['ниже: темнее, резкость убрана', 'выше: верх как есть'],
  transients: ['в минус: удар сильнее, хвост короче', 'в плюс: удар и хвост сильнее'], boom: ['меньше бума', 'больше бума: низ тяжелее'],
};
const MINI = {
  dbdrive: { drums: [[0, 'low', 'как есть'], [18, 'ok', 'плотнее'], [70, 'over', 'сплющено']], kick: [[0, 'ok', 'без драйва', 'без драйва'], [15, 'ok', 'плотнее'], [60, 'over', 'грязь']] },
  dbtype: { all: [['Soft', 'ok', 'мягко'], ['Medium', 'ok', 'пики ровнее'], ['Hard', 'ok', 'тяжело и грязно', 'жёстко']] },
  crunch: { drums: [[0, 'low', 'без хруста'], [12, 'ok', 'ярче'], [70, 'over', 'шипит']], kick: [[0, 'ok', 'как есть'], [40, 'low', 'почти без разницы', 'без толку']] },
  damp: { all: [[3000, 'over', 'глухо'], [12000, 'ok', 'мягче верх'], [20000, 'ok', 'как есть', 'без среза']] },
  transients: { all: [[-50, 'ok', 'суше и короче', 'минус'], [0, 'ok', 'как есть', '0 %'], [50, 'ok', 'удар и хвост', 'плюс']] },
  boom: { drums: [[0, 'ok', 'как есть', 'без бума'], [20, 'ok', 'чуть тяжелее'], [80, 'over', 'гул']], kick: [[0, 'ok', 'как есть', 'без бума'], [40, 'ok', 'тяжелее'], [90, 'over', 'гул']] },
};

/* ── фразы ── */
const dd = v => D.fmtDb(Math.round(v * 10) / 10);
const TYPE_TXT = { Soft: 'плавный изгиб волны (мануал: waveshaping). Плотность без грязи.', Medium: 'ограничивает пики (мануал: limiting). Плотнее и громче.',
  Hard: 'клиппинг с подъёмом баса (мануал). Тяжело и грязно, это для техно.' };
const peakTxt = res => (res.peak > 0 ? ` Пики выше 0 dB (${dd(res.peak)}): на мастере это перегруз.` : '');
function verdict(id, k, st, res, side) {
  const v = fmt(id, st.p[id]), [, gen, nom] = NAME[st.kind];
  if (id === 'dbdrive') {
    if (k === 'low') return `Drive ${v}: драйва почти нет, ${nom} почти как были.`;
    if (st.p.dbdrive < 1) return 'Drive 0 %: драйва нет, искажения нет.';
    if (k === 'over') return `Drive ${v}: много. Удары сплющены, звук грязный. Громче на ${Math.round(res.loud * 10) / 10} dB, но не лучше.${peakTxt(res)}`;
    return `Drive ${v}: ${nom} плотнее и громче (${dd(res.loud)}). ${st.kind === 'drums' ? 'Гид и проекты: 10…26 %.' : 'В проектах на кике до 20 %.'}`;
  }
  if (id === 'dbtype') return `${st.p.dbtype}: ${TYPE_TXT[st.p.dbtype]}${st.p.dbdrive < 10 ? ' Drive маленький, поэтому разница пока маленькая.' : ''}`;
  if (id === 'crunch') {
    if (st.kind === 'kick') return k === 'ok' ? 'Crunch 0 %: на кике хруст не нужен. В проектах из папки на кике у половины 0 %.'
      : `Crunch ${v}: у кика сверху почти нечего хрустеть, разницы мало (верх ${dd(res.high)}). В проектах на кике у половины 0 %.`;
    if (k === 'low') return `Crunch ${v}: хруста почти нет.`;
    return k === 'ok' ? `Crunch ${v}: клэп и хэты ярче и чётче. Верх от 4 kHz ${dd(res.high)}.` : `Crunch ${v}: верх шипит и режет (${dd(res.high)}). Опусти Crunch или убери резкость ручкой Damp.`;
  }
  if (id === 'damp') {
    if (k === 'over') return `Damp ${v}: глухо, как за стеной. Верх от 4 kHz ${dd(res.high)}.`;
    return st.p.damp >= 19950 ? 'Damp 20 kHz: верх не трогаем.' : `Damp ${v}: резкий верх после Drive и Crunch убран. Верх от 4 kHz ${dd(res.high)}.`;
  }
  if (id === 'transients') {
    const t = st.p.transients, nums = `Удар ${dd(res.att)}, хвост ${dd(res.tail)}.`;
    if (k === 'over') return side === 'right' ? `Transients ${v}: щелчки торчат, хвосты громкие. ${nums}` : `Transients ${v}: удары короткие и сухие, хвостов почти нет. ${nums}`;
    if (Math.abs(t) <= 5) return `Transients ${v}: атака как есть.`;
    if (st.kind === 'kick') return `Transients ${v}: на кике меняется щелчок выше 100 Hz (мануал). Низ и хвост кика ниже 100 Hz, их Transients почти не трогает. ${nums}`;
    return t > 0 ? `Transients ${v}: удар и хвост сильнее, «панч» (мануал). ${nums}` : `Transients ${v}: удар сильнее, хвост короче: суше, меньше комнаты и дребезга (мануал). ${nums}`;
  }
  if (st.p.boom < 1) return 'Boom 0 %: низ как есть.';
  return k === 'over' ? `Boom ${v}: гул на одной ноте, будет спорить с басом. Низ до 120 Hz ${dd(res.low)}.` : `Boom ${v}: низ ${gen} тяжелее на ноте 55 Hz. Низ до 120 Hz ${dd(res.low)}.`;
}
function hint(id, st) {
  if (id === 'boom' && st.p.boom >= 1) return 'Freq здесь 55 Hz: нота A0, тоника нашего трека (ля минор). В Live включи Force To Note и смотри на Bass Meter (мануал).';
  if (id === 'dbdrive' && st.p.dbdrive >= 10) return 'Громче стало от Drive. В Live сравнивай на одной громкости: убавь Output Gain на столько же.';
  if (id === 'dbtype') return 'Тип искажения слышно сильнее, когда Drive больше.';
  return '';
}
function readout(res, st) {
  if (st.bypass) return ['Без Drum Buss: исходный звук.'];
  return [`Удар: <b>${e(dd(res.att))}</b>`, `Хвост: <b>${e(dd(res.tail))}</b>`, `Низ до 120 Hz: <b>${e(dd(res.low))}</b>`, `Верх от 4 kHz: <b>${e(dd(res.high))}</b>`,
    `Громкость: <b>${e(dd(res.loud))}</b>${res.peak > 0 ? ' <span class="d-xs" style="color:#ff7b7b">пики выше 0 dB</span>' : ''}`];
}
const TAG = { dbdrive: { low: 'почти чисто', over: 'грязь' }, crunch: { low: 'мало толку', over: 'шипит' }, damp: { over: 'глухо' }, boom: { over: 'гул' } };

D.dbLab = function (host, opts) {
  const DC = Object.fromEntries(D.DEV['drum-buss'].controls.filter(c => c.id).map(c => [c.id, c]));
  const C = { dbdrive: { ...DC.drive, name: 'Drive' }, dbtype: { ...DC.type, name: 'Тип', title: 'Distortion' }, crunch: { ...DC.crunch, name: 'Crunch' },
    damp: { ...DC.damp, name: 'Damp' }, transients: { ...DC.transients, name: 'Transients' }, boom: { ...DC.boom, name: 'Boom' } };
  D.dynLab(host, {
    state: opts.state, presets: opts.presets, knobs: KNOBS, controls: C, fmt, snap, zones, legend: LEGEND, lr: LR, mini: MINI, verdict, hint, readout,
    tag: (id, k) => (TAG[id] && TAG[id][k]) || '',
    kinds: ['drums', 'kick'].map(id => ({ id, t: NAME[id][0] })), kindsLabel: 'Что обрабатываем', color: kind => COLOR[kind], devName: 'Drum Buss',
    toggle: { key: 'comp', term: 'dbcomp', label: 'Comp', sub: 'компрессор перед искажением' },
    signal: kind => signal(kind), process, audio, draw: (cv, o) => draw(cv, { ...o, color: COLOR[o.st.kind] }),
    legendItems: [['background:rgba(255,255,255,.3)', 'до'], ['lc', 'после'], ['background:#dc3c3d', 'выше 0 dB: перегруз'],
      ['background:repeating-linear-gradient(90deg,rgba(255,255,255,.5) 0 3px,transparent 3px 6px);height:2px', 'спектр до']],
    line: () => ({}), full: 1,
    note: 'Звук и картинка сделаны в браузере и показывают принцип. Группа: кик, клэп и хэты мини-трека, пик −6 dB. «Удар» и «Хвост» у группы считаем выше 300 Hz (клэп, хэты, щелчок кика), у кика по всей полосе. Freq 55 Hz и Decay 60 % в уроке не крутятся. Output Gain в уроке нет: громкость показана цифрой.',
  });
};
D.dbSim = { process, audio, fmt, signal, draw, FLAT, COLOR, engine };
})();
