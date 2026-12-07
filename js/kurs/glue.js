/* Новый дизайн: урок 2 модуля «Динамика» — «Glue Compressor: склейка».
   Ручки, ступени, стартовые точки и заводские пресеты — data/devices/glue-compressor.js; мануал Live 12 — текст про Makeup, Auto Release, Soft Clip.
   «Как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md): барабанная шина 161 Glue, мастер 365 Glue. */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, S = D.sim, G = D.glueSim;
const GL = D.DEV['glue-compressor'];
const num = v => parseFloat(String(v).replace('−', '-').replace('+', ''));
const setOf = name => Object.fromEntries(GL.presets[name].set.map(x => [x.c, x.v]));
const facOf = name => Object.fromEntries(GL.factory.find(f => f.name === name).vals.map(([k, v]) => [k.toLowerCase(), v]));

/* варианты лаборатории: Ratio, Attack, Release, Makeup, Dry/Wet — из гида и заводского пресета; порог подобран под этот трек
   (стрелка 1…3 dB, как пишет гид; у параллельного — стрелка примерно равна Makeup, как советует мануал) */
const dr = setOf('drums'), ms = setOf('master'), par = facOf('Drum - Full Parallel');
const PRESETS = [
  { t: 'Барабанная шина', kind: 'drums', sel: 'threshold', p: { threshold: -20, ratio: dr.ratio, attack: dr.attack, release: dr.release, makeup: dr.makeup, drywet: dr.drywet } },
  { t: 'Мастер', kind: 'mix', sel: 'threshold', p: { threshold: -16, ratio: ms.ratio, attack: ms.attack, release: ms.release, makeup: ms.makeup, drywet: 100 } },
  { t: 'Параллельно', kind: 'drums', sel: 'drywet', p: { threshold: -32, ratio: String(num(par.ratio)), attack: String(num(par.attack)), release: String(num(par.release)), makeup: num(par.makeup), drywet: num(par['dry/wet']) } },
  { t: 'Перебор: так плохо', bad: true, sel: 'threshold', p: { threshold: -30, ratio: '10', attack: '0.01', release: '1.2', makeup: 20, drywet: 100 } },
  { t: 'Как без Glue', sel: 'threshold', p: { threshold: 0, ratio: '2', attack: '10', release: 'A', makeup: 0, drywet: 100 } },
];
const lab = { kind: 'drums', p: { ...PRESETS[0].p }, sel: 'threshold', bypass: false, preset: 0 };

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}

