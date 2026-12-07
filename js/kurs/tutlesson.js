/* Новый дизайн (макет): один старый урок «Туториалов» в оболочке урока. Адрес: kurs-lesson.html?l=<id урока>.
   Шаги: Зачем (цель, коротко, почему работает) · Послушай или Схема (звук до/после из js/tutorials/groove.js и схемы
   D.tutVis) · Сделай в Live (шаги урока с галочками) · Лайфхак и дальше. Текст урока — как в data/tut-*.js. */
(function () {
'use strict';
const D = window.D, U = D.ui, e = D.esc, TT = D.tut;

const id = new URLSearchParams(location.search).get('l') || '';
const raw = TUTORIALS.find(t => t.id === id);
const host = document.getElementById('lesson');
D.header('mix');
if (!raw || !TT.modOf(id)) {
  host.innerHTML = `<div class="d-wrap" style="padding-block:48px"><h1>Урок не найден</h1><p class="d-muted">Вернись на страницу главы и выбери урок.</p>
    <a class="d-btn d-btn--main" href="kurs-mix.html">Глава 3: Звук и сведение →</a></div>`;
  D.footer();
  return;
}
const t = TT.resolve(raw), tx = TT.tx, mod = TT.modOf(id), M = TT.MODS[mod];
const { main, rest } = TT.lessonsOf(mod);
const list = main.some(x => x.id === id) ? main : rest;
const idx = list.findIndex(x => x.id === id);
const nextL = list[idx + 1], TL = TT.title;
const txt = s => e(D.plain(tx(s)));
let player = null;

/* шаг 1: что получится и почему работает */
function why(el) {
  const short = t.short || t.steps.slice(0, 3).map(s => s.do);
  const tip = t.part && typeof PART_GUIDE !== 'undefined' && PART_GUIDE[t.part]?.styles?.[TT.state.style];
  const other = t.styles.length && !t.styles.includes(TT.state.style)
    ? U.call('bad', 'Не твой жанр', `Этот приём для: ${e(TT.styleNames(t.styles))}. Сейчас выбран ${e(STYLES[TT.state.style].name)}: смени жанр наверху или возьми приём как идею.`) : '';
  el.innerHTML = `${U.one(txt(t.goal))}
    <div class="d-eyebrow" style="margin:18px 0 8px">Коротко</div>
    <ol class="d-tshort">${short.map(s => `<li>${txt(s)}</li>`).join('')}</ol>
    ${U.call('pro', 'Почему работает', txt(t.why))}
    ${tip ? `<div style="height:12px"></div>${U.call('live', `В ${STYLES[TT.state.style].name}`, txt(tip))}` : ''}
    ${other ? `<div style="height:12px"></div>${other}` : ''}`;
}

/* шаг 2: лаборатория (если есть), звук «до/после» и схемы урока */
const LABS = [
  { run: D.grooveLab, say: 'Нажми «Слушать» и крути: громкость ударов (Velocity, как в Live) и свинг меняются сразу, звук не останавливается. Звук синтезирован в браузере, в темпе твоего жанра.' },
  { run: D.sendLab, say: 'Нажми «Слушать» и крути Send каждой партии: сколько её уходит в общий реверб на Return A. Над ручками видно, что звучит в хвосте реверба. Звук синтезирован в браузере.' },
];
const lab = LABS.find(x => x.run && x.run.has(id));
const LAB = !!lab;
async function listen(el) {
  const intro = '<p class="d-muted" style="margin-bottom:12px">Нажми «Слушать» и переключай A и B: сначала как обычно, потом с приёмом урока. Звук синтезирован в браузере, в темпе твоего жанра.</p>';
  const demo = t.demo ? `<div class="d-tdemo d-tdemo-old"></div>${t.demo.note ? `<p class="d-note">${txt(t.demo.note)}</p>` : ''}` : '';
  el.innerHTML = LAB
    ? `<p class="d-muted" style="margin-bottom:12px">${e(lab.say)}</p>
      <div class="d-glab-box"></div>${demo ? U.more('Пример из урока: до и после', intro + demo) : ''}<div class="d-tvis-box"><p class="d-muted">Рисую схему…</p></div>`
    : `${demo ? intro + demo : ''}<div class="d-tvis-box"><p class="d-muted">Рисую схему…</p></div>`;
  if (player) player.destroy();
  if (LAB) lab.run(el.querySelector('.d-glab-box'), id, TT.ctx());
  if (t.demo) player = window.TutGroove.mount(el.querySelector('.d-tdemo-old'), t.demo, TT.ctx());
  const box = el.querySelector('.d-tvis-box');
  const html = await Promise.all(D.tutVis.blocksOf(t).map(b => D.tutVis.block(b, TT.ctx())));
  if (box.isConnected) box.innerHTML = html.join('') || '';
}

/* шаг 3: сделай в Live */
function doIt(el) {
  const steps = t.steps.map(s => ({ do: txt(s.do), see: D.plain(tx(s.see)) }));
  const devs = t.devices.length ? `<div class="d-eyebrow" style="margin:18px 0 8px">Устройства урока</div>
    <div class="d-mm-links">${t.devices.map(d => `<a class="d-btn d-btn--ghost d-btn--sm" href="${e(TT.deviceHref(d))}">${e(D.tutVis.NAME[d] || d)}</a>`).join('')}</div>` : '';
  el.innerHTML = `<p class="d-muted" style="margin-bottom:16px">Сделал шаг в Live: отметь галочкой.</p>${U.doList(steps, 'do-tut-' + id)}${devs}`;
  U.bindDo(el);
}

/* шаг 4: лайфхак, ссылки, то же в Serum 2, следующий урок */
function more(el, api) {
  const links = t.links.length ? `<div class="d-eyebrow" style="margin:18px 0 8px">Где ещё про это</div>
    <div class="d-mm-links">${t.links.map(l => `<a class="d-btn d-btn--ghost d-btn--sm" href="${e(TT.linkHref(l.href))}">${e(D.plain(l.label))} →</a>`).join('')}</div>` : '';
  const serum = M.tab !== 'serum' && D.tutVis.hasSerum(t.part) ? D.tutVis.serumPart(t.part, TT.ctx()) : '';
  el.innerHTML = `${t.tip ? U.call('pro', 'Лайфхак', txt(t.tip)) : '<p class="d-muted">У этого урока нет отдельного лайфхака: главное уже в шагах.</p>'}
    ${serum ? `<div style="height:12px"></div>${U.more('То же в Serum 2: рецепт под твой жанр', serum)}` : ''}
    ${links}
    <div style="height:18px"></div>${U.doneBox(api, nextL ? `Дальше: ${TL(nextL.title)}` : `Модуль «${M.t}»`, nextL ? TT.lessonHref(nextL.id) : TT.modHref(mod))}`;
}

const hasListen = LAB || !!t.demo || D.tutVis.blocksOf(t).length > 0;
const steps = [
  { label: 'Зачем', title: 'Что получится и почему работает', render: why },
  hasListen ? { label: LAB ? 'Покрути' : t.demo ? 'Послушай' : 'Схема', title: LAB ? 'Покрути и послушай' : t.demo ? 'Послушай до и после' : 'Схема: что и где крутить', render: listen } : null,
  { label: 'Сделай в Live', title: 'Сделай в Live', render: doIt },
  { label: 'Лайфхак', title: 'Лайфхак и что дальше', render: more },
].filter(Boolean);
const picker = TT.stylePicker(() => location.reload());
const isMain = list === main;
D.bindTerms(document);
D.shell(host, {
  key: 'tut-' + id,
  chapter: 'Глава 3 · Звук и сведение',
  crumb: [{ t: 'Звук и сведение', href: 'kurs-mix.html' }, { t: M.t, href: TT.modHref(mod) }, { t: `Урок ${idx + 1} из ${list.length}` }],
  title: TL(t.title),
  promise: D.plain(tx(t.goal)),
  meta: [`<span class="d-pill">${t.steps.length} шагов в Live</span>`, LAB ? '<span class="d-pill">Покрути и послушай</span>' : t.demo ? '<span class="d-pill">Звук до и после</span>' : '', picker.html].filter(Boolean),
  steps,
  rail: {
    module: isMain ? `Модуль «${M.t}»` : M.restT,
    lessons: list.map(x => ({ t: TL(x.title), href: TT.lessonHref(x.id), now: x.id === id })),
    words: [],
    ref: { t: 'Все 85 устройств Live 12', href: 'devices.html' },
  },
  next: nextL ? { t: `Урок ${idx + 2}: ${TL(nextL.title)}`, href: TT.lessonHref(nextL.id) } : { t: `Модуль «${M.t}»`, href: TT.modHref(mod) },
});
picker.bind(host);
document.title = `${TL(t.title)} · Live 12 · Курс (макет дизайна)`;
D.footer();
})();
