/* Новый дизайн (макет): урок главы «Плагины» — «Компрессор: крутишь → слышишь».
   Ручки, диапазоны, пресет «кик» и заводские пресеты — data/devices/compressor.js; Glue и Limiter — их файлы.
   Цепочка мастера «как у профи» — 545 проектов из папки SORT (ref/research/projects/als_stats.md). */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, T = D.term, S = D.sim;
const DEV = D.DEV, CMP = DEV.compressor;
const ids = ['threshold', 'ratio', 'attack', 'release', 'out'];

/* пресеты лаборатории: кик — стартовая точка гида (data), бас — заводской Generic Compressor (data) */
const kickSet = Object.fromEntries(CMP.presets.kick.set.map(x => [x.c, x.v]));
const gen = Object.fromEntries(CMP.factory.find(f => f.name === 'Generic Compressor').vals.map(([k, v]) => [k.toLowerCase(), parseFloat(String(v).replace('−', '-'))]));
const PRESETS = [
  { t: 'Кику щелчок', kind: 'kick', p: { threshold: kickSet.threshold, ratio: kickSet.ratio, attack: kickSet.attack, release: kickSet.release, knee: kickSet.knee || 0, makeup: true, out: 0 } },
  { t: 'Бас ровнее', kind: 'bass', p: { threshold: gen.threshold, ratio: gen.ratio, attack: gen.attack, release: gen.release, knee: 0, makeup: true, out: 0 } },
  { t: 'Перебор: так плохо', bad: true, p: { threshold: -40, ratio: 100, attack: 0.01, release: 5, knee: 0, makeup: true, out: 0 } },
  { t: 'Как без компрессора', p: { threshold: 6, ratio: 1, attack: 10, release: 100, knee: 0, makeup: false, out: 0 } },
];
const lab = { kind: 'kick', p: { ...PRESETS[0].p }, sel: 'threshold', bypass: false, preset: 0 };

/* шаг 1: что делает */
function why(el) {
  el.innerHTML = `<div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Бас до и после Compressor</div><canvas class="d-wave" id="whyCv"></canvas>
      <div class="d-legend" style="margin-top:8px"><span><i style="background:rgba(255,255,255,.3)"></i>как было: громкие и тихие ноты</span><span><i style="background:${D.PART_COLOR.bass}"></i>после: ноты ровнее</span><span><i style="background:#dc3c3d"></i>сколько срезано</span></div></div>
    ${U.one(`Compressor делает громкие места тише. Громкие и тихие ноты становятся ближе друг к другу: звук <b>ровнее и плотнее</b>.`)}
    ${U.one(`Дальше покрутишь пять главных ручек и услышишь, что делает каждая.`)}
    ${U.more('Где он в Live', '<p>Браузер слева: Audio Effects → Compressor. Перетащи на дорожку. Индикатор GR на устройстве показывает, сколько срезано прямо сейчас.</p>')}`;
  const draw = () => {
    const sig = S.signal('bass', el.clientWidth < 560 ? 2 : 4), r = S.compress(sig, PRESETS[1].p);
    D.drawWave(el.querySelector('#whyCv'), { inWave: sig.wave, outWave: r.wave, gr: r.gr, thrDb: PRESETS[1].p.threshold, color: D.PART_COLOR.bass });
  };
  draw(); resize(el, draw);
}

/* шаг 2: покрути и послушай */
function play(el) {
  el.innerHTML = `${U.one('Выбери ручку и крути. Картинка, звук и фраза под ручкой меняются сразу. Готовые варианты: кнопки под картинкой.')}<div id="lab"></div>`;
  D.compLab(el.querySelector('#lab'), { state: lab, presets: PRESETS });
}

