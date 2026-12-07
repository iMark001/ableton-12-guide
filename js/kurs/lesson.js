/* Новый дизайн (макет): урок «Подружи кик и бас: сайдчейн» (глава 3, модуль «Кик и бас не спорят»).
   Суть и шаги — из урока sidechain (data/tut-mix.js); стартовые значения — data/devices/compressor.js (бас, house);
   «как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md, служебных данных курса). */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term;
const BPM = D.lab.L.BPM, Q = Math.round(60000 / BPM), E8 = Math.round(60000 / BPM / 2);

/* шаг 1: зачем — карта из настоящего спектра мини-трека: где живут кик, саб, бас и пэд, и где кик тонет */
function why(el) {
  const LB = D.lab, ids = ['kick', 'sub', 'bass', 'pad'];
  const parts = ids.map(id => ({ id, name: LB.name(id), bands: LB.bandsOf(id, 2000) }));
  const clashes = LB.baseRender().clash.pairs.filter(p => p.masked === 'kick' && ids.includes(p.masker)).map(LB.toZone);
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Где живут кик и бас</div><div class="d-fmap" id="whyMap"></div>
      <div class="d-vis-cap"><span>Слева низкие звуки, справа высокие. Саб: самый нижний слой баса</span><span style="color:var(--c-bad-text)">Красная штриховка: здесь они мешают друг другу</span></div></div>
    ${U.one(`Кик и бас живут на одном этаже частот, в самом низу. Когда они звучат одновременно, низ гудит, а удар кика тонет.`)}
    ${U.one(`Решение: бас на мгновение уступает кику. Это и есть <b>${T('sidechain', 'сайдчейн')}</b>.`)}
    ${U.more('Почему не сделать бас просто тише?', '<p>Тогда бас станет тише и между ударами, и низ опустеет. Сайдчейн убирает бас только там, где он мешает: на короткий миг после удара кика.</p>')}`;
  const draw = () => { const m = el.querySelector('#whyMap'); if (m) m.innerHTML = D.freqMap(parts, clashes, Math.max(280, m.clientWidth), 'why') + D.clashLegend(clashes); };
  draw(); onResize(el, draw);
}

/* шаг 2: послушай A/B — кик, саб и бас из мини-трека; Б: саб и бас уступают кику. Громкость Б подогнана под А */
function listen(el) {
  const LB = D.lab, cache = {};
  const solo = sc => {
    const st = LB.L.defaultState();
    ['kick', 'sub', 'bass'].forEach(id => { st.parts[id].solo = true; });
    st.parts.sub.sc = st.parts.bass.sc = sc;
    return st;
  };
  const A = LB.render(solo(false), cache), B = LB.render(solo(true), cache);
  const yB = LB.matched(B.master.y, A.master.y);
  let sc = false, raf = 0;
  el.innerHTML = `<div class="d-ab">
      <div class="d-ab-row">
        <button class="d-play" aria-label="Слушать">${D.icon.play}</button>
        <button class="d-ab-opt on" data-sc="0"><b>А</b><span>Без сайдчейна<small>как сейчас у тебя</small></span></button>
        <button class="d-ab-opt" data-sc="1"><b>Б</b><span>С сайдчейном<small>бас уступает кику</small></span></button>
      </div>
      <div class="d-vis"><div class="d-legend" style="margin-bottom:10px"><span><i style="background:${D.PART_COLOR.kick}"></i>Кик</span><span><i style="background:${D.PART_COLOR.bass}"></i>Саб и бас</span><span><i style="background:repeating-linear-gradient(45deg,#dc3c3d 0 2px,transparent 2px 5px)"></i>Толкаются</span></div>
        <div id="lowTl"></div>
        <div class="d-vis-cap"><span>Один такт, 4 удара кика. Высота: громкость низа (ниже 160 Hz).</span><span>Громкость А и Б выровнена, сравнение честное</span></div></div>
      <div class="d-listen">в Б удар кика слышно чётче, а бас как будто дышит в такт.</div>
      <p class="d-note">Слушай в наушниках: на динамиках ноутбука низ почти не слышно.</p>
    </div>`;
  const host = el.querySelector('#lowTl');
  const draw = () => { host.innerHTML = LB.lowTimeline(sc ? B : A, Math.max(280, host.clientWidth), 'tl'); };
  draw(); onResize(el, draw);
  const anim = () => {
    const p = LB.barPos(), ph = host.querySelector('.ph');
    if (ph) ph.setAttribute('x', p < 0 ? -4 : (p * host.clientWidth).toFixed(1));
    if (LB.playing() && el.isConnected) raf = requestAnimationFrame(anim);
  };
  el.addEventListener('click', ev => {
    const o = ev.target.closest('.d-ab-opt');
    if (o) {
      sc = o.dataset.sc === '1';
      el.querySelectorAll('.d-ab-opt').forEach(x => x.classList.toggle('on', x === o));
      draw();
      if (LB.playing()) LB.set(sc ? yB : A.master.y);
      return;
    }
    const pl = ev.target.closest('.d-play');
    if (!pl) return;
    if (LB.playing()) { LB.stop(); pl.innerHTML = D.icon.play; cancelAnimationFrame(raf); draw(); return; }
    if (LB.play(sc ? yB : A.master.y)) { pl.innerHTML = D.icon.stop; anim(); }
  });
}

/* шаг 3: сделай в Live */
function doIt(el) {
  const panel = `<div class="d-live"><div class="d-dev"><div class="d-dev-h"><i></i>Compressor <span style="margin-left:auto;font-weight:600;color:#9a9aa6">дорожка «Бас»</span></div>
    <div class="d-dev-b">
      <div class="d-dev-sec hl"><small>Sidechain</small><div class="d-dev-row"><span>Sidechain</span><b>вкл</b></div><div class="d-dev-row"><span>Audio From</span><b>1-Кик</b></div><span class="d-hl-tag">включи здесь</span></div>
      <div class="d-dev-sec"><small>Компрессор</small><div class="d-dev-row"><span>Threshold</span><b>−24 dB</b></div><div class="d-dev-row"><span>Ratio</span><b>4 : 1</b></div><div class="d-dev-row"><span>Attack</span><b>2 ms</b></div><div class="d-dev-row"><span>Release</span><b>200 ms</b></div></div>
    </div></div><p class="d-note" style="margin-top:6px">Схема упрощена: в Live секция Sidechain раскрывается кнопкой в заголовке устройства.</p></div>`;
  const steps = [
    { do: 'На дорожку баса поставь <b>Compressor</b> последним в цепочке. Он в браузере: Audio Effects → Compressor.', see: 'Обычный компрессор, пока ничего не делает.' },
    { do: `Раскрой секцию ${T('sidechain', 'Sidechain')}, включи её и в <b>Audio From</b> выбери дорожку кика.`, see: 'Компрессор слушает кик, а сжимает бас.', extra: panel },
    { do: `${T('ratio', 'Ratio')} поставь 4 : 1, ${T('attack', 'Attack')} 2 ms. ${T('threshold', 'Threshold')} опускай, пока на каждом ударе кика ${T('gr')} не покажет 4…6 dB.`, see: 'Бас проседает на каждом ударе кика.' },
    { do: `${T('release', 'Release')} подбери в темп: бас должен вернуться до следующего удара. Для Deep House начни с 200 ms.`, see: 'Качание ровное, бас не захлёбывается.' },
    { do: `Громкость баса поправь ручкой ${T('out', 'Out')}: ${T('makeup', 'Makeup')} при внешнем сайдчейне не работает.`, see: 'Бас так же громкий, как до компрессора, но не мешает кику.' },
  ];
  const vals = [['−24 dB', 'Threshold'], ['4 : 1', 'Ratio'], ['2 ms', 'Attack'], ['200 ms', 'Release']];
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">5 шагов, около 5 минут. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-sidechain')}
    <div class="d-vis" style="margin-top:20px"><div class="d-eyebrow">Стартовые значения для Deep House</div>
      <div class="d-vals">${vals.map(([v, n]) => `<div class="d-val"><b>${e(v)}</b><span>${e(n)}</span></div>`).join('')}</div>
      <p class="d-note">Это точка старта. Доводи на слух.</p></div>
    ${U.call('live', 'В Live', `Release в такт: 60000 / BPM. При ${BPM} BPM четверть около ${Q} ms, восьмая около ${E8} ms.`)}
    <div style="height:10px"></div>
    ${U.call('bad', 'Частая ошибка', 'Release слишком длинный: бас не успевает вернуться и весь трек звучит тише.')}`;
  U.bindDo(el);
}

