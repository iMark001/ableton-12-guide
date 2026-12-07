/* Новый дизайн: урок 2 модуля «Перегруз» — «Drum Buss: барабаны плотнее».
   Ручки, стартовые точки, заводские пресеты и цепочки — data/devices/drum-buss.js; мануал Live 12 — Drum Buss.
   «Как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md: доли устройств на группе барабанов
   и «Saturator и Drum Buss по партиям»). */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, Q = D.dbSim;
const DB = D.DEV['drum-buss'];
const KEY = { type: 'dbtype', drive: 'dbdrive' }, LAB = ['comp', 'dbtype', 'dbdrive', 'crunch', 'damp', 'transients', 'boom', 'freq', 'decay', 'drywet'];
const guide = name => ({ ...Q.FLAT, ...Object.fromEntries(DB.presets[name].set.map(x => [KEY[x.c] || x.c, x.v]).filter(([k]) => LAB.includes(k))) });
const facVal = (name, knob) => { const f = DB.factory.find(x => x.name === name), v = f && f.vals.find(([k]) => k === knob); return v ? parseFloat(v[1].replace('−', '-')) : 0; };

/* варианты лаборатории: гид по партиям, заводские пресеты Ableton, перебор */
const PRESETS = [
  { t: 'Гид: группа барабанов', kind: 'drums', sel: 'dbdrive', p: guide('drums') },
  { t: 'Гид: кик', kind: 'kick', sel: 'boom', p: guide('kick') },
  { t: 'Drum Sharpener (заводской)', kind: 'drums', sel: 'transients', p: { ...Q.FLAT, transients: facVal('Drum Sharpener', 'Transients') } },
  { t: 'Drum Softener (заводской)', kind: 'drums', sel: 'transients', p: { ...Q.FLAT, transients: facVal('Drum Softener', 'Transients') } },
  { t: 'Перебор: так плохо', bad: true, kind: 'drums', sel: 'dbdrive', p: { ...Q.FLAT, dbtype: 'Hard', dbdrive: 70, crunch: 70, transients: 80, boom: 80 } },
];
const lab = { kind: 'drums', p: { ...PRESETS[0].p }, sel: 'dbdrive', bypass: false, preset: 0 };

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}
const view = (cv, kind, p, bypass) => { const sig = Q.signal(kind), res = Q.process(sig, p); Q.draw(cv, { sig, res, st: { kind, p }, bypass, color: Q.COLOR[kind] }); return res; };
const dd = v => D.fmtDb(Math.round(v * 10) / 10);
const LEG = `<div class="d-legend" style="margin-top:8px"><span><i style="background:rgba(255,255,255,.3)"></i>до</span><span><i style="background:${Q.COLOR.drums}"></i>после</span><span><i style="background:#dc3c3d"></i>выше 0 dB: перегруз</span></div>`;

