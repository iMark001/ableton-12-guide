/* Новый дизайн: урок 2 модуля «Частоты» — «Споры частот: освободи место».
   Споры — из движка лаборатории (L.clashes) на мини-треке; приём «фон уступает главному» и Low Cut пэда 150…300 Hz — data/devices/eq-eight.js;
   «Как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md: EQ Eight по партиям, сайдчейн у синтов). */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, Q = D.eqSim, K = D.clashSim;
const F = Q.FLAT;
const PRESETS = [
  { t: 'Вырез под плак', kind: 'pluck', sel: 'pkgain', p: { ...F, pkfreq: 900, pkgain: -6, pkq: 0.71 } },
  { t: 'Low Cut под бас', kind: 'bass', sel: 'lcfreq', p: { ...F, lcfreq: 250 } },
  { t: 'Оба сразу', kind: 'pluck', sel: 'pkfreq', p: { ...F, lcfreq: 250, pkfreq: 900, pkgain: -6, pkq: 0.71 } },
  { t: 'Перебор: так плохо', bad: true, sel: 'pkgain', p: { ...F, lcfreq: 900, pkfreq: 900, pkgain: -15, pkq: 0.3 } },
  { t: 'Как без EQ', sel: 'pkgain', p: { ...F } },
];
const lab = { kind: 'pluck', p: { ...PRESETS[0].p, two: false }, sel: 'pkgain', bypass: false, preset: 0 };

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}

/* шаг 1: что такое спор частот */
function why(el) {
  const a = K.signal('pluck'), b = K.signal('bass');
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Мини-трек: где пэд спорит с плаком и басом</div><canvas class="d-wave" id="whyCv"></canvas>
      <div class="d-legend" style="margin-top:8px"><span><i style="background:${D.PART_COLOR.pad}"></i>пэд</span><span><i style="background:${D.PART_COLOR.pluck}"></i>плак</span><span><i style="background:${D.PART_COLOR.bass}"></i>бас</span><span><i style="background:rgba(220,60,61,.5)"></i>спор: ${e(Q.hzTxt(a.base.lo))}…${e(Q.hzTxt(a.base.hi))} и ${e(Q.hzTxt(b.base.lo))}…${e(Q.hzTxt(b.base.hi))}</span></div></div>
    ${U.one(`Когда две партии звучат на одних частотах, громкая закрывает тихую: тихую хуже слышно, хотя фейдер поднят. Это ${T('mask', 'спор частот')}. Решение: одна партия уступает место другой.`)}
    <div class="d-tri"><div><b>Кто уступает</b>Фон уступает главному. Здесь пэд фон, а плак и бас важнее.</div>
      <div><b>Колокол у пэда</b>Вырежи у пэда полосу там, где живёт плак. В этом треке 700…900 Hz.</div>
      <div><b>Low Cut у пэда</b>Отдай низ басу: срежь пэд ниже 250 Hz. Гид для пэда: 150…300 Hz.</div></div>
    ${U.more('Как найти спор в Live', '<p>Включи только две партии (Solo) и послушай: какую хуже слышно? Поставь на обе Audio Effects → Spectrum или включи Analyze в EQ Eight: где горбы двух партий на одних частотах, там и спор. Режь у той, что фон.</p>')}`;
  const draw = () => Q.drawSpec(el.querySelector('#whyCv'), { inAvg: a.avg, outAvg: a.avg, color: D.PART_COLOR.pad,
    also: [{ avg: a.maskedAvg, color: D.PART_COLOR.pluck }, { avg: b.maskedAvg, color: D.PART_COLOR.bass }],
    red: [a.base, b.base].map(c => ({ lo: c.lo, hi: c.hi, share: c.share })) });
  draw(); resize(el, draw);
}

/* шаг 2: покрути */
function play(el) {
  el.innerHTML = `${U.one('Выбери спор и режь у пэда. Красная зона на картинке показывает, где пэд ещё закрывает другую партию. Цель: красной зоны меньше, а пэд не тонкий.')}<div id="lab"></div>`;
  D.clashLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live */
function doIt(el) {
  const steps = [
    { do: 'Включи <b>Solo</b> у пэда и плака (с Cmd можно несколько дорожек).', see: 'Играют только две партии. Плак тонет в пэде, хотя фейдер поднят.' },
    { do: 'На плак поставь <b>Spectrum</b>: Audio Effects → Spectrum.', see: 'Горб спектра плака показывает, где он живёт. В нашем треке около 700 Hz.' },
    { do: 'На пэд поставь <b>EQ Eight</b>. Включи полосу колокола (Peak).', see: 'На кривой появилась точка.' },
    { do: 'Поставь <b>Freq</b> туда, где горб плака (в нашем треке 700…900 Hz), <b>Gain</b> −4…−6 dB, <b>Q</b> около 0.7.', see: 'Плак выходит вперёд, пэд звучит почти так же.' },
    { do: 'Включи <b>Low Cut</b> в первой полосе (48 dB/oct) и поднимай до 150…300 Hz, слушая бас.', see: 'Низ стал чище: бас не спорит с пэдом. Если пэд тонкий, опусти.' },
    { do: 'Сними Solo и сравни в треке: выключи и включи EQ кнопкой в заголовке.', see: 'Плак и бас слышнее, хотя ты их не трогал.' },
  ];
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Освободи место плаку и басу. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-eq-clash')}
    <div style="height:14px"></div>${U.call('live', 'В Live', 'Сначала проверь громкость: иногда партию не слышно, потому что она просто тихая. Режь EQ, когда громкость в порядке, а партия всё равно тонет.')}`;
  U.bindDo(el);
}

