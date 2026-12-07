/* Новый дизайн: урок 3 модуля «Динамика» — «Limiter: потолок и громкость».
   Ручки, стартовая точка мастера и заводские пресеты — data/devices/limiter.js; работа ручек — мануал Live 12.
   «Как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md): мастер, 711 Limiter. */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, S = D.sim, M = D.limSim;
const LM = D.DEV.limiter;
const ms = Object.fromEntries(LM.presets.master.set.map(x => [x.c, x.v]));
const CEIL = Number(ms.output);

/* варианты лаборатории: «Мастер» — стартовая точка гида (Threshold и Output), Release 100 ms как в заводском Maximizer */
const PRESETS = [
  { t: 'Мастер', sel: 'threshold', p: { threshold: Number(ms.ceiling), output: CEIL, release: 100 } },
  { t: 'Громко, но плоско', bad: true, sel: 'threshold', p: { threshold: -14, output: CEIL, release: 100 } },
  { t: 'Без запаса', bad: true, sel: 'output', p: { threshold: Number(ms.ceiling), output: 0, release: 100 } },
  { t: 'Как без Limiter', sel: 'threshold', p: { threshold: 0, output: 0, release: 100 } },
];
const lab = { kind: 'mix', p: { ...PRESETS[0].p }, sel: 'threshold', bypass: false, preset: 0 };

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}

/* шаг 1: что делает — тот же микс на +6 dB без Limiter и с ним */
function why(el) {
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Весь трек громче на 6 dB: без Limiter</div><canvas class="d-wave" id="whyA" style="height:150px"></canvas>
      <div class="d-eyebrow" style="margin:14px 0 8px">Тот же трек с Limiter</div><canvas class="d-wave" id="whyB" style="height:150px"></canvas>
      <div class="d-legend" style="margin-top:8px"><span><i style="background:#ffc93c"></i>звук на мастере</span><span><i style="background:#dc3c3d"></i>выше 0 dB: срезано колонками, треск</span><span><i style="background:repeating-linear-gradient(90deg,#bdbbc9 0 4px,transparent 4px 7px);height:3px"></i>потолок Limiter</span></div></div>
    ${U.one(`${T('limiter', 'Limiter')} не пускает звук выше потолка. Его ставят <b>последним на ${T('master', 'мастер')}</b>: он делает трек громче и защищает от перегруза.`)}
    ${U.one('По мануалу Live это компрессор с бесконечным Ratio: всё, что выше потолка, срезается сразу. Сколько срезано, показывает индикатор на устройстве.')}
    <div class="d-tri"><div><b>Threshold</b>С кнопкой ${T('maximize', 'Maximize')}: опускаешь, и трек громче.</div>
      <div><b>Output</b>Потолок на выходе. Для стримингов −1 dB.</div>
      <div><b>Release</b>Как быстро Limiter отпускает. Для мастера в Live включи Auto.</div></div>
    ${U.more('Где он в Live', '<p>Браузер слева: Audio Effects → Limiter. Перетащи на Main последним устройством. После Limiter ничего не ставь, а громкость Main держи ниже 0 dB (совет мануала).</p>')}`;
  const draw = () => {
    const a = S.chain(6, { comp: false, glue: false, lim: false }, CEIL), b = S.chain(6, { comp: false, glue: false, lim: true }, CEIL);
    D.drawWave(el.querySelector('#whyA'), { outWave: a.wave, color: '#ffc93c', clip: true });
    D.drawWave(el.querySelector('#whyB'), { outWave: b.wave, color: '#ffc93c', clip: true, ceilingDb: CEIL });
  };
  draw(); resize(el, draw);
}

/* шаг 2: покрути и послушай */
function play(el) {
  el.innerHTML = `${U.one('Выбери ручку и крути. Картинка, звук и фраза под ручкой меняются сразу. Следи за строкой «Громче на» и за ударом кика.')}<div id="lab"></div>`;
  D.limLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live — стартовая точка гида для мастера */
function doIt(el) {
  const NAME = { ceiling: 'Threshold', output: 'Output' };
  const name = id => NAME[id] || (LM.controls.find(c => c.id === id) || { name: id }).name;
  const val = (c, v) => (typeof v === 'boolean' ? (v ? 'вкл' : 'выкл') : c === 'ceiling' || c === 'output' ? D.fmtDb(v) : c === 'link' ? v + ' %' : String(v));
  const see = w => D.plain(w).replace(/\s*\(так советует [^)]*\)/, '');
  const steps = [{ do: 'Поставь <b>Limiter</b> последним на Main. Браузер: Audio Effects → Limiter.', see: 'Limiter стоит правее всех устройств на Main.' }]
    .concat(LM.presets.master.set.map(x => ({ do: `<b>${e(name(x.c))}</b>: ${e(val(x.c, x.v))}`, see: see(x.w) })))
    .concat([
      { do: 'Включи трек и опускай <b>Threshold</b>, пока трек не станет нужной громкости. Смотри на индикатор: не больше 3…6 dB.', see: 'Трек громче, удар кика живой. Если индикатор всё время больше 6 dB, поправь микс.' },
      { do: 'Сравни с референсом: положи его на отдельную дорожку мимо Main и выровняй громкость на слух.', see: 'Громкое всегда кажется лучше. Сравнивай на одной громкости.' },
    ]);
  const fac = LM.factory.find(f => f.name === 'Maximizer');
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Стартовая точка для мастера. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-lim-master')}
    <div style="height:14px"></div>${U.call('live', 'В Live', 'LUFS: средняя громкость трека, по ней стриминги выравнивают громкость. В Live нет измерителя LUFS: громкость сверяй с референсом на слух. Сначала включи Maximize, иначе ручки называются Ceiling и Input Gain.')}
    ${fac ? `<div class="d-vis" style="margin-top:14px"><div class="d-eyebrow">Как настраивает сама Ableton: пресет ${e(fac.name)}</div>
      <div class="d-vals">${fac.vals.map(([k, v]) => `<div class="d-val"><b>${e(v)}</b><span>${e(k)}</span></div>`).join('')}</div>
      <p class="d-note">Найди его в браузере: Audio Effects → Limiter. Сравни на слух со своей настройкой.</p></div>` : ''}`;
  U.bindDo(el);
}