/* шаг 1: что делает */
function why(el) {
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Группа барабанов: до и после Drum Buss (стартовая точка гида)</div><canvas class="d-wave" id="whyCv"></canvas>${LEG}
      <div class="d-readout" style="margin-top:8px" id="whyRd"></div></div>
    ${U.one(`${T('drumbuss', 'Drum Buss')} собирает в одном устройстве всё, что обычно делают с группой барабанов: компрессор, искажение, хруст верха, атаку и «бум» низа (мануал). Ставят на группу ударных: барабаны склеиваются и звучат плотнее.`)}
    <div class="d-tri"><div><b>Drive и Distortion: плотность</b>Подают звук в искажение. Больше: плотнее и громче, много: грязь и пики выше 0 dB.</div>
      <div><b>Crunch и Damp: верх</b>Crunch добавляет хруст клэпу и хэтам, Damp убирает резкость, которая появилась после искажения.</div>
      <div><b>Transients и Boom: удар и низ</b>Transients меняет удар и хвост выше 100 Hz, Boom добавляет «бум» на одной ноте.</div></div>
    ${U.more('Где он в Live', `<p>Браузер слева: Audio Effects → Drum Buss. Выдели дорожки ударных, нажми Cmd+G и поставь Drum Buss на ${T('group', 'группу')}. Цепочка гида: ${e(DB.chain)}</p>`)}`;
  const draw = () => {
    const r = view(el.querySelector('#whyCv'), 'drums', PRESETS[0].p, false);
    el.querySelector('#whyRd').innerHTML = `<span>Удар: <b>${e(dd(r.att))}</b></span><span>Верх от 4 kHz: <b>${e(dd(r.high))}</b></span><span>Громкость: <b>${e(dd(r.loud))}</b>, в Live её возвращают ручкой Output Gain</span>`;
  };
  draw(); resize(el, draw);
}

/* шаг 2: покрути и послушай */
function play(el) {
  el.innerHTML = `${U.one('Нажми ▶ и сравни «Без» и «С Drum Buss». Потом покрути ручки: каждая меняет свою цифру под картинкой. «Перебор» покажет, как выглядит перегруз.')}<div id="lab"></div>`;
  D.dbLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live — группа барабанов по гиду */
function doIt(el) {
  const name = id => (DB.controls.find(c => c.id === id) || { name: id }).name;
  const val = (c, v) => (typeof v === 'boolean' ? (v ? 'вкл' : 'выкл') : c === 'damp' ? Q.fmt('damp', v) : c === 'transients' ? Q.fmt('transients', v) : typeof v === 'number' ? `${v} %` : String(v));
  const steps = [
    { do: 'Выдели дорожки ударных и нажми <b>Cmd+G</b>: получится группа.', see: 'Дорожки свернулись в одну папку с общим фейдером.' },
    { do: 'Поставь <b>Drum Buss</b> на группу. Браузер: Audio Effects → Drum Buss.', see: 'На устройстве ручки Drive, Crunch, Damp, Transients и Boom.' },
  ].concat(DB.presets.drums.set.map(x => ({ do: `<b>${e(name(x.c))}</b>: ${e(val(x.c, x.v))}`, see: D.plain(x.w) })))
    .concat([{ do: 'Выключи и включи Drum Buss кнопкой в заголовке. Сравни на одной громкости: убавь Output Gain.', see: 'Барабаны плотнее и чётче, но не грязнее. Шипит: опусти Crunch или Damp. Сплющено: убавь Drive.' }]);
  const fac = DB.factory.find(f => f.name === 'Boom in A');
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Стартовая точка гида для группы барабанов. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-db-drums')}
    <div style="height:14px"></div>${U.call('live', 'В Live', e(DB.hacks.slice(0, 2).map(h => `${h.h}: ${D.plain(h.t)}`).join(' ')))}
    ${fac ? `<div class="d-vis" style="margin-top:14px"><div class="d-eyebrow">Как делает сама Ableton: пресет ${e(fac.name)} (${e(fac.use)})</div>
      <div class="d-vals">${fac.vals.map(([k, v]) => `<div class="d-val"><b>${e(v)}</b><span>${e(k)}</span></div>`).join('')}</div>
      <p class="d-note">Бум настроен на ноту A0 = 55 Hz. Для трека в другой тональности есть Boom in C, D, E, G. Найди их в браузере: Audio Effects → Drum Buss.</p></div>` : ''}`;
  U.bindDo(el);
}

/* шаг 4: как у профи — als_stats.md + сравнение на слух */
const STATS = [
  ['Группа барабанов', '21', ['15 %', '9…26'], ['10 %', '6…24'], ['12 %', '0…28'], ['25 %', '15…53'], '2 из 21'],
  ['Кик', '13', ['13 %', '0…20'], ['0 %', '0'], ['0 %', '0'], ['65 %', '43…100'], '6 из 13'],
];
const AB = [{ v: 'off', t: 'Без' }, { v: 'guide', t: 'Гид', p: PRESETS[0].p }, { v: 'over', t: 'Перебор', p: PRESETS[4].p }];
function abBlock(box) {
  const st = { v: 'guide' }, pOf = v => AB.find(a => a.v === v).p || Q.FLAT;
  const sound = v => Q.audio('drums', pOf(v), v === 'off');
  function render() {
    const off = st.v === 'off', r = view(box.querySelector('canvas'), 'drums', pOf(st.v), off);
    box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === st.v));
    box.querySelector('.d-readout').innerHTML = off ? '<span>Барабаны как есть.</span>'
      : `<span>Удар: <b>${e(dd(r.att))}</b></span><span>Громкость: <b>${e(dd(r.loud))}</b></span><span>${st.v === 'guide'
        ? 'Плотнее и чётче, пики ниже 0 dB.' : `Пики ${e(dd(r.peak))}: выше 0 dB, на мастере это перегруз и треск.`}</span>`;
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
  const cell = ([m, r]) => `<td>${e(m)}<br><span class="d-xs">${e(r)}</span></td>`;
  const rows = STATS.map(r => `<tr><td><b>${e(r[0])}</b></td><td>${e(r[1])}</td>${r.slice(2, 6).map(cell).join('')}<td>${e(r[6])}</td></tr>`).join('');
  el.innerHTML = `${U.one('В проектах из твоей папки Drum Buss редкий: на группе барабанов он у 5 % групп. Чаще ставят Compressor (34 %), Saturator (32 %) и Glue (23 %) по отдельности. Но там, где Drum Buss есть, его подмешивают понемногу.')}
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Drum Buss в 545 проектах: середина</div>
      <div style="overflow-x:auto"><table class="d-ref-table"><tr><td></td><td><b>Сколько</b></td><td><b>Drive</b></td><td><b>Crunch</b></td><td><b>Boom</b></td><td><b>Dry/Wet</b></td><td><b>Comp</b></td></tr>${rows}</table></div>
      <p class="d-note">Крупно середина, мелко где стоит у половины проектов. Данных мало: 21 Drum Buss на группах и 13 на кике, это ориентир, а не правило.</p></div>
    <div class="d-vis" data-ab style="margin-top:14px"><div class="d-eyebrow" style="margin-bottom:8px">Сравни сам: группа барабанов</div>
      <div class="d-ab-row"><button class="d-play" aria-label="Слушать группу барабанов">${D.icon.play}</button>
        <div class="d-seg" role="group" aria-label="Что слушать">${AB.map(a => `<button data-v="${a.v}">${e(a.t)}</button>`).join('')}</div></div>
      <canvas class="d-wave" style="margin-top:10px;height:170px"></canvas><div class="d-readout" style="margin-top:8px"></div></div>
    <div style="height:14px"></div>
    ${U.call('pro', 'Как у профи', 'На группе барабанов середина Dry/Wet 25 %: Drum Buss подмешивают к чистым барабанам, удар остаётся живым. Гид советует 80 %, проекты из папки осторожнее. Comp на группе включают редко (2 из 21), гид включает: сравни на слух. На кике Boom в проектах обычно 0, гид ставит 40, как пресет Boom in A (45 %).')}
    <div style="height:10px"></div>
    ${U.call('live', 'В Live', e(DB.chain))}`;
  abBlock(el.querySelector('[data-ab]'));
}

