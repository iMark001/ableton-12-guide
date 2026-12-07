/* Новый дизайн: урок «Перегруз на мастере: где красное» (глава 3, модуль «Громкость»).
   Факты Live — мануал Live 12: Mixing (32 бита, «в красное» без среза на дорожках, срез на Main, выходе и в экспорте;
   растянутый микшер с индикаторами пика; выделенные дорожки двигаются вместе и сохраняют разницу), Routing and I/O (Post FX: устройства до микшера),
   клавиши (Hide/Show Mixer: Cmd+Option+M). Цели громкости — data/parts-mix.js (master: пики перед Limiter около −6 dBFS),
   data/tut-mix.js (в Limiter −6…−3, срезает не больше 3–6 dB), data/devices/limiter.js (Output −1 dB).
   «Как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md: фейдеры по партиям, устройства на мастере). */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, Q = D.clipSim;

/* варианты лаборатории: урок начинается с перебора — его и чиним */
const PRESETS = [
  { t: 'Гид: пик около −6 dB', kind: 'mix', sel: 'allparts', p: { allparts: -4, mfader: 0, lim: false } },
  { t: 'Перебор: всё +6 dB', bad: true, kind: 'mix', sel: 'allparts', p: { allparts: 6, mfader: 0, lim: false } },
  { t: 'Спрятать мастер-фейдером', kind: 'mix', sel: 'mfader', p: { allparts: 6, mfader: -8, lim: false } },
  { t: 'Limiter страхует', kind: 'mix', sel: 'allparts', p: { allparts: 3, mfader: 0, lim: true } },
  { t: 'Задавить Limiter', bad: true, kind: 'mix', sel: 'allparts', p: { allparts: 9, mfader: 0, lim: true } },
];
const lab = { kind: 'mix', p: { ...PRESETS[1].p }, sel: 'allparts', bypass: false, preset: 1 };
const dd = v => D.fmtDb(Math.round(v * 10) / 10);

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}
const view = (cv, p, bypass) => { const sig = Q.signal('mix', cv.clientWidth < 560 ? 2 : 4), res = Q.process(sig, p); Q.draw(cv, { sig, res, bypass }); return res; };
const LEG = `<div class="d-legend" style="margin-top:8px"><span><i style="background:rgba(255,255,255,.3)"></i>как пришло</span><span><i style="background:#ffc93c"></i>сейчас</span><span><i style="background:#dc3c3d"></i>выше 0 dB: срежется (CLIP)</span></div>`;