/* шаг 4: как у профи (545 проектов) */
function pro(el) {
  const where = [['Бас и саб', 588], ['Лиды', 516], ['Пэды', 442], ['Хэты', 368], ['Аккорды', 282]];
  const max = where[0][1];
  /* [имя, мин, макс шкалы, типичный от, до, середина, твоё значение, подписи] */
  const R = [
    ['Threshold', -40, 0, -31, -17, -25, -24, 'обычно −31…−17 dB', 'середина −25 dB'],
    ['Ratio', 1, 8, 2, 4, 4, 4, 'обычно 2…4', 'середина 4 : 1'],
    ['Attack', 0, 10, 0.01, 2, 2, 2, 'обычно 0.01…2 ms', 'середина 2 ms'],
    ['Release', 0, 300, 34, 50, 50, 200, 'обычно 34…50 ms', 'середина 50 ms'],
  ];
  const pc = (v, a, b) => ((v - a) / (b - a) * 100).toFixed(1) + '%';
  el.innerHTML = `${U.one(`В твоей папке 545 проектов Ableton. Сайдчейн есть в <b>392</b> из них.`)}
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:10px">Где ставят сайдчейн: сколько компрессоров</div>
      <div class="d-bars">${where.map(([n, v]) => `<div class="d-hbar"><b class="d-small">${e(n)}</b><span style="width:${(v / max * 100).toFixed(1)}%"></span><em>${v}</em></div>`).join('')}</div></div>
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:4px">Compressor на басе и сабе в этих проектах (616 штук)</div>
      <div class="d-legend" style="margin:6px 0 8px"><span><i style="background:rgba(196,181,253,.35);border:1px solid var(--c-pro)"></i>как обычно у профи</span><span><i style="background:var(--c-pro);width:3px"></i>середина</span><span><i style="background:var(--c-accent);border-radius:50%"></i>твоё стартовое значение</span></div>
      ${R.map(r => `<div class="d-range-row"><b>${e(r[0])}</b><div class="d-range"><div class="tr"></div><div class="band" style="left:${pc(r[3], r[1], r[2])};width:calc(${pc(r[4], r[1], r[2])} - ${pc(r[3], r[1], r[2])})"></div><div class="mid" style="left:${pc(r[5], r[1], r[2])}"></div><div class="you" style="left:${pc(Math.min(r[6], r[2]), r[1], r[2])}"></div></div><em class="d-xs">${e(r[7])}</em></div>`).join('')}
      <p class="d-note" style="margin-top:8px">У профи Release короче, около 50 ms. Попробуй оба варианта и выбери на слух.</p></div>
    ${U.call('pro', 'Как у профи', 'Отдельная дорожка-триггер: короткий удар на каждую долю, её Output Type: Sends Only. Во всех компрессорах в Audio From выбери её. Качание останется, даже когда кик выключен в брейке.')}
    <div style="height:10px"></div>
    ${U.call('pro', 'Как у профи: Deep House', 'Мягкое дыхание вместо качания: Glue Compressor, Attack 1 ms, Release 200…300 ms или Auto, глубина 4…8 dB. Это точка старта, доводи на слух.')}
    ${U.more('Ещё приём: сайдчейн от барабанного лупа', '<p>Нет отдельного кика? Включи Sidechain EQ, тип Low-pass, около 100…150 Hz. Компрессор будет реагировать только на кик внутри лупа (совет из мануала Live).</p>')}`;
}

