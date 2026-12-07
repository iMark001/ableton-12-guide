/* Новый дизайн: страница главы 3 «Звук и сведение» — карта мини-трека.
   Карта частот и споры — настоящий спектр мини-трека (lab-core через D.lab: baseRender, bandsOf, clash.pairs).
   Партии и их роли — L.PARTS. Цепочки — data/parts.js + data/parts-mix.js (PART_GUIDE). Фейдеры и Low Cut у профи —
   ref/research/projects/als_stats.md (545 проектов: «Партии», «EQ Eight: срез низа»). Модули — как на главной (home.js, глава mix). */
(function () {
'use strict';
const D = window.D, e = D.esc, T = D.term, LB = D.lab, L = LB.L;
const PG = typeof PART_GUIDE !== 'undefined' ? PART_GUIDE : {};

/* als_stats.md: фейдер — медиана и средняя половина; Low Cut EQ Eight — медиана частоты и сколько EQ режут низ */
const PRO = {
  kick: { fader: ['−3.8 dB', '−8…0'], cut: ['57 Hz', '442 из 742 EQ на кике'] },
  sub: { fader: ['−5.5 dB', '−10.5…0'], cut: null },
  bass: { fader: ['−6.4 dB', '−12.5…0'], cut: ['71 Hz', '873 из 1420 EQ, бас и саб вместе'] },
  clap: { fader: ['−6.3 dB', '−12.5…−0.2'], cut: ['220 Hz', '883 из 1306 EQ'] },
  hats: { fader: ['−8.5 dB', '−16…−1.4'], cut: ['417 Hz', '1922 из 2880 EQ, хэты и перкуссия'] },
  pad: { fader: ['−9.9 dB', '−16.6…0'], cut: ['206 Hz', '874 из 1242 EQ'] },
  lead: { fader: ['−5.5 dB', '−11.7…0'], cut: ['194 Hz', '1160 из 1739 EQ, лид и плак'] },
  pluck: { fader: null, cut: ['194 Hz', '1160 из 1739 EQ, лид и плак'] },
};
const LESSON = {
  side: ['Подружи кик и бас: сайдчейн', 'kurs-kick-bass.html'], eq: ['EQ Eight: где живёт звук', 'kurs-eq.html'],
  eq2: ['Споры частот: освободи место', 'kurs-eq-clash.html'], sat: ['Saturator: низ слышно на телефоне', 'kurs-saturator.html'],
  db: ['Drum Buss: барабаны плотнее', 'kurs-drum-buss.html'], comp: ['Компрессор: крутишь → слышишь', 'kurs-compressor.html'],
  glue: ['Барабанная шина (Glue)', 'kurs-glue.html'], clip: ['Перегруз на мастере: где красное', 'kurs-clip.html'],
  lim: ['Limiter: потолок и громкость', 'kurs-limiter.html'],
};
const PART_LESSONS = {
  kick: ['side', 'sat', 'db'], sub: ['side', 'sat'], bass: ['side', 'comp'], clap: ['eq', 'db', 'glue'], hats: ['eq', 'db', 'glue'],
  pad: ['eq', 'eq2'], lead: ['eq', 'eq2'], pluck: ['eq', 'eq2'],
};
const CUT_OK = new Set(['clap', 'hats', 'pad', 'lead', 'pluck']);
/* модули главы: те же, что на главной; ссылка — урок с лабораторией или страница модуля со старыми уроками в новом виде (tutmod) */
const MODS = [
  { part: 'Звук: делаем партии' },
  { t: 'Ударные и грув', why: 'Кик, хэты и клэп, которые качают, а не просто стучат.', href: 'kurs-module.html?m=drums', tut: true },
  { t: 'Басы, лиды, пэды и эффекты', why: 'Свои звуки из встроенных синтезаторов Live.', href: 'kurs-module.html?m=sound', tut: true },
  { t: 'Те же партии в Serum 2', why: 'По желанию, если у тебя есть Serum 2.', href: 'kurs-module.html?m=serum', tut: true },
  { part: 'Сведение: складываем вместе' },
  { t: 'Громкость: кто громче, кто тише', why: 'Пик мастера около −6 dB, без CLIP. С этого начинается сведение.', l: 'clip' },
  { t: 'Кик и бас не спорят', why: 'Низ без каши: удар кика слышно, бас качает.', l: 'side' },
  { t: 'Каждой партии свой этаж', why: 'Эквалайзер: Low Cut по партиям и споры в середине.', l: 'eq', l2: 'eq2' },
  { t: 'Плотность и удар', why: 'Компрессия и шина барабанов: плотнее, но живые.', l: 'comp', l2: 'glue' },
  { t: 'Пространство и ширина', why: 'Реверб и дилей на посылах, ширина без каши.', href: 'kurs-module.html?m=space', tut: true },
  { t: 'Мастер: громко и чисто', why: 'Последняя цепочка и громкость, как у релизов.', l: 'lim' },
];

const kHz = f => (f / 1000).toFixed(f < 10000 ? 1 : 0).replace('.0', '');
/* диапазон частот словами: «40…120 Hz», «250 Hz…2 kHz», «2…5 kHz» */
function range(a, b) {
  if (b < 1000) return `${Math.round(a)}…${Math.round(b)} Hz`;
  return a >= 1000 ? `${kHz(a)}…${kHz(b)} kHz` : `${Math.round(a)} Hz…${kHz(b)} kHz`;
}
const floorsOf = id => LB.bandsOf(id).map(([a, b]) => range(a, b)).join(' и ');
function fixOf(p) {
  if (p.kind === 'time') return { t: `${LB.name(p.masker)} уступает кику: сайдчейн`, l: 'side' };
  if (CUT_OK.has(p.masker) && p.lo < 300) return { t: `Low Cut у ${LB.gen(p.masker)}`, l: 'eq' };
  return { t: `Вырез EQ у ${LB.gen(p.masker)} на ${range(p.lo, p.hi)} или фейдер ${LB.gen(p.masker)} ниже`, l: 'eq2' };
}
const link = k => `<a class="d-btn d-btn--ghost d-btn--sm" href="${e(LESSON[k][1])}">${e(LESSON[k][0])} →</a>`;

function hero(base, pairs) {
  return `<section class="d-mm-hero">
    <div class="d-eyebrow">Глава 3 из 5</div>
    <h1>Звук и сведение</h1>
    <p class="d-lead">Сведение: чтобы каждую партию было слышно, низ качал, а мастер не трещал. Начни с карты мини-трека: нажми на партию и увидишь её этаж частот, с кем она спорит и чем её обработать в Live.</p>
    <div class="d-hero-row"><span class="d-pill">8 партий, ${L.BPM} BPM</span><span class="d-pill">Споров в мини-треке: <b>${pairs.length}</b></span>
      <span class="d-pill">Пик мастера: <b>${e(D.fmtDb(Math.round(base.master.peak * 10) / 10))}</b></span></div>
  </section>`;
}
function mapSec() {
  return `<section class="d-sec" aria-labelledby="mapH">
    <div class="d-sec-h"><div><div class="d-eyebrow">Карта мини-трека</div><h2 id="mapH">Кто где живёт и кто с кем спорит</h2></div>
      <p>Карта из настоящего звука мини-трека. Слева низ, справа верх. Красная штриховка: ${T('mask', 'спор')}, одна партия закрывает другую.</p></div>
    <div class="d-vis"><div class="d-ab-row" style="margin-bottom:10px"><button class="d-play" aria-label="Слушать">${D.icon.play}</button>
      <div class="d-seg" role="group" aria-label="Что слушать"><button data-solo="0" class="on">Весь трек</button><button data-solo="1">Только партию</button></div></div>
      <div class="d-fmap" id="mmMap"></div></div>
    <div class="d-mm-chips" role="group" aria-label="Партии">${L.IDS.map(id => `<button data-part="${e(id)}"><i style="background:${D.PART_COLOR[id]}"></i>${e(LB.name(id))}</button>`).join('')}</div>
    <div class="d-vis d-mm-card" id="mmCard" aria-live="polite"></div>
  </section>`;
}
function card(id, pairs) {
  const P = L.PARTS.find(p => p.id === id), pro = PRO[id], g = PG[id] || {}, chain = g.chain || [];
  const mine = pairs.map((p, i) => ({ p, n: i + 1 })).filter(x => x.p.masker === id || x.p.masked === id);
  const fights = mine.length ? `<ul class="d-mm-list">${mine.map(({ p, n }) => { const f = fixOf(p); return `<li><i>${n}</i><span>${e(LB.pairLabel(p))}${p.kind === 'time' ? '' : `, ${e(range(p.lo, p.hi))}`}<small>Что сделать: ${e(f.t)}</small></span></li>`; }).join('')}</ul>`
    : '<p class="d-muted">В мини-треке ни с кем не спорит.</p>';
  const steps = chain.map(c => `<li><b>${e(c.tool)}</b>: ${e(c.params.map(([k, v]) => `${k} ${D.plain(v)}`).join('; '))}<br><span class="d-xs">${e(D.plain(c.why))}</span></li>`).join('');
  return `<h3><i style="background:${D.PART_COLOR[id]}"></i>${e(LB.name(id))}</h3><p>${e(D.plain(P.role).replace(/–/g, '…'))}</p>
    <div class="d-tri" style="margin-top:12px"><div><b>Этаж в мини-треке</b>${e(floorsOf(id))}</div>
      <div><b>Фейдер у профи</b>${pro.fader ? `${e(pro.fader[0])}, у половины проектов ${e(pro.fader[1])}` : 'Отдельной роли «плак» в разборе нет.'}</div>
      <div><b>${T('lowcut', 'Low Cut')} у профи</b>${pro.cut ? `середина ${e(pro.cut[0])} (${e(pro.cut[1])})` : 'Саб и есть самый низ: срез только против неслышимого гула, смотри цепочку.'}</div></div>
    <div class="d-mm-sub">С кем спорит</div>${fights}
    ${chain.length ? `<div class="d-mm-sub">Цепочка в Live (гид)</div><div class="d-flow">${chain.map((c, i) => `${i ? '<em aria-hidden="true">→</em>' : ''}<span>${e(c.tool)}</span>`).join('')}</div>
      ${D.ui.more('Что крутить в каждом устройстве', `<ol style="padding-left:18px;display:grid;gap:8px">${steps}</ol>`)}` : ''}
    <div class="d-mm-sub">Уроки про эту партию</div><div class="d-mm-links">${PART_LESSONS[id].map(link).join('')}</div>`;
}
function fightsSec(pairs) {
  const items = pairs.map((p, i) => { const f = fixOf(p); return `<li><i>${i + 1}</i><span><b>${e(LB.pairLabel(p))}</b>${p.kind === 'time' ? ', низ в момент удара' : `, ${e(range(p.lo, p.hi))}`}<small>Что сделать: ${e(f.t)}. Урок: <a href="${e(LESSON[f.l][1])}">${e(LESSON[f.l][0])}</a></small></span></li>`; }).join('');
  return `<section class="d-sec" aria-labelledby="fightH">
    <div class="d-sec-h"><div><div class="d-eyebrow">Споры дорожек</div><h2 id="fightH">Что с чем спорит и как помирить</h2></div>
      <p>Номера те же, что на карте. Это мини-трек без обработки: так звучит почти любой первый микс.</p></div>
    <ul class="d-mm-list">${items}</ul>
  </section>`;
}
function clipSec() {
  return `<section class="d-sec" aria-labelledby="clipH">
    <div class="d-sec-h"><div><div class="d-eyebrow">Перегруз</div><h2 id="clipH">Где красное и что с ним делать</h2></div></div>
    <div class="d-tri"><div><b>Дорожка в красном</b>Внутри Live 32 бита: звук на дорожке не срезается (мануал). Смотри на мастер.</div>
      <div><b>Мастер в красном</b>Выше 0 dB верхушки срезаются: ${T('clip', 'CLIP')}, треск на ударах. Чини фейдерами партий.</div>
      <div><b>Сколько оставить</b>Пик мастера около −6 dB перед Limiter, Limiter срезает не больше 3…6 dB (гид).</div></div>
    <div class="d-mm-links">${link('clip')}${link('lim')}</div>
  </section>`;
}
function modsSec() {
  const row = m => {
    if (m.part) return `<div class="d-mod-part d-eyebrow">${e(m.part)}</div>`;
    const href = m.href || LESSON[m.l][1], more = m.l2 ? ` и «${LESSON[m.l2][0]}»` : '';
    const right = m.tut ? 'уроки модуля в новом виде' : `урок: «${LESSON[m.l][0]}»${more}`;
    return `<a class="d-mod ready" href="${e(href)}"><span class="d-tick"></span><span><b>${e(m.t)}</b><small>${e(m.why)}</small></span><em>${e(right)}</em></a>`;
  };
  return `<section class="d-sec" aria-labelledby="modsH">
    <div class="d-sec-h"><div><div class="d-eyebrow">Модули главы</div><h2 id="modsH">По порядку</h2></div>
      <p>Все модули в новом виде. Где справа название урока: там лаборатория, крутишь ручки и слышишь. Остальные модули собраны из прежних уроков: схема и шаги в Live, а где есть звук, там до и после или лаборатория.</p></div>
    <div class="d-mm-mods">${MODS.map(row).join('')}</div>
  </section>`;
}

function mount(host) {
  const base = LB.baseRender(), pairs = base.clash.pairs, zones = pairs.map(LB.toZone), uid = 'mm';
  const st = { id: 'kick', solo: false };
  host.innerHTML = `<div class="d-wrap">${hero(base, pairs)}${mapSec()}${fightsSec(pairs)}${clipSec()}${modsSec()}</div>`;
  const $ = q => host.querySelector(q);
  const parts = L.IDS.map(id => ({ id, name: LB.name(id), bands: LB.bandsOf(id), cut: false, sc: false }));
  const drawMap = () => { const w = Math.max(280, $('#mmMap').clientWidth); $('#mmMap').innerHTML = D.freqMap(parts, zones, w, uid) + D.clashLegend(zones); };
  const sound = () => (st.solo ? base.stems[st.id] : base.master.y);
  function show() {
    $('#mmCard').innerHTML = card(st.id, pairs);
    host.querySelectorAll('[data-part]').forEach(b => { b.classList.toggle('on', b.dataset.part === st.id); b.setAttribute('aria-pressed', String(b.dataset.part === st.id)); });
    host.querySelectorAll('[data-solo]').forEach(b => b.classList.toggle('on', (b.dataset.solo === '1') === st.solo));
    $('[data-solo="1"]').textContent = `Только ${LB.acc(st.id)}`;
    D.glue($('#mmCard'));
    if (LB.playing()) LB.set(sound());
  }
  host.addEventListener('click', ev => {
    const pb = ev.target.closest('[data-part]'); if (pb) { st.id = pb.dataset.part; show(); return; }
    const sb = ev.target.closest('[data-solo]'); if (sb) { st.solo = sb.dataset.solo === '1'; show(); return; }
    const pl = ev.target.closest('.d-play'); if (!pl) return;
    if (LB.playing()) { LB.stop(); pl.innerHTML = D.icon.play; return; }
    if (LB.play(sound())) pl.innerHTML = D.icon.stop;
  });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(drawMap, 150); });
  drawMap(); show();
  D.glue(host);
}

D.header('mix');
D.bindTerms(document);
mount(document.getElementById('mixmap'));
D.footer();
})();