/* шаг 1: что не так */
function why(el) {
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Мини-трек: все партии на +6 dB</div><canvas class="d-wave" id="whyCv"></canvas>${LEG}
      <div class="d-readout" style="margin-top:8px" id="whyRd"></div></div>
    ${U.one(`Каждая партия добавляет громкости на ${T('master', 'мастер')}. Когда сумма выше 0 dB, верхушки волны срезаются: это ${T('clip', 'CLIP')}, на ударах слышен треск. ${T('float', 'Красное на дорожке')} внутри Live не страшно: срезается только на мастере, на выходе звуковой карты и при экспорте (мануал).`)}
    <div class="d-tri"><div><b>Где смотреть</b>Индикатор мастера (Main) и число пика над его фейдером.</div>
      <div><b>Чем чинить</b>Фейдерами партий. Мастер-фейдер оставь на 0 dB.</div>
      <div><b>Сколько оставить</b>Пик мастера около −6 dB: это ${T('headroom', 'запас')} для Limiter и мастеринга (гид).</div></div>
    ${U.more('Где это в Live', '<p>Микшер: Cmd+Option+M (меню View, Mixer). Потяни микшер вверх за его верхний край: появятся деления, число громкости и индикатор пика над каждым фейдером. Индикатор пика можно сбросить (мануал).</p>')}`;
  const draw = () => {
    const r = view(el.querySelector('#whyCv'), PRESETS[1].p, false);
    el.querySelector('#whyRd').innerHTML = `<span>Пик мастера: <b>${e(dd(r.peak))}</b></span><span>Срезано: <b>${e(Math.round(r.share * 1000) / 10 + ' %')}</b> времени</span><span>Это щелчки и треск на каждом ударе кика</span>`;
  };
  draw(); resize(el, draw);
}

/* шаг 2: почини сам */
function play(el) {
  el.innerHTML = `${U.one('Сейчас все партии на +6 dB, и горит CLIP. Нажми ▶ и послушай треск на ударах. Потом убери CLIP тремя способами: ручкой «Все партии», мастер-фейдером и Limiter. Сравни, где звучит лучше.')}<div id="lab"></div>`;
  D.clipLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live */
function doIt(el) {
  const steps = [
    { do: 'Открой микшер: <b>Cmd+Option+M</b>.', see: 'Под дорожками фейдеры и индикаторы громкости.' },
    { do: 'Потяни микшер вверх за его верхний край.', see: 'Над каждым фейдером появились деления, число громкости и индикатор пика (мануал).' },
    { do: 'Включи самое громкое место трека, обычно дроп. Смотри на пик дорожки <b>Main</b>.', see: 'Число пика над фейдером Main. Выше 0 dB: горит красным.' },
    { do: 'Пик выше 0 dB: щёлкни первую дорожку, с <b>Shift</b> последнюю и опусти фейдер одной из них.', see: 'Все фейдеры опустились, разница между ними сохранилась (мануал).' },
    { do: 'Опускай, пока пик Main не станет около <b>−6 dB</b>. Сбрось индикатор пика и включи дроп снова.', see: 'Пик около −6 dB, красного на Main нет.' },
    { do: 'Мастер-фейдер оставь на <b>0 dB</b>. Limiter ставь последним на мастер, Output −1 dB.', see: 'Limiter срезает немного, не больше 3…6 dB. Как это сделать, смотри урок Limiter.' },
  ];
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Твой трек в Live, минута работы. Сделал шаг: отметь галочкой.</p>
    ${U.doList(steps, 'do-clip')}
    <div style="height:14px"></div>${U.call('live', 'В Live', 'Красное на отдельной дорожке не страшно: внутри Live 32 бита, звук там не срезается. Срезается только то, что выше 0 dB на Main, на выходе звуковой карты и в экспорте (мануал). Поэтому смотри на Main.')}
    <div style="height:10px"></div>${U.call('bad', 'Частая ошибка', 'Опустить мастер-фейдер и считать, что всё в порядке. CLIP на выходе пропадёт, но Limiter и Glue на мастере стоят до фейдера (мануал): им по-прежнему приходит слишком громкий звук.')}`;
  U.bindDo(el);
}

/* шаг 4: как у профи — фейдеры из 545 проектов + сравнение на слух */
const STATS = [
  ['Кик', '−3.8 dB', '−8…0'], ['Саб', '−5.5 dB', '−10.5…0'], ['Бас', '−6.4 dB', '−12.5…0'], ['Лид', '−5.5 dB', '−11.7…0'],
  ['Клэп', '−6.3 dB', '−12.5…−0.2'], ['Хэты', '−8.5 dB', '−16…−1.4'], ['Пэд', '−9.9 dB', '−16.6…0'], ['Мастер (Main)', '0 dB', '0…0'],
];
const AB = [{ v: 'over', t: 'Перебор', p: PRESETS[1].p }, { v: 'squash', t: 'Задавить Limiter', p: PRESETS[4].p }, { v: 'guide', t: 'Гид', p: PRESETS[0].p }];
function abBlock(box) {
  const st = { v: 'over' }, pOf = v => AB.find(a => a.v === v).p;
  const sound = v => Q.audio('mix', pOf(v), false);
  const say = { over: r => `Горит CLIP: срезано ${Math.round(r.share * 1000) / 10} % времени, треск на ударах.`,
    squash: r => `CLIP нет, но Limiter срезает ${Math.round(r.gr * 10) / 10} dB: удары сплющены.`, guide: () => 'CLIP нет, запас около 6 dB, удары живые.' };
  function render() {
    const r = view(box.querySelector('canvas'), pOf(st.v), false);
    box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === st.v));
    box.querySelector('.d-readout').innerHTML = `<span>Пик мастера: <b>${e(dd(r.peak))}</b></span><span>${e(say[st.v](r))}</span>`;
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
  const rows = STATS.map(r => `<tr><td><b>${e(r[0])}</b></td><td>${e(r[1])}</td><td>${e(r[2])}</td></tr>`).join('');
  el.innerHTML = `${U.one('В проектах из твоей папки громче всех кик: его фейдер ближе всего к нулю, остальные партии ниже. Мастер-фейдер почти у всех на 0 dB: громкость решают фейдерами партий.')}
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Фейдеры в 545 проектах</div>
      <div style="overflow-x:auto"><table class="d-ref-table"><tr><td></td><td><b>Середина</b></td><td><b>У половины проектов</b></td></tr>${rows}</table></div>
      <p class="d-note">Это фейдеры, а не пики: громкость партии зависит ещё от сэмпла и синтезатора. Порядок важнее чисел: кик громче, пэд тише.</p></div>
    <div class="d-vis" data-ab style="margin-top:14px"><div class="d-eyebrow" style="margin-bottom:8px">Сравни сам: три способа с CLIP</div>
      <div class="d-ab-row"><button class="d-play" aria-label="Слушать мини-трек">${D.icon.play}</button>
        <div class="d-seg" role="group" aria-label="Что слушать">${AB.map(a => `<button data-v="${a.v}">${e(a.t)}</button>`).join('')}</div></div>
      <canvas class="d-wave" style="margin-top:10px;height:170px"></canvas><div class="d-readout" style="margin-top:8px"></div></div>
    <div style="height:14px"></div>
    ${U.call('pro', 'Как у профи', 'На мастере Limiter стоит у 85 % проектов, Utility у 60 % (громкость перед Limiter), Glue Compressor у 56 %. Limiter не чинит перегруз, он ставит последнюю точку. Громкость складывают фейдерами партий.')}
    <div style="height:10px"></div>
    ${U.call('live', 'В Live', 'Перед Limiter пик около −6 dB, Limiter срезает не больше 3…6 dB, Output −1 dB для стримингов (гид).')}`;
  abBlock(el.querySelector('[data-ab]'));
}