/* шаг 4: как у профи */
function pro(el) {
  el.innerHTML = `${U.one('В проектах из твоей папки фон уступает место так же: у пэдов и синтов вырезы, у главных партий подъёмы.')}
    <div class="d-vals" style="margin-bottom:14px">
      <div class="d-val"><b>590 Hz, −4.3 dB</b><span>середина вырезов у пэдов (половина: 276 Hz…1.2 kHz)</span></div>
      <div class="d-val"><b>753 и 415</b><span>вырезов и подъёмов у пэдов</span></div>
      <div class="d-val"><b>206 Hz</b><span>Low Cut у пэдов в середине (половина: 116…385 Hz)</span></div>
      <div class="d-val"><b>726 Hz, −3.3 dB</b><span>середина вырезов у лидов и плаков</span></div></div>
    ${U.call('pro', 'Как у профи', 'Когда партии спорят по времени, например кик и всё остальное, EQ не поможет: профи ставят сайдчейн. В твоих проектах у синтов сайдчейн у 1117 компрессоров из 1488. В мини-треке так спорят саб и кик: это урок «Подружи кик и бас».')}
    <div style="height:10px"></div>
    ${U.call('live', 'В Live', 'Режь у фона, а не у главной партии. Если главная партия всё равно тонет, сделай её громче или перенеси на октаву выше или ниже.')}
    <p style="margin-top:14px"><a class="d-btn" href="kurs-kick-bass.html">Урок «Подружи кик и бас» →</a></p>`;
}

/* шаг 5: проверь себя */
function check(el, api) {
  el.innerHTML = `${U.quiz([
    { q: 'Плак тонет, хотя фейдер поднят. Пэд звучит на тех же частотах. Что сделать?', opts: ['Поднять плак на +10 dB', 'Вырезать у пэда колокол там, где живёт плак', 'Поднять у пэда эти частоты'], right: 1, why: 'Фон уступает главному: вырез у пэда освобождает место плаку.' },
    { q: 'Кто обычно уступает место в споре частот?', opts: ['Главная партия', 'Фон'], right: 1, why: 'Главную партию не трогают, режут у фона: пэда, аккордов, атмосферы.' },
    { q: 'Low Cut у пэда на 250 Hz убрал спор с басом. Почему не поставить сразу 900 Hz?', opts: ['Пэд станет тонким', 'Спор станет сильнее', 'Ничего не изменится'], right: 0, why: 'Срез задел тело пэда. Поднимай Low Cut, только пока красная зона не исчезнет.' },
  ])}
    ${U.doneBox(api, 'Модуль «Перегруз»', 'kurs-saturator.html')}`;
  U.bindQuiz(el);
}

D.header('plug');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-eq2',
  chapter: 'Глава 4 · Плагины',
  crumb: [{ t: 'Плагины', href: 'kurs-compressor.html' }, { t: 'Частоты' }, { t: 'Урок 2 из 2' }],
  title: 'Споры частот: освободи место',
  promise: 'Увидишь, где партии закрывают друг друга, и освободишь место плаку и басу одним EQ на пэде.',
  meta: [`<span class="d-pill">15 минут</span>`, `<span class="d-pill">Устройство: <b>EQ Eight</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Что такое спор частот', render: why },
    { label: 'Покрути', title: 'Покрути и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: освободи плак и бас', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: фон уступает', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Частоты»',
    lessons: [{ t: 'EQ Eight: где живёт звук', href: 'kurs-eq.html' }, { t: 'Споры частот: освободи место', now: true }],
    words: ['mask', 'spectrum', 'eqeight', 'lcfreq', 'pkfreq', 'pkgain', 'pkq', 'sidechain'],
    ref: { t: 'Все 85 устройств Live 12', href: 'kurs.html#ref' },
  },
  next: { t: 'Модуль «Перегруз»', href: 'kurs-saturator.html' },
});
D.footer();
})();