/* шаг 5: проверь себя — мини-трек */
function check(el, api) {
  el.innerHTML = `${U.one('Почини мини-трек: внизу каша. Нажимай кнопки, пока все пункты не станут зелёными.')}
    <div id="mix"></div>
    <div style="margin-top:20px">${U.quiz([{ q: 'Бас не успевает вернуться до следующего удара кика. Какую ручку крутить?', opts: ['Threshold', 'Ratio', 'Release'], right: 2, why: 'Release короче: компрессор быстрее отпускает бас.' }])}</div>
    ${U.doneBox(api, 'Урок 2: держи низ чистым', '#')}`;
  D.mixer(el.querySelector('#mix'));
  U.bindQuiz(el);
}

function onResize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}

D.header('mix');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-sidechain',
  chapter: 'Глава 3 · Звук и сведение',
  crumb: [{ t: 'Звук и сведение', href: 'kurs-mix.html' }, { t: 'Кик и бас не спорят' }, { t: 'Урок 1 из 3' }],
  title: 'Подружи кик и бас: сайдчейн',
  promise: 'После урока удар кика слышно чётко, бас качает, а низ не гудит.',
  meta: [`<span class="d-pill">12 минут</span>`, `<span class="d-pill">Нужно: <b>Compressor</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Зачем это', render: why },
    { label: 'Послушай', title: 'Послушай разницу', render: listen },
    { label: 'Сделай в Live', title: 'Сделай в Live', render: doIt },
    { label: 'Как у профи', title: 'Как у профи', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль 5. Кик и бас не спорят',
    lessons: [{ t: 'Подружи кик и бас: сайдчейн', now: true }, { t: 'Кик и бас: держи низ чистым' }, { t: 'Бас слышно на телефоне' }],
    words: ['sidechain', 'threshold', 'ratio', 'attack', 'release', 'gr', 'makeup'],
    ref: { t: 'Compressor: все ручки', href: 'kurs-compressor.html' },
  },
  next: { t: 'Урок 2: держи низ чистым', href: '#' },
});
D.footer();
})();