/* шаг 1: что делает */
function why(el) {
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Барабаны до и после Glue Compressor</div><canvas class="d-wave" id="whyCv"></canvas>
      <div class="d-legend" style="margin-top:8px"><span><i style="background:rgba(255,255,255,.3)"></i>как было</span><span><i style="background:${D.PART_COLOR.clap}"></i>после Glue</span><span><i style="background:#dc3c3d"></i>сколько срезано: на каждом ударе кика</span></div></div>
    ${U.one(`${T('glue', 'Glue Compressor')}: компрессор для ${T('group', 'группы')}: барабаны, вся музыка или весь трек. Срезает чуть-чуть, обычно 1…3 dB. Когда бьёт кик, чуть тише становится <b>вся группа сразу</b>: звуки двигаются вместе и звучат как одно целое. Это и есть склейка.`)}
    <div class="d-tri"><div><b>Ступени, как на железе</b>У Ratio, Attack и Release нет плавной ручки: Ratio 2, 4 или 10, Attack от 0.01 до 30 ms, Release от 0.1 до 1.2 s или A.</div>
      <div><b>Makeup крутишь сам</b>Громкость возвращаешь ручкой: примерно столько, сколько показала стрелка (так советует мануал).</div>
      <div><b>Dry/Wet и Soft Clip</b>Dry/Wet смешивает сжатый звук с исходным. Soft Clip мягко срезает пики, но окрашивает звук.</div></div>
    ${U.more('Где он в Live', '<p>Браузер слева: Audio Effects → Glue Compressor. Выдели дорожки барабанов и нажми Cmd+G: получится группа. Glue ставь на группу, а не на каждую дорожку. Стрелка на устройстве показывает, сколько срезано прямо сейчас.</p>')}`;
  const draw = () => {
    const sig = S.signal('drums', el.clientWidth < 560 ? 2 : 4), r = G.process(sig, PRESETS[0].p);
    D.drawWave(el.querySelector('#whyCv'), { inWave: sig.wave, outWave: r.wave, gr: r.gr, thrDb: PRESETS[0].p.threshold, color: D.PART_COLOR.clap });
  };
  draw(); resize(el, draw);
}

/* шаг 2: покрути и послушай */
function play(el) {
  el.innerHTML = `${U.one('Выбери ручку и крути. Картинка, звук и фраза под ручкой меняются сразу. Сверху можно выбрать: барабаны или весь микс.')}<div id="lab"></div>`;
  D.glueLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live — стартовая точка гида для барабанной шины */
function doIt(el) {
  const name = id => (GL.controls.find(c => c.id === id) || { name: id }).name;
  const val = (c, v) => (typeof v === 'boolean' ? (v ? 'вкл' : 'выкл') : G.fmt(c, c === 'threshold' || c === 'makeup' ? num(v) : v));
  const steps = [
    { do: 'Выдели дорожки барабанов (кик, клэп, хэты) и нажми <b>Cmd+G</b>.', see: 'Появилась группа: барабаны внутри неё, сверху общая дорожка.' },
    { do: 'Поставь <b>Glue Compressor</b> на группу. Браузер: Audio Effects → Glue Compressor.', see: 'Устройство появилось в цепочке группы.' },
  ].concat(GL.presets.drums.set.map(x => ({ do: `<b>${e(name(x.c))}</b>: ${e(val(x.c, x.v))}`, see: D.plain(x.w) })))
    .concat([
      { do: 'Включи воспроизведение и смотри на стрелку. Опускай <b>Threshold</b>, пока она не покажет 1…3 dB на ударах.', see: 'Стрелка качается в такт кику. У каждой группы своя громкость, поэтому число порога у тебя будет другим.' },
      { do: 'Поставь <b>Makeup</b> примерно как стрелку. Выключи и включи Glue кнопкой в заголовке.', see: 'Громкость одинаковая, барабаны звучат вместе. Если удар стал тише: Attack 10 или 30 ms.' },
    ]);
  const fac = GL.factory.find(f => f.name === 'Drum - Gentle Two Buss');
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Стартовая точка для барабанной шины. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-glue-drums')}
    <div style="height:14px"></div>${U.call('live', 'В Live', 'Glue ставь на группу, а не на каждую дорожку. На шине стрелка обычно 1…3 dB. Если больше 4 dB, подними Threshold.')}
    ${fac ? `<div class="d-vis" style="margin-top:14px"><div class="d-eyebrow">Как настраивает сама Ableton: пресет ${e(fac.name)}</div>
      <div class="d-vals">${fac.vals.map(([k, v]) => `<div class="d-val"><b>${e(v)}</b><span>${e(k)}</span></div>`).join('')}</div>
      <p class="d-note">Найди его в браузере: Audio Effects → Glue Compressor. Сравни на слух со своей настройкой.</p></div>` : ''}`;
  U.bindDo(el);
}

