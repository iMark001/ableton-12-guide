/* Новый дизайн: урок 1 модуля «Частоты» — «EQ Eight: где живёт звук».
   Ручки, стартовые точки по партиям и заводские пресеты — data/devices/eq-eight.js; мануал Live 12 — EQ Eight.
   «Как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md, «EQ Eight: срез низа и подъёмы по партиям»). */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, Q = D.eqSim;
const EQ = D.DEV['eq-eight'];
const setOf = name => Object.fromEntries(EQ.presets[name].set.map(x => [x.c, x.v]));
const guide = name => ({ ...Q.FLAT, ...Object.fromEntries(Object.entries(setOf(name)).filter(([k]) => k in Q.FLAT)) });

/* варианты лаборатории: стартовые точки гида по партиям (только ручки, которые есть в лаборатории) */
const PRESETS = [
  { t: 'Гид: пэд', kind: 'pad', sel: 'lcfreq', p: guide('pad') },
  { t: 'Гид: бас', kind: 'bass', sel: 'lcfreq', p: guide('bass') },
  { t: 'Гид: хэты', kind: 'hats', sel: 'lcfreq', p: guide('hats') },
  { t: 'Гид: кик', kind: 'kick', sel: 'pkfreq', p: guide('kick') },
  { t: 'Перебор: так плохо', bad: true, kind: 'pad', sel: 'lcfreq', p: { ...Q.FLAT, lcfreq: 900, pkfreq: 2500, pkgain: 12, pkq: 6, hcfreq: 3000 } },
  { t: 'Как без EQ', sel: 'lcfreq', p: { ...Q.FLAT } },
];
const lab = { kind: 'pad', p: { ...PRESETS[0].p, ctx: true }, sel: 'lcfreq', bypass: false, preset: 0 };

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}
const specOf = (kind, p, withRest) => {
  const s = Q.signal(kind), r = Q.process(s, p);
  return { inAvg: s.avg, outAvg: r.out, fine: r.fine, rest: withRest ? Q.rest(kind).avg : null, color: D.PART_COLOR[kind], p, r };
};

/* шаг 1: что делает */
function why(el) {
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Пэд в треке: до и после EQ Eight (стартовая точка гида)</div><canvas class="d-wave" id="whyCv"></canvas>
      <div class="d-legend" style="margin-top:8px"><span><i style="background:rgba(255,255,255,.5);height:2px"></i>пэд до</span><span><i style="background:${D.PART_COLOR.pad}"></i>пэд после</span><span><i style="background:#ffc93c;height:3px"></i>кривая EQ</span><span><i style="background:rgba(255,255,255,.14)"></i>остальной трек</span></div></div>
    ${U.one(`${T('eqeight', 'EQ Eight')} убирает или поднимает частоты. В сведении им чаще всего <b>чистят</b>: каждой партии оставляют её место. На картинке ${T('spectrum', 'спектр')}: слева низ, справа верх. Пэду низ не нужен, там живут кик и бас.`)}
    <div class="d-tri"><div><b>Low Cut: срез низа</b>Всё ниже частоты убрано. Пэдам, хэтам и лидам низ мешает басу и кику.</div>
      <div><b>Peak: колокол</b>Убирает или поднимает полосу вокруг частоты. Чаще режут ${T('mud', 'гул')} на 250…500 Hz.</div>
      <div><b>High Cut: срез верха</b>Звук темнее и дальше. Фоновый пэд уходит назад.</div></div>
    ${U.more('Где он в Live', '<p>Браузер слева: Audio Effects → EQ Eight. Ставь первым на дорожку: сначала чистка, потом компрессор (так советует гид). Кнопка Analyze показывает спектр прямо на кривой. Отдельный анализатор: Audio Effects → Spectrum.</p>')}`;
  const draw = () => Q.drawSpec(el.querySelector('#whyCv'), specOf('pad', PRESETS[0].p, true));
  draw(); resize(el, draw);
}

/* шаг 2: покрути и послушай */
function play(el) {
  el.innerHTML = `${U.one('Выбери партию и ручку и крути. Включи «В треке», чтобы слышать партию вместе с остальными: так понятнее, кому она мешает.')}<div id="lab"></div>`;
  D.eqLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live — пэд по гиду */
function doIt(el) {
  const name = id => (EQ.controls.find(c => c.id === id) || { name: id }).name;
  const val = (c, v) => (typeof v === 'boolean' ? (v ? 'вкл' : 'выкл') : typeof v === 'number' ? Q.fmt(c, v) : String(v));
  const steps = [
    { do: 'Поставь <b>EQ Eight</b> первым на дорожку пэда. Браузер: Audio Effects → EQ Eight.', see: 'Появилось окно с кривой. Пока она ровная: EQ ничего не меняет.' },
    { do: 'Включи <b>Analyze</b> (если выключен) и запусти трек.', see: 'За кривой видно, где у пэда звук: горб в середине и хвост в низу.' },
  ].concat(EQ.presets.pad.set.map(x => ({ do: `<b>${e(name(x.c))}</b>: ${e(val(x.c, x.v))}`, see: D.plain(x.w) })))
    .concat([{ do: 'Выключи и включи EQ кнопкой в заголовке, слушая трек целиком.', see: 'Пэд стал легче, бас и кик чище. Пэд стал тише: верни громкость фейдером. Стал тонким: опусти Low Cut.' }]);
  const fac = EQ.factory.find(f => f.name === 'Remove Mud');
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Стартовая точка гида для пэда. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-eq-pad')}
    <div style="height:14px"></div>${U.call('live', 'В Live', 'Ищешь, где гудит: поставь узкий колокол (Q побольше), Gain вверх и води частоту. Где звенит сильнее всего, там и режь: опусти Gain в минус.')}
    ${fac ? `<div class="d-vis" style="margin-top:14px"><div class="d-eyebrow">Как делает сама Ableton: пресет ${e(fac.name)}</div>
      <div class="d-vals">${fac.vals.map(([k, v]) => `<div class="d-val"><b>${e(v)}</b><span>${e(k)}</span></div>`).join('')}</div>
      <p class="d-note">Пресет для вокала, но приём тот же: срез низа и вырез гула на 350 Hz. Найди его в браузере: Audio Effects → EQ Eight.</p></div>` : ''}`;
  U.bindDo(el);
}