/* шаг 5: проверь себя + справка */
function check(el, api) {
  const rows = DB.controls.map(c => `<tr><td>${e(c.name)}</td><td>${e(D.plain(c.range || (c.opts || []).join(', ') || 'вкл / выкл'))}</td><td>${e(D.plain(c.desc))}</td></tr>`).join('');
  el.innerHTML = `${U.quiz([
    { q: 'Барабаны «комнатные», хвосты гремят. Какую ручку крутить?', opts: ['Boom вверх', 'Transients в минус', 'Drive вверх'], right: 1, why: 'Transients в минус: удар сильнее, хвост короче. Меньше комнаты и дребезга (мануал).' },
    { q: 'После Drive и Crunch верх шипит. Что сделать?', opts: ['Опустить Damp, например до 12…14 kHz', 'Поднять Boom', 'Включить Comp'], right: 0, why: 'Damp срезает верх и убирает резкость после искажения (мануал).' },
    { q: 'Boom гудит и спорит с басом. Что сделать?', opts: ['Поставить Freq на ноту трека и убавить Boom', 'Поднять Crunch', 'Transients в плюс'], right: 0, why: 'Бум звучит на одной ноте. Поставь её на тонику (Force To Note) и не переборщи: на группе у половины проектов Boom до 28 %.' },
  ])}
    ${U.more('Справка: все ручки Drum Buss (по мануалу Live 12)', `<table class="d-ref-table">${rows}</table>`)}
    ${U.doneBox(api, 'Глава 3: Звук и сведение', 'kurs-mix.html')}`;
  U.bindQuiz(el);
}

D.header('plug');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-drumbuss',
  chapter: 'Глава 4 · Плагины',
  crumb: [{ t: 'Плагины', href: 'kurs-compressor.html' }, { t: 'Перегруз', href: 'kurs-saturator.html' }, { t: 'Урок 2 из 2' }],
  title: 'Drum Buss: барабаны плотнее',
  promise: 'Услышишь, что делает каждая ручка Drum Buss с ударом, хвостом, верхом и низом. Увидишь перегруз и поймёшь, как его убрать.',
  meta: [`<span class="d-pill">15 минут</span>`, `<span class="d-pill">Устройство: <b>Drum Buss</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Что делает Drum Buss', render: why },
    { label: 'Покрути', title: 'Покрути и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: группа барабанов', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: подмешивают понемногу', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Перегруз»',
    lessons: [{ t: 'Saturator: низ слышно на телефоне', href: 'kurs-saturator.html' }, { t: 'Drum Buss: барабаны плотнее', now: true }],
    words: ['drumbuss', 'dbdrive', 'dbtype', 'crunch', 'damp', 'transients', 'boom', 'dbcomp', 'group', 'clip'],
    ref: { t: 'Все 85 устройств Live 12', href: 'kurs.html#ref' },
  },
  next: { t: 'Глава 3: Звук и сведение', href: 'kurs-mix.html' },
});
D.footer();
})();