/* шаг 4: как у профи — гид против самых частых настроек из проектов, при одинаковой стрелке и одинаковой громкости */
const PRO = [
  { id: 'drums', kind: 'drums', title: 'Барабанная шина', n: 161, target: 2.5,
    guide: { ratio: dr.ratio, attack: dr.attack, release: dr.release },
    pro: { ratio: '4', attack: '0.01', release: '0.6' },
    stat: 'Сколько проектов выбрали. Ratio: 4 у 87, 10 у 46, 2 у 28. Attack: 0.01 ms у 44, 1 ms у 41, 30 ms у 23. Release: 0.6 s у 71, 0.1 s у 63. Soft Clip включён у 81.' },
  { id: 'master', kind: 'mix', title: 'Мастер', n: 365, target: 2,
    guide: { ratio: ms.ratio, attack: ms.attack, release: ms.release },
    pro: { ratio: '10', attack: '0.01', release: '0.1' },
    stat: 'Сколько проектов выбрали. Ratio: 10 у 154, 4 у 137, 2 у 74. Attack: 0.01 ms у 149, 30 ms у 99. Release: 0.1 s у 217, 0.2 s у 51, A у 40. Soft Clip включён у 174. Makeup в середине: +1.3 dB.' },
];
function proBlock(b) {
  const row = (k, t) => `<tr><td>${e(t)}</td><td>${e(G.fmt(k, b.guide[k]))}</td><td>${e(G.fmt(k, b.pro[k]))}</td></tr>`;
  return `<div class="d-vis" data-pro="${b.id}" style="margin-top:14px">
    <div class="d-eyebrow" style="margin-bottom:8px">${e(b.title)}: ${b.n} проектов с Glue</div>
    <table class="d-ref-table"><tr><td></td><td><b>Гид</b></td><td><b>Чаще всего у профи</b></td></tr>${row('ratio', 'Ratio')}${row('attack', 'Attack')}${row('release', 'Release')}</table>
    <p class="d-note">${e(b.stat)}</p>
    <div class="d-ab-row" style="margin-top:10px">
      <button class="d-play" aria-label="Слушать: ${e(b.title)}">${D.icon.play}</button>
      <div class="d-seg" role="group" aria-label="Что слушать"><button data-v="off">Без Glue</button><button data-v="guide" class="on">Гид</button><button data-v="pro">Как у профи</button></div>
    </div>
    <canvas class="d-wave" style="margin-top:10px;height:150px"></canvas>
    <div class="d-readout" style="margin-top:8px"></div></div>`;
}
function proLab(box, b) {
  const st = { v: 'guide' }, sig = () => S.signal(b.kind, box.clientWidth < 560 ? 2 : 4);
  const full = S.signal(b.kind, 64);
  /* порог под одинаковую стрелку, Makeup = стрелке; звук выровнен по громкости с исходным */
  const params = {};
  for (const v of ['guide', 'pro']) {
    const p0 = { ...b[v], makeup: 0, drywet: 100 };
    params[v] = { ...p0, threshold: G.thrFor(full, p0, b.target), makeup: b.target };
  }
  const sounds = {};
  const sound = v => sounds[v] || (sounds[v] = v === 'off' ? S.loopOf(b.kind) : D.lab.matched(G.audio(b.kind, params[v], false), S.loopOf(b.kind)));
  const col = b.kind === 'drums' ? D.PART_COLOR.clap : '#ffc93c', beats = () => (box.clientWidth < 560 ? 2 : 4);
  /* расчёт один раз на вариант и ширину; во время игры только перерисовка */
  const memo = new Map();
  function calc() {
    const key = st.v + beats();
    if (!memo.has(key)) {
      const s = sig(), r = st.v === 'off' ? null : G.process(s, params[st.v]), d = r ? S.punch(r) - S.punch(s) : 0;
      const html = r
        ? [`Срезано: <b>${e(r.grLoud.toFixed(1))} dB</b>`, `Порог: <b>${e(D.fmtDb(params[st.v].threshold))}</b>`,
          `Щелчок кика: <b>${d > 0.8 ? 'сильнее' : d < -0.8 ? 'слабее' : 'как был'}</b>`,
          `Кик над остальным: <b>${e(Math.round(S.gap(s.wave)))} → ${e(Math.round(S.gap(r.wave)))} dB</b>`].map(x => `<span>${x}</span>`).join('')
        : `<span>Без Glue. Кик над остальным: <b>${e(Math.round(S.gap(s.wave)))} dB</b></span>`;
      memo.set(key, { s, r, html });
    }
    return memo.get(key);
  }
  function draw() {
    const { s, r } = calc(), on = D.lab.playing() && box.dataset.on;
    D.drawWave(box.querySelector('canvas'), { inWave: s.wave, outWave: r ? r.wave : s.wave, gr: r ? r.gr : null, color: col, full: b.kind === 'mix' ? 0.9 : 0.6,
      playhead: on ? (window.LabPlayer.pos() * S.loopBeats(b.kind) / beats()) % 1 : -1 });
  }
  function render() {
    draw();
    box.querySelectorAll('[data-v]').forEach(x => x.classList.toggle('on', x.dataset.v === st.v));
    box.querySelector('.d-readout').innerHTML = calc().html;
  }
  box.addEventListener('click', ev => {
    const v = ev.target.closest('[data-v]');
    if (v) { st.v = v.dataset.v; if (box.dataset.on && D.lab.playing()) D.lab.set(sound(st.v)); render(); return; }
    const pl = ev.target.closest('.d-play'); if (!pl) return;
    const mine = !!box.dataset.on;
    document.querySelectorAll('[data-pro]').forEach(o => { delete o.dataset.on; o.querySelector('.d-play').innerHTML = D.icon.play; });
    if (D.lab.playing() && mine) { D.lab.stop(); render(); return; }
    if (D.lab.play(sound(st.v))) {
      box.dataset.on = '1'; pl.innerHTML = D.icon.stop;
      const loop = () => { if (!box.isConnected || !D.lab.playing() || !box.dataset.on) { draw(); return; } draw(); requestAnimationFrame(loop); };
      loop();
    }
  });
  render(); resize(box, render);
}
function pro(el) {
  const where = [['Мастер', 56], ['Группа барабанов', 23], ['Аккорды', 17], ['Группа баса', 16]];
  el.innerHTML = `${U.one('В проектах из твоей папки Glue на барабанной шине и на мастере ставят жёстче, чем стартовая точка гида. Послушай оба варианта и выбери на слух.')}
    <p class="d-note" style="margin:-6px 0 14px">Чтобы сравнение было честным, порог в обоих вариантах подобран под одинаковую стрелку, а громкость выровнена. Слышна только разница Ratio, Attack и Release.</p>
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Где стоит Glue: доля дорожек с ним, 545 проектов</div>
      <div class="d-bars">${where.map(([n, v]) => `<div class="d-hbar"><b class="d-small">${e(n)}</b><span style="width:${v}%"></span><em>${v} %</em></div>`).join('')}</div></div>
    ${PRO.map(proBlock).join('')}
    <div style="height:14px"></div>
    ${U.call('pro', 'Как у профи', 'На мастере Glue почти всегда стоит перед Limiter. Например: Utility → EQ Eight → Multiband Dynamics → Glue Compressor → Limiter (10 проектов). С Ratio 10 и Attack 0.01 ms Glue срезает пики, и Limiter работает мягче.')}
    <div style="height:10px"></div>
    ${U.call('live', 'В Live', 'Soft Clip включают часто, но по мануалу он не прозрачный: окрашивает звук и не пускает выход Glue выше −0.5 dB. В браузере его нет, слушай в Live.')}`;
  PRO.forEach(b => proLab(el.querySelector(`[data-pro="${b.id}"]`), b));
}

