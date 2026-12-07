/* Новый дизайн: урок 1 модуля «Перегруз» — «Saturator: низ слышно на телефоне».
   Ручки, стартовые точки по партиям, заводские пресеты и цепочки — data/devices/saturator.js; мануал Live 12 — Saturator (переделан в 12.1).
   «Как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md: доли дорожек и «Saturator и Drum Buss по партиям»). */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, Q = D.satSim;
const SAT = D.DEV.saturator;
const LAB_KEYS = ['type', 'drive', 'output', 'drywet'];
const guide = name => ({ ...Q.OFF, ...Object.fromEntries(SAT.presets[name].set.filter(x => LAB_KEYS.includes(x.c)).map(x => [x.c, x.v])) });

/* варианты лаборатории: стартовые точки гида по партиям (только ручки, которые есть в лаборатории) */
const PRESETS = [
  { t: 'Гид: саб', kind: 'sub', sel: 'drive', p: guide('sub') },
  { t: 'Гид: бас', kind: 'bass', sel: 'drive', p: guide('bass') },
  { t: 'Гид: кик', kind: 'kick', sel: 'drive', p: guide('kick') },
  { t: 'Перебор: так плохо', bad: true, kind: 'sub', sel: 'drive', p: { type: 'Digital Clip', drive: 18, output: 0, drywet: 100 } },
  { t: 'Громче, но не лучше', bad: true, sel: 'output', p: { type: 'Soft Sine', drive: 6, output: 0, drywet: 100 } },
  { t: 'Как без Saturator', sel: 'drive', p: { ...Q.OFF } },
];
const lab = { kind: 'sub', p: { ...PRESETS[0].p, phone: true }, sel: 'drive', bypass: false, preset: 0 };

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}
const view = (cv, kind, p, bypass) => { const sig = Q.signal(kind), res = Q.process(sig, p); Q.draw(cv, { sig, res, st: { kind, p }, bypass, color: D.PART_COLOR[kind] }); return res; };
const LEG = `<div class="d-legend" style="margin-top:8px"><span><i style="background:rgba(255,255,255,.5);height:2px"></i>до</span><span><i style="background:${D.PART_COLOR.sub}"></i>после</span><span><i style="background:#ffc93c"></i>сигнал на изгибе: тут обертоны</span><span><i style="background:rgba(0,0,0,.6);border:1px solid rgba(255,255,255,.25)"></i>телефон не играет</span></div>`;