/* шаг 5: проверь себя */
function check(el, api) {
  el.innerHTML = `${U.quiz([
    { q: 'Дорожка баса в Live светится красным, а Main нет. Это проблема?', opts: ['Да, бас искажён', 'Нет: внутри Live 32 бита, срезается только на Main и в экспорте', 'Да, нужен Limiter на басе'], right: 1, why: 'Дорожки внутри Live могут уходить в красное без среза (мануал). Смотри на Main.' },
    { q: 'На Main горит CLIP. Что сделать первым?', opts: ['Опустить мастер-фейдер', 'Выделить все дорожки и опустить фейдеры, пока пик Main не станет около −6 dB', 'Поставить Limiter и поднять громкость'], right: 1, why: 'Мастер-фейдер прячет CLIP на выходе, но Limiter и Glue на мастере стоят до него. Профи держат мастер на 0 dB.' },
    { q: 'Limiter на мастере срезает 9 dB. Это хорошо?', opts: ['Да, так громче', 'Нет: удары сплющены. Опусти партии, пусть срезает не больше 3…6 dB', 'Неважно'], right: 1, why: 'Limiter ставит последнюю точку. Когда он срезает много, трек звучит плоско.' },
  ])}
    ${U.more('Справка: числа этого урока', `<table class="d-ref-table"><tr><td>Пик Main перед Limiter</td><td>около −6 dB</td><td>гид</td></tr><tr><td>Limiter срезает</td><td>не больше 3…6 dB</td><td>урок сведения гида</td></tr><tr><td>Output Limiter</td><td>−1 dB</td><td>гид, для стримингов</td></tr><tr><td>Мастер-фейдер</td><td>0 dB</td><td>545 проектов</td></tr></table>`)}
    ${U.doneBox(api, 'Кик и бас не спорят', 'kurs-kick-bass.html')}`;
  U.bindQuiz(el);
}

D.header('mix');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-clip',
  chapter: 'Глава 3 · Звук и сведение',
  crumb: [{ t: 'Звук и сведение', href: 'kurs-mix.html' }, { t: 'Громкость' }, { t: 'Урок 1 из 1' }],
  title: 'Перегруз на мастере: где красное',
  promise: 'Увидишь, откуда берётся CLIP, услышишь треск и уберёшь его тремя способами. Поймёшь, какой из них правильный.',
  meta: [`<span class="d-pill">10 минут</span>`, `<span class="d-pill">Микшер и <b>Limiter</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Что не так', title: 'Что такое CLIP', render: why },
    { label: 'Почини', title: 'Почини сам и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: пик Main около −6 dB', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: громкость решают фейдеры партий', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Громкость»',
    lessons: [{ t: 'Перегруз на мастере: где красное', now: true }],
    words: ['clip', 'master', 'headroom', 'allparts', 'mfader', 'float', 'limiter', 'db'],
    ref: { t: 'Глава 3: карта сведения', href: 'kurs-mix.html' },
  },
  next: { t: 'Кик и бас не спорят', href: 'kurs-kick-bass.html' },
});
D.footer();
})();