/* шаг 4: как у профи — цифры из проектов и «громче ≠ лучше»: сравнение на одинаковой громкости */
function pro(el) {
  const P = { threshold: -8, output: CEIL, release: 100 };
  const st = { v: 'off', match: false };
  /* цифры — по первому такту, как в лаборатории на шаге «Покрути» */
  const loop = S.loopOf('mix'), bar = S.signal('mix', 4), sig = () => S.signal('mix', el.clientWidth < 560 ? 2 : 4);
  const res = M.process(bar, P), up = D.fmtDb(Math.round(res.louder * 10) / 10);
  const sounds = {};
  const sound = () => {
    const k = st.v + st.match;
    if (!sounds[k]) sounds[k] = st.v === 'off' ? loop : st.match ? D.lab.matched(M.audio('mix', P, false), loop) : M.audio('mix', P, false);
    return sounds[k];
  };
  el.innerHTML = `${U.one('Limiter стоит на мастере в 85 % проектов из твоей папки (всего 545). Лимитеров на мастерах 711: в самых частых цепочках их два подряд.')}
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Как настроены 711 Limiter на мастере</div>
      <div class="d-vals">
        <div class="d-val"><b>−0.3 dB</b><span>${T('ceiling', 'Ceiling')}: в середине</span></div>
        <div class="d-val"><b>+3 dB</b><span>Input Gain: в середине (у половины от 0 до +8)</span></div>
        <div class="d-val"><b>493</b><span>с Auto Release</span></div>
        <div class="d-val"><b>3 ms</b><span>${T('lookahead', 'Lookahead')}: у 419 (1.5 ms у 170, 6 ms у 122)</span></div>
      </div>
      <p class="d-note">Maximize включён только у 9, режимы ${T('truepeak', 'True Peak')} и Soft Clip у 7 и 7: они появились в Live 12.1, а большинство проектов сделаны в Live 9…11.</p></div>
    <div class="d-vis" style="margin-top:14px"><div class="d-eyebrow" style="margin-bottom:8px">Громче не значит лучше: сравни сам</div>
      <div class="d-ab-row">
        <button class="d-play" aria-label="Слушать">${D.icon.play}</button>
        <div class="d-seg" role="group" aria-label="Что слушать"><button data-v="off">Без Limiter</button><button data-v="on">С Limiter</button></div>
        <div class="d-switch" role="switch" tabindex="0" aria-checked="false"><i></i>Одинаковая громкость</div>
      </div>
      <canvas class="d-wave" style="margin-top:10px;height:150px"></canvas>
      <div class="d-chain-say" aria-live="polite"></div></div>
    <div style="height:14px"></div>
    ${U.call('live', 'В Live', 'Потолок у профи чаще −0.3 dB: так делают клубные WAV. Для стримингов гид советует Output −1 dB и режим True Peak.')}
    <div style="height:10px"></div>
    ${U.call('pro', 'Как у профи', 'Если Limiter всё время срезает больше 6 dB, проблема в миксе: тише кик и бас или сайдчейн, а не сильнее давить лимитером. Мануал Live тоже предупреждает: больше 6 dB заметно меняет звук.')}`;
  const $ = q => el.querySelector(q);
  function draw() {
    const s = sig(), r = st.v === 'on' ? M.process(s, P) : null, p = D.lab.playing() ? window.LabPlayer.pos() : -1;
    D.drawWave($('canvas'), { inWave: s.wave, outWave: r ? r.wave : s.wave, gr: r ? r.gr : null, ...(r ? { ceilingDb: P.output } : {}), color: '#ffc93c', clip: true, full: 1,
      playhead: p < 0 ? -1 : (p * S.loopBeats('mix') / (el.clientWidth < 560 ? 2 : 4)) % 1 });
  }
  function render() {
    draw();
    el.querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === st.v));
    const sw = $('.d-switch'); sw.classList.toggle('on', st.match); sw.setAttribute('aria-checked', String(st.match));
    const g0 = Math.round(S.gap(bar.wave)), g1 = Math.round(S.gap(res.wave));
    $('.d-chain-say').textContent = st.v === 'off' ? `Без Limiter. Кик над остальным: ${g0} dB.`
      : st.match ? `Громкость выровнена. Слышно только то, что сделал Limiter: удар площе, кик над остальным ${g0} → ${g1} dB.`
        : `С Limiter трек громче на ${up}, и кажется, что стало лучше. Включи «Одинаковая громкость» и сравни ещё раз.`;
    if (D.lab.playing()) D.lab.set(sound());
  }
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-v]'); if (b) { st.v = b.dataset.v; render(); return; }
    if (ev.target.closest('.d-switch')) { st.match = !st.match; render(); return; }
    const pl = ev.target.closest('.d-play'); if (!pl) return;
    if (D.lab.playing()) { D.lab.stop(); pl.innerHTML = D.icon.play; draw(); return; }
    if (D.lab.play(sound())) {
      pl.innerHTML = D.icon.stop;
      const tick = () => { if (!el.isConnected || !D.lab.playing()) return; draw(); requestAnimationFrame(tick); };
      tick();
    }
  });
  el.addEventListener('keydown', ev => { if (ev.target.closest('.d-switch') && (ev.key === ' ' || ev.key === 'Enter')) { ev.preventDefault(); st.match = !st.match; render(); } });
  render(); resize(el, render);
}