/* шаг 1: что делает */
function why(el) {
  const p = { ...Q.OFF, type: 'Soft Sine', drive: 6, phone: true };
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Саб через Saturator: Soft Sine, Drive +6 dB</div><canvas class="d-wave" id="whyCv"></canvas>${LEG}
      <div class="d-readout" style="margin-top:8px" id="whyRd"></div></div>
    ${U.one(`${T('saturator', 'Saturator')} гнёт форму волны и добавляет ${T('harmonics', 'обертоны')}: новые частоты выше основного тона. Главное в сведении: саб и кик слышно ${T('phone', 'на телефоне')}, где самого низа нет. Слева кривая: где сигнал заходит в изгиб, там появляются обертоны. Справа ${T('spectrum', 'спектр')}: были только низы, стали частоты, которые играет телефон.`)}
    <div class="d-tri"><div><b>Drive: сколько гнуть</b>Чем больше, тем глубже звук заходит в изгиб кривой. Мало: чисто. Много: рычит и хрипит.</div>
      <div><b>Curve Type: как гнуть</b>Soft Sine мягко, Analog Clip плотно, Digital Clip жёстко.</div>
      <div><b>Output: верни громкость</b>После Drive звук громче. Опусти Output и сравни на одной громкости: громче всегда кажется лучше.</div></div>
    ${U.more('Где он в Live', '<p>Браузер слева: Audio Effects → Saturator. На кике и басе ставь после EQ Eight (цепочки ниже, в шаге «Как у профи»). В Live 12.1 его переделали: 8 кривых, в том числе Bass Shaper для 808, и живой график сигнала прямо на кривой.</p>')}`;
  const draw = () => {
    const r = view(el.querySelector('#whyCv'), 'sub', p, false);
    el.querySelector('#whyRd').innerHTML = `<span>${T('phone', 'На телефоне')}: <b>было ${e(lv(r.phone0))}, стало ${e(lv(r.phone))}</b></span><span>Громкость: <b>${e(D.fmtDb(Math.round(r.loud * 10) / 10))}</b>, верни ручкой Output</span>`;
  };
  draw(); resize(el, draw);
}
const lv = v => (v < -90 ? 'нет звука' : `${v < 0 ? '−' : ''}${Math.abs(Math.round(v))} dB`);

/* шаг 2: покрути и послушай */
function play(el) {
  el.innerHTML = `${U.one('Сейчас включено «Как на телефоне». Нажми ▶ и сравни: «Без» саба почти не слышно, «С Saturator» он появился. Потом выбери партию и покрути ручки.')}<div id="lab"></div>`;
  D.satLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live — саб по гиду */
function doIt(el) {
  const name = id => (SAT.controls.find(c => c.id === id) || { name: id }).name;
  const val = (c, v) => (typeof v === 'number' ? Q.fmt(c, v) : String(v));
  const steps = [
    { do: 'Поставь <b>Saturator</b> на дорожку саба, после EQ Eight. Браузер: Audio Effects → Saturator.', see: 'На устройстве кривая. Запусти трек: по кривой бегает сигнал.' },
  ].concat(SAT.presets.sub.set.map(x => ({ do: `<b>${e(name(x.c))}</b>: ${e(val(x.c, x.v))}`, see: D.plain(x.w) })))
    .concat([{ do: 'Сравняй громкость: включай и выключай Saturator кнопкой в заголовке и смотри на индикатор дорожки саба. Отличается: двигай <b>Output</b> вверх или вниз, пока индикатор не станет одинаковым.', see: 'Саб одной громкости с Saturator и без него. Теперь при сравнении слышны только обертоны: громче всегда кажется «лучше», и это обманывает слух.' },
      { do: 'Включи и выключи Saturator кнопкой в заголовке. Лучше на телефоне или колонках ноутбука.', see:'С Saturator саб слышно, без него он почти пропадает. Должно стать «больше», а не «грязнее» (гид). Рычит: убавь Drive.' }]);
  const fac = SAT.factory.find(f => f.name === '808 Shaper');
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Стартовая точка гида для саба. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-sat-sub')}
    <div style="height:14px"></div>${U.call('live', 'В Live', 'Смотри на кривую в Saturator: где сигнал заходит в изгиб, там обертоны (мануал). Хочешь грязную середину и чистый низ: включи Color и уведи Amt Lo в минус, тогда низ почти не попадает в сатурацию.')}
    ${fac ? `<div class="d-vis" style="margin-top:14px"><div class="d-eyebrow">Как делает сама Ableton: пресет ${e(fac.name)} (${e(fac.use)})</div>
      <div class="d-vals">${fac.vals.map(([k, v]) => `<div class="d-val"><b>${e(v)}</b><span>${e(k)}</span></div>`).join('')}</div>
      <p class="d-note">Для 808 и синт-баса. Найди его в браузере: Audio Effects → Saturator. Кривая Bass Shaper на большом Drive даёт более гладкий спектр, чем Analog Clip (мануал).</p></div>` : ''}`;
  U.bindDo(el);
}

/* шаг 4: как у профи — где стоит и как крутят (als_stats.md) + сравнение на слух на «телефоне» */
const STATS = [
  ['Кик', '13 % дорожек', '+1.4 dB', '0…+8', '100 %'],
  ['Саб', '11 %', '+6.2 dB', '+3.4…+7', '83 %'],
  ['Бас', '11 %', '+6.2 dB', '+4…+6.9', '66 %'],
  ['Группа барабанов', '32 %', '0 dB', '0…+7', '100 %'],
  ['Мастер', '38 %', '0 dB', '0…+6.2', '100 %'],
];
const AB = [
  { v: 'off', t: 'Без' },
  { v: 'guide', t: 'Гид', p: PRESETS[0].p },
  { v: 'over', t: 'Перебор', p: PRESETS[3].p },
];
function abBlock(box) {
  const st = { v: 'guide' }, pOf = v => ({ ...(AB.find(a => a.v === v).p || Q.OFF), phone: true });
  const sound = v => Q.audio('sub', pOf(v), v === 'off');
  function render() {
    const off = st.v === 'off', r = view(box.querySelector('canvas'), 'sub', pOf(st.v), off);
    box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === st.v));
    box.querySelector('.d-readout').innerHTML = off ? `<span>На телефоне: <b>${e(lv(r.phone0))}</b>. Саба почти не слышно.</span>`
      : `<span>На телефоне: <b>${e(lv(r.phone))}</b></span><span>Верх от 2 kHz: <b>${e(lv(r.hi))}</b></span><span>${st.v === 'guide'
        ? 'Саб слышно, сверху чисто. Это и нужно.' : 'Слышно громко, но это хрип: сверху грязь, которой не было.'}</span>`;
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
  const rows = STATS.map(r => `<tr><td><b>${e(r[0])}</b></td><td>${e(r[1])}</td><td>${e(r[2])}<br><span class="d-xs">${e(r[3])}</span></td><td>${e(r[4])}</td></tr>`).join('');
  el.innerHTML = `${U.one('В проектах из твоей папки Saturator чаще всего стоит на мастере и группе барабанов. На сабе и басе его крутят сильнее всего.')}
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Saturator в 545 проектах: середина по каждой партии</div>
      <div style="overflow-x:auto"><table class="d-ref-table"><tr><td></td><td><b>Где стоит</b></td><td><b>Drive</b></td><td><b>Dry/Wet</b></td></tr>${rows}</table></div>
      <p class="d-note">Под Drive мелко: где стоит у половины проектов. На мастере и группе барабанов больше половины Saturator стоят на Drive 0 dB: там он почти не гнёт звук.</p></div>
    <div class="d-vis" data-ab style="margin-top:14px"><div class="d-eyebrow" style="margin-bottom:8px">Сравни сам: саб на телефоне</div>
      <div class="d-ab-row"><button class="d-play" aria-label="Слушать саб как на телефоне">${D.icon.play}</button>
        <div class="d-seg" role="group" aria-label="Что слушать">${AB.map(a => `<button data-v="${a.v}">${e(a.t)}</button>`).join('')}</div></div>
      <canvas class="d-wave" style="margin-top:10px;height:170px"></canvas><div class="d-readout" style="margin-top:8px"></div></div>
    <div style="height:14px"></div>
    ${U.call('pro', 'Как у профи', 'На сабе и басе середина Drive около +6 dB, а Dry/Wet часто меньше 100 %: чистая основа остаётся, обертоны добавляются сверху. На кике чаще мягче: половина проектов до +8 dB, середина +1.4 dB.')}
    <div style="height:10px"></div>
    ${U.call('live', 'В Live', SAT.chain)}`;
  abBlock(el.querySelector('[data-ab]'));
}