/* шаг 3: сделай в Live — стартовая точка гида для кика из data */
function doIt(el) {
  const name = id => (CMP.controls.find(c => c.id === id) || { name: id }).name;
  const val = (c, v) => typeof v === 'boolean' ? (v ? 'вкл' : 'выкл') : ids.includes(c) ? D.compFmt(c, v) : c === 'knee' ? D.fmtDb(v) : String(v);
  const steps = [{ do: 'Поставь <b>Compressor</b> на дорожку кика. Браузер: Audio Effects → Compressor.', see: 'Устройство появилось внизу, в цепочке дорожки.' }]
    .concat(CMP.presets.kick.set.map(x => ({ do: `<b>${e(name(x.c))}</b>: ${e(val(x.c, x.v))}`, see: D.plain(x.w) })))
    .concat([{ do: 'Выключи и включи устройство кнопкой в его заголовке. Сравни на одинаковой громкости.', see: 'Слышно, стал ли удар плотнее. Если нет: Attack чуть дольше.' }]);
  const fac = CMP.factory.find(f => f.name === 'Acoustic Kick Compressor');
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Стартовая точка для кика. Сделал шаг в Live: отметь галочкой.</p>
    ${U.doList(steps, 'do-comp-kick')}
    ${CMP.presets.kick.note ? `<div style="height:14px"></div>${U.call('live', 'В Live', e(D.plain(CMP.presets.kick.note)))}` : ''}
    ${fac ? `<div class="d-vis" style="margin-top:14px"><div class="d-eyebrow">Как настраивает сама Ableton: пресет ${e(fac.name)}</div>
      <div class="d-vals">${fac.vals.map(([k, v]) => `<div class="d-val"><b>${e(v)}</b><span>${e(k)}</span></div>`).join('')}</div>
      <p class="d-note">Найди его в браузере: Audio Effects → Compressor. Сравни на слух со своей настройкой.</p></div>` : ''}`;
  U.bindDo(el);
}

/* шаг 4: как у профи — цепочка Compressor → Glue Compressor → Limiter */
function chain(el) {
  const st = { drive: 6, on: { comp: false, glue: false, lim: false } };
  const glue = DEV['glue-compressor'], lim = DEV.limiter;
  const glueHow = glue.presets.drums.set, limHow = lim.presets.master.set;
  const gv = c => (glueHow.find(x => x.c === c) || {}).v, lv = c => (limHow.find(x => x.c === c) || {}).v;
  const CEIL = Number(lv('output')) || -1;   /* потолок Limiter = Output из гида для мастера */
  const DEVS = [
    { k: 'comp', t: 'Compressor', p: 'Выравнивает: громкие места тише.', s: `пример: Threshold ${D.fmtDb(S.COMP.threshold)}, Ratio ${S.COMP.ratio} : 1, Makeup` },
    { k: 'glue', t: 'Glue Compressor', p: 'Склеивает звуки в одно целое.', s: `как в гиде для шины: Ratio ${gv('ratio')}, Attack ${gv('attack')} ms, Release ${gv('release')}` },
    { k: 'lim', t: 'Limiter', p: 'Держит потолок: выше звук не выйдет.', s: `как в гиде для мастера: Output ${D.fmtDb(lv('output'))}, ${lv('mode')}` },
  ];
  el.innerHTML = `${U.one('Compressor редко работает один. Включай устройства по очереди и смотри на лампу CLIP.')}
    <div class="d-chain">${DEVS.map((d, i) => `${i ? '<span class="d-arrow" aria-hidden="true">→</span>' : ''}<button class="d-cdev" data-dev="${d.k}" aria-pressed="false">
      <span class="top"><b>${e(d.t)}</b><span class="d-switch"><i></i></span></span><p>${e(d.p)}</p><span class="d-xs">${e(d.s)}</span>
      <span class="gr" title="сколько срезано"><i></i></span><span class="d-xs grt">выключен</span></button>`).join('')}</div>
    <div class="d-vis" style="margin-top:14px">
      <div style="display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;margin-bottom:10px">
        <label class="d-small" for="drv" style="font-weight:700">Громкость микса</label>
        <input id="drv" type="range" min="-6" max="9" step="0.5" value="${st.drive}" style="flex:1;min-width:140px;accent-color:#ffc93c">
        <span class="d-small" id="drvT"></span>
        <button class="d-play" style="width:44px;height:44px" aria-label="Слушать цепочку">${D.icon.play}</button>
      </div>
      <div class="d-master"><div><canvas class="d-wave" id="chCv"></canvas>
        <div class="d-legend" style="margin-top:8px"><span><i style="background:#ffc93c"></i>звук на мастере</span><span><i style="background:#dc3c3d"></i>срезанные верхушки (перегруз)</span></div></div>
        <div class="d-meter"><div class="d-clip" id="chClip"><i></i>CLIP</div><canvas id="chMeter"></canvas><small id="chPk"></small></div></div>
      <div class="d-chain-say" id="chSay" aria-live="polite"></div></div>
    <div class="d-tri"><div><b>Один Compressor</b>Выравнивает одну партию. С Makeup делает звук громче, и пики могут упереться в 0 dB.</div>
      <div><b>+ Glue Compressor</b>Склеивает группу или весь микс. На шине обычно 1…3 dB по стрелке.</div>
      <div><b>+ Limiter последним</b>Держит потолок. Выше −1 dB звук не выйдет, CLIP не горит.</div></div>
    <div style="height:14px"></div>
    ${U.call('live', 'В Live', 'Limiter ставь последним на Main. Output −1.0 dB, режим True Peak. Следи, чтобы он срезал не больше 3…6 dB.')}
    <div style="height:10px"></div>
    ${U.call('pro', 'Как у профи', 'В самых частых цепочках мастера из твоей папки последним стоит лимитер. Например: Compressor → Saturator → Utility → Limiter → Limiter (35 проектов).')}`;
  const $ = q => el.querySelector(q);
  function say(r) {
    const on = st.on, out = [];
    if (!on.comp && !on.glue && !on.lim) out.push(r.clips ? 'Ничего не включено: пики выше 0 dB, горит CLIP. Это слышно как треск.' : 'Ничего не включено. Перегруза нет, но звук неровный.');
    if (on.comp) out.push('Compressor выровнял звук и с Makeup сделал его громче.');
    if (on.glue) out.push(`Glue склеивает: срезает около ${r.gr.glue.toFixed(1)} dB.`);
    if (!on.lim && r.clips && (on.comp || on.glue)) out.push('Пики упёрлись в 0 dB: перегруз. Нужен Limiter последним.');
    if (on.lim) out.push(r.gr.lim > 6 ? `Limiter держит потолок, но срезает уже ${r.gr.lim.toFixed(1)} dB: это много, звук станет плоским. Убавь громкость микса.` : `Limiter держит потолок ${D.fmtDb(CEIL)}. CLIP не горит.`);
    return out.join(' ');
  }
  let heard = null;
  function render() {
    const r = S.chain(st.drive, st.on, CEIL);
    D.drawWave($('#chCv'), { outWave: r.wave, color: '#ffc93c', clip: true, ceilingDb: st.on.lim ? CEIL : undefined, playhead: S.barPos() });
    D.drawMeter($('#chMeter'), r.peakDb);
    $('#chClip').classList.toggle('on', r.clips > 0);
    $('#chPk').textContent = 'пик ' + D.fmtDb(Math.round(r.peakDb * 10) / 10);
    $('#drvT').textContent = D.fmtDb(st.drive);
    el.querySelectorAll('.d-cdev').forEach(b => {
      const k = b.dataset.dev, on = st.on[k];
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
      b.querySelector('.d-switch').classList.toggle('on', on);
      b.querySelector('.gr i').style.width = Math.min(100, r.gr[k] / 12 * 100) + '%';
      b.querySelector('.grt').textContent = on ? `срезано около ${r.gr[k].toFixed(1)} dB` : 'выключен';
    });
    $('#chSay').textContent = say(r);
    if (D.lab.playing() && heard !== r.audio) { heard = r.audio; D.lab.set(r.audio); }
    return r;
  }
  el.addEventListener('click', ev => {
    const b = ev.target.closest('.d-cdev');
    if (b) { st.on = { ...st.on, [b.dataset.dev]: !st.on[b.dataset.dev] }; render(); return; }
    const pl = ev.target.closest('.d-play'); if (!pl) return;
    if (D.lab.playing()) { D.lab.stop(); pl.innerHTML = D.icon.play; render(); return; }
    const r = S.chain(st.drive, st.on, CEIL);
    if (D.lab.play(r.audio)) {
      heard = r.audio; pl.innerHTML = D.icon.stop;
      const loop = () => { if (!el.isConnected || !D.lab.playing()) return; render(); requestAnimationFrame(loop); };
      loop();
    }
  });
  $('#drv').addEventListener('input', ev => { st.drive = +ev.target.value; render(); });
  render(); resize(el, render);
}

/* шаг 5: проверь себя + справка по всем ручкам */
function check(el, api) {
  const rows = CMP.controls.map(c => `<tr><td>${e(c.name)}</td><td>${e(D.plain(c.range || (c.opts || []).join(', ') || 'вкл / выкл'))}</td><td>${e(D.plain(c.desc))}</td></tr>`).join('');
  el.innerHTML = `${U.quiz([
    { q: 'Кик звучит мягко и тупо, щелчка нет. Что поправить?', opts: ['Attack медленнее (больше ms)', 'Ratio больше', 'Release длиннее'], right: 0, why: 'Быстрая атака срезает щелчок. Медленная, около 10…30 ms, его пропускает.' },
    { q: 'Индикатор GR на кике показывает 15 dB. Это…', opts: ['нормально для кика', 'перебор: звук будет плоским', 'компрессор не работает'], right: 1, why: 'Для одной партии обычно хватает 2…6 dB.' },
    { q: 'На мастере горит CLIP. Что поставить последним?', opts: ['Compressor', 'Glue Compressor', 'Limiter'], right: 2, why: 'Limiter держит потолок. Его ставят последним на Main.' },
  ])}
    ${U.more('Справка: все ручки Compressor (по мануалу Live 12)', `<table class="d-ref-table">${rows}</table>`)}
    ${U.doneBox(api, 'Урок 2: Glue Compressor', 'kurs-glue.html')}`;
  U.bindQuiz(el);
}

function resize(el, fn) {
  let t = 0;
  const h = () => { if (!el.isConnected) { removeEventListener('resize', h); return; } clearTimeout(t); t = setTimeout(fn, 120); };
  addEventListener('resize', h);
}

D.header('plug');
D.bindTerms(document);
D.shell(document.getElementById('lesson'), {
  key: 'lesson-compressor',
  chapter: 'Глава 4 · Плагины',
  crumb: [{ t: 'Плагины', href: 'kurs-compressor.html' }, { t: 'Динамика' }, { t: 'Урок 1 из 3' }],
  title: 'Компрессор: крутишь → слышишь',
  promise: 'Поймёшь, что делает каждая ручка Compressor, и услышишь это. Потом соберёшь цепочку с Glue Compressor и Limiter.',
  meta: [`<span class="d-pill">15 минут</span>`, `<span class="d-pill">Устройство: <b>Compressor</b></span>`, `<button class="d-pill">Жанр: <b>Deep House</b> · сменить</button>`],
  steps: [
    { label: 'Зачем', title: 'Что делает компрессор', render: why },
    { label: 'Покрути', title: 'Покрути и послушай', render: play },
    { label: 'Сделай в Live', title: 'Сделай в Live: кику щелчок', render: doIt },
    { label: 'Как у профи', title: 'Как у профи: в цепочке', render: chain },
    { label: 'Проверь себя', title: 'Проверь себя', render: check },
  ],
  rail: {
    module: 'Модуль «Динамика»',
    lessons: [{ t: 'Compressor: крутишь → слышишь', now: true }, { t: 'Glue Compressor: склейка', href: 'kurs-glue.html' }, { t: 'Limiter: потолок и громкость', href: 'kurs-limiter.html' }],
    words: ['threshold', 'ratio', 'attack', 'release', 'gr', 'makeup', 'out', 'clip'],
    ref: { t: 'Все 85 устройств Live 12', href: 'kurs.html#ref' },
  },
  next: { t: 'Урок 2: Glue Compressor', href: 'kurs-glue.html' },
});
D.footer();
})();