/* шаг 4: как у профи — где режут и поднимают по партиям, и сравнение на слух в треке */
const STATS = [
  ['Кик', '442 из 742 EQ', '57 Hz', '30…144', '362 Hz, −4.6 dB', '255 Hz, +2.6 dB'],
  ['Бас и саб', '873 из 1420 EQ', '71 Hz', '38…120', '267 Hz, −3.3 dB', '510 Hz, +2.9 dB'],
  ['Хэты и перкуссия', '1922 из 2880 EQ', '417 Hz', '156…1226', '3.1 kHz, −4.4 dB', '3.9 kHz, +3.3 dB'],
  ['Пэд', '874 из 1242 EQ', '206 Hz', '116…385', '590 Hz, −4.3 dB', '1.5 kHz, +3.1 dB'],
  ['Мастер', '286 из 697 EQ', '30 Hz', '27…35', '402 Hz, −1 dB', '1 kHz, +1 dB'],
];
const AB = [
  { v: 'off', t: 'Без EQ' },
  { v: 'guide', t: 'Гид', p: PRESETS[0].p },
  { v: 'over', t: 'Перебор', p: { ...PRESETS[0].p, lcfreq: 900 } },
];
function abBlock(box) {
  const st = { v: 'guide' }, pOf = v => ({ ...(AB.find(a => a.v === v).p || Q.FLAT), ctx: true });
  const sound = v => Q.audio('pad', pOf(v), v === 'off');
  function render() {
    const s = specOf('pad', pOf(st.v), true), off = st.v === 'off';
    Q.drawSpec(box.querySelector('canvas'), { ...s, outAvg: off ? null : s.outAvg, fine: off ? null : s.fine });
    box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === st.v));
    box.querySelector('.d-readout').innerHTML = off ? '<span>Пэд как есть: его низ лежит там же, где бас и кик.</span>'
      : `<span>Низ пэда до 150 Hz: <b>${e(D.fmtDb(Math.round(s.r.low * 10) / 10))}</b></span><span>Громкость пэда: <b>${e(D.fmtDb(Math.round(s.r.total * 10) / 10))}</b></span>`
        + `<span>${st.v === 'guide' ? 'Бас и кик стали чище. Пэд легче и тише: громкость возвращают фейдером.' : 'Срез 900 Hz: пэд тонкий, как из телефона.'}</span>`;
  }
  box.addEventListener('click', ev => {
    const b = ev.target.closest('[data-v]');
    if (b) { st.v = b.dataset.v; if (box.dataset.on && D.lab.playing()) D.lab.set(sound(st.v)); render(); return; }
    const pl = ev.target.closest('.d-play'); if (!pl) return;
    if (D.lab.playing() && box.dataset.on) { D.lab.stop(); delete box.dataset.on; pl.innerHTML = D.icon.play; return; }
    if (D.lab.play(sound(st.v))) { box.dataset.on = '1'; pl.innerHTML = D.icon.stop; }
  });
  render(); resize(box, render);
}
function pro(el) {
  const rows = STATS.map(r => `<tr><td><b>${e(r[0])}</b></td><td>${e(r[1])}</td><td>${e(r[2])}<br><span class="d-xs">${e(r[3])}</span></td><td>${e(r[4])}</td><td>${e(r[5])}</td></tr>`).join('');
  el.innerHTML = `${U.one('В проектах из твоей папки EQ Eight стоит почти на каждой дорожке. Вот где профи режут и поднимают чаще всего.')}
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">EQ Eight в 545 проектах: середина по каждой партии</div>
      <div style="overflow-x:auto"><table class="d-ref-table"><tr><td></td><td><b>Срез низа включён</b></td><td><b>Low Cut</b></td><td><b>Вырез</b></td><td><b>Подъём</b></td></tr>${rows}</table></div>
      <p class="d-note">Под Low Cut мелко: где стоит у половины проектов. «Вырез» и «Подъём»: середина по частоте и по Gain. На мастере EQ двигают совсем чуть-чуть: около 1 dB.</p></div>
    <div class="d-vis" data-ab style="margin-top:14px"><div class="d-eyebrow" style="margin-bottom:8px">Сравни сам: пэд в треке</div>
      <div class="d-ab-row"><button class="d-play" aria-label="Слушать пэд в треке">${D.icon.play}</button>
        <div class="d-seg" role="group" aria-label="Что слушать">${AB.map(a => `<button data-v="${a.v}">${e(a.t)}</button>`).join('')}</div></div>
      <canvas class="d-wave" style="margin-top:10px;height:170px"></canvas><div class="d-readout" style="margin-top:8px"></div></div>
    <div style="height:14px"></div>
    ${U.call('pro', 'Как у профи', 'Срез низа включён у двух третей EQ Eight на хэтах, пэдах и лидах. У пэдов вырезов почти вдвое больше, чем подъёмов (753 и 415). Подъёмы маленькие: в середине +2.6…+3.3 dB.')}
    <div style="height:10px"></div>
    ${U.call('live', 'В Live', EQ.chain)}`;
  abBlock(el.querySelector('[data-ab]'));
}