/* шаг 5: проверь себя + справка */
function check(el, api) {
  const rows = SAT.controls.map(c => `<tr><td>${e(c.name)}</td><td>${e(D.plain(c.range || (c.opts || []).join(', ') || 'вкл / выкл'))}</td><td>${e(D.plain(c.desc))}</td></tr>`).join('');
  el.innerHTML = `${U.quiz([
    { q: 'Саб пропадает на телефоне. Что сделать?', opts: ['Поднять фейдер саба на +6 dB', 'Saturator: Soft Sine, Drive +2…+5 dB', 'Low Cut на сабе 150 Hz'], right: 1, why: 'Самый низ телефон не играет, громче он не станет. Обертоны от Saturator выше, их телефон играет.' },
    { q: 'Поднял Drive на +6 dB, и звук «стал лучше». Что проверить?', opts: ['Ничего, так и оставить', 'Опустить Output до той же громкости и сравнить снова', 'Поставить Digital Clip'], right: 1, why: 'Громче всегда кажется лучше. Сравнивай на одной громкости: Output примерно минус Drive.' },
    { q: 'Какая кривая самая жёсткая?', opts: ['Soft Sine', 'Analog Clip', 'Digital Clip'], right: 2, why: 'Digital Clip до 0 dB звук не трогает, а выше режет ровно. Soft Sine самая мягкая.' },
  ])}
    ${U.more('Справка: все ручки Saturator (по мануалу Live 12)', `<table class="d-ref-table">${rows}</table>`)}
    ${U.doneBox(api, 'Урок 2: Drum Buss', 'kurs-drum-buss.html')}`;
  U.bindQuiz(el);
}

D.header('plug');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-sat',
  chapter: 'Глава 4 · Плагины',
  crumb: [{ t: 'Плагины', href: 'kurs-compressor.html' }, { t: 'Перегруз' }, { t: 'Урок 1 из 2' }],
  title: 'Saturator: низ слышно на телефоне',
  promise: 'Увидишь, как Saturator гнёт волну и добавляет обертоны. Услышишь саб «на телефоне» и поймёшь, где тепло, а где грязь.',
  meta: [`<span class="d-pill">15 минут</span>`, `<span class="d-pill">Устройство: <b>Saturator</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Что делает Saturator', render: why },
    { label: 'Покрути', title: 'Покрути и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: саб на телефоне', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: где стоит и как крутят', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Перегруз»',
    lessons: [{ t: 'Saturator: низ слышно на телефоне', now: true }, { t: 'Drum Buss: барабаны плотнее', href: 'kurs-drum-buss.html' }],
    words: ['saturator', 'drive', 'type', 'output', 'drywet', 'harmonics', 'phone', 'clip'],
    ref: { t: 'Все 85 устройств Live 12', href: 'kurs.html#ref' },
  },
  next: { t: 'Урок 2: Drum Buss', href: 'kurs-drum-buss.html' },
});
D.footer();
})();