/* шаг 5: проверь себя + справка по всем ручкам */
function check(el, api) {
  const rows = LM.controls.map(c => `<tr><td>${e(c.name)}</td><td>${e(D.plain(c.range || (c.opts || []).join(', ') || 'вкл / выкл'))}</td><td>${e(D.plain(c.desc))}</td></tr>`).join('');
  el.innerHTML = `${U.quiz([
    { q: 'Где ставят Limiter?', opts: ['Первым на дорожке кика', 'Последним на Main', 'Перед Glue Compressor'], right: 1, why: 'Любое устройство после Limiter может снова поднять громкость. Мануал: Limiter последним на Main.' },
    { q: 'Limiter срезает 10 dB, трек громкий, но плоский. Что делать?', opts: ['Опустить Threshold ещё ниже', 'Поднять Threshold и поправить микс: кик, бас, сайдчейн', 'Поставить Output на 0 dB'], right: 1, why: 'Больше 6 dB заметно меняет звук. Сначала микс, потом громкость.' },
    { q: 'Трек пойдёт на стриминги. Какой Output?', opts: ['0 dB', '−1 dB', '−12 dB'], right: 1, why: 'Запас 1 dB: после перевода в mp3 и aac пики чуть вырастают. Для очень громкого мастера −2 dB.' },
  ])}
    ${U.more('Справка: все ручки Limiter (по мануалу Live 12)', `<table class="d-ref-table">${rows}</table>`)}
    ${U.doneBox(api, 'К главе «Плагины»', 'kurs.html#ch-plug')}`;
  U.bindQuiz(el);
}

D.header('plug');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-limiter',
  chapter: 'Глава 4 · Плагины',
  crumb: [{ t: 'Плагины', href: 'kurs-compressor.html' }, { t: 'Динамика' }, { t: 'Урок 3 из 3' }],
  title: 'Limiter: потолок и громкость',
  promise: 'Поймёшь, как Limiter делает трек громче и почему громче не всегда лучше. Поставишь его на мастер, как советует гид.',
  meta: [`<span class="d-pill">15 минут</span>`, `<span class="d-pill">Устройство: <b>Limiter</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Что делает Limiter', render: why },
    { label: 'Покрути', title: 'Покрути и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: Limiter на мастер', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: громче не значит лучше', render: pro },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Динамика»',
    lessons: [{ t: 'Compressor: крутишь → слышишь', href: 'kurs-compressor.html' }, { t: 'Glue Compressor: склейка', href: 'kurs-glue.html' }, { t: 'Limiter: потолок и громкость', now: true }],
    words: ['limiter', 'master', 'threshold', 'ceiling', 'maximize', 'release', 'lookahead', 'truepeak', 'gr', 'clip'],
    ref: { t: 'Все 85 устройств Live 12', href: 'kurs.html#ref' },
  },
  next: { t: 'К главе «Плагины»', href: 'kurs.html#ch-plug' },
});
D.footer();
})();