/* шаг 5: проверь себя + справка */
function check(el, api) {
  const rows = EQ.controls.map(c => `<tr><td>${e(c.name)}</td><td>${e(D.plain(c.range || (c.opts || []).join(', ') || 'вкл / выкл'))}</td><td>${e(D.plain(c.desc))}</td></tr>`).join('');
  el.innerHTML = `${U.quiz([
    { q: 'Бас звучит мутно, а у пэда внизу много звука. Что сделать с пэдом?', opts: ['Поднять бас на +6 dB', 'Low Cut у пэда около 150…300 Hz', 'High Cut у баса'], right: 1, why: 'Низ пэду не нужен, там живут кик и бас. Срежь его, и басу станет свободнее.' },
    { q: 'Кик звучит как картонная коробка. Где обычно режут?', opts: ['50 Hz', '300…500 Hz', '10 kHz'], right: 1, why: 'Гид: у кика 300…500 Hz это зона «картона». Вырез −2…−4 dB.' },
    { q: 'Low Cut у пэда поставил на 900 Hz. Что услышишь?', opts: ['Пэд тонкий, как из телефона', 'Ничего не изменится', 'Пэд станет громче'], right: 0, why: 'Срез задел тело пэда. В проектах половина пэдов режется на 116…385 Hz.' },
  ])}
    ${U.more('Справка: все ручки EQ Eight (по мануалу Live 12)', `<table class="d-ref-table">${rows}</table>`)}
    ${U.doneBox(api, 'Урок 2: споры частот', 'kurs-eq-clash.html')}`;
  U.bindQuiz(el);
}

D.header('plug');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-eq',
  chapter: 'Глава 4 · Плагины',
  crumb: [{ t: 'Плагины', href: 'kurs-compressor.html' }, { t: 'Частоты' }, { t: 'Урок 1 из 2' }],
  title: 'EQ Eight: где живёт звук',
  promise: 'Увидишь, где у каждой партии звук, и услышишь, что делают Low Cut, колокол и High Cut. Узнаешь, где режут профи.',
  meta: [`<span class="d-pill">15 минут</span>`, `<span class="d-pill">Устройство: <b>EQ Eight</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Что делает EQ Eight', render: why },
    { label: 'Покрути', title: 'Покрути и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: почисти пэд', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: где режут и поднимают', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Частоты»',
    lessons: [{ t: 'EQ Eight: где живёт звук', now: true }, { t: 'Споры частот: освободи место', href: 'kurs-eq-clash.html' }],
    words: ['eqeight', 'spectrum', 'hz', 'lcfreq', 'lctype', 'pkfreq', 'pkgain', 'pkq', 'hcfreq', 'mud', 'intrack'],
    ref: { t: 'Все 85 устройств Live 12', href: 'kurs.html#ref' },
  },
  next: { t: 'Урок 2: споры частот', href: 'kurs-eq-clash.html' },
});
D.footer();
})();