/* шаг 5: проверь себя + справка по всем ручкам */
function check(el, api) {
  const rows = GL.controls.map(c => `<tr><td>${e(c.name)}</td><td>${e(D.plain(c.range || (c.opts || []).join(', ') || 'вкл / выкл'))}</td><td>${e(D.plain(c.desc))}</td></tr>`).join('');
  el.innerHTML = `${U.quiz([
    { q: 'Барабаны звучат как отдельные сэмплы, не вместе. Куда ставишь Glue Compressor?', opts: ['На каждую дорожку барабанов', 'На группу барабанов', 'Только на хэты'], right: 1, why: 'Glue склеивает то, что проходит через него вместе. Выдели барабаны, Cmd+G, и Glue на группу.' },
    { q: 'Стрелка Glue на барабанной шине показывает 8 dB. Это…', opts: ['нормально', 'много: для склейки обычно 1…3 dB', 'мало'], right: 1, why: 'Для склейки хватает 1…3 dB. Подними Threshold.' },
    { q: 'Стрелка показывает 2 dB. Сколько поставить Makeup, чтобы сравнение было честным?', opts: ['0 dB', 'около +2 dB', '+10 dB'], right: 1, why: 'Мануал: Makeup примерно по стрелке возвращает громкость, как до сжатия.' },
  ])}
    ${U.more('Справка: все ручки Glue Compressor (по мануалу Live 12)', `<table class="d-ref-table">${rows}</table>`)}
    ${U.doneBox(api, 'Урок 3: Limiter', 'kurs-limiter.html')}`;
  U.bindQuiz(el);
}

D.header('plug');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-glue',
  chapter: 'Глава 4 · Плагины',
  crumb: [{ t: 'Плагины', href: 'kurs-compressor.html' }, { t: 'Динамика' }, { t: 'Урок 2 из 3' }],
  title: 'Glue Compressor: склейка',
  promise: 'Услышишь, как Glue склеивает барабаны и весь трек, и поймёшь, что делает каждая ручка. Узнаешь, как его настраивают в настоящих проектах.',
  meta: [`<span class="d-pill">15 минут</span>`, `<span class="d-pill">Устройство: <b>Glue Compressor</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Что делает Glue Compressor', render: why },
    { label: 'Покрути', title: 'Покрути и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: склей барабаны', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: шина и мастер', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Динамика»',
    lessons: [{ t: 'Compressor: крутишь → слышишь', href: 'kurs-compressor.html' }, { t: 'Glue Compressor: склейка', now: true }, { t: 'Limiter: потолок и громкость', href: 'kurs-limiter.html' }],
    words: ['glue', 'group', 'threshold', 'ratio', 'attack', 'release', 'gr', 'makeup', 'range', 'drywet', 'softclip'],
    ref: { t: 'Все 85 устройств Live 12', href: 'kurs.html#ref' },
  },
  next: { t: 'Урок 3: Limiter', href: 'kurs-limiter.html' },
});
D.footer();
})();
