/* Новый дизайн (макет): страница модуля главы 3 со старыми уроками в новом виде. Адрес: kurs-module.html?m=drums|sound|serum|space.
   Список уроков: название, цель (под жанр), метки «звук до/после», «для жанров…», «Serum 2», отметка пройденного. */
(function () {
'use strict';
const D = window.D, e = D.esc, TT = D.tut;
const ORDER = ['drums', 'sound', 'serum', 'space'];
const m = new URLSearchParams(location.search).get('m') || 'drums';
const host = document.getElementById('tutmod');
D.header('mix');

/* метки под целью урока (HTML): звук — акцентом, жанры и Serum 2 — серым */
const hasLab = id => [D.grooveLab, D.sendLab].some(l => l && l.has(id));
function tags(t) {
  const out = [];
  if (hasLab(t.id)) out.push('<b>покрути и послушай</b>');
  else if (t.demo) out.push('<b>звук до/после</b>');
  if (t.styles.length) out.push(`для: ${e(TT.styleNames(t.styles))}`);
  if (TT.MODS[m].tab !== 'serum' && D.tutVis.hasSerum(t.part)) out.push('есть Serum 2');
  return out.join(' · ');
}
function row(raw) {
  const t = TT.resolve(raw);
  const st = D.store.get('tut-' + t.id, { done: [] });
  const done = (st.done || []).length >= 2;
  const other = t.styles.length && !t.styles.includes(TT.state.style);
  return `<a class="d-mod ready${done ? ' done' : ''}${other ? ' d-tother' : ''}" href="${e(TT.lessonHref(t.id))}">
    <span class="d-tick">${done ? "✓" : ""}</span><span><b>${e(TT.title(t.title))}</b><small>${e(D.plain(TT.tx(t.goal)))}</small>${tags(t) ? `<span class="d-ttags">${tags(t)}</span>` : ''}</span></a>`;
}
function render() {
  const M = TT.MODS[m];
  if (!M) { host.innerHTML = '<div class="d-wrap" style="padding-block:48px"><h1>Модуль не найден</h1><a class="d-btn d-btn--main" href="kurs-mix.html">Глава 3 →</a></div>'; return; }
  const { main, rest } = TT.lessonsOf(m);
  const all = main.concat(rest), labs = all.filter(t => hasLab(t.id)).length, sounds = all.filter(t => t.demo && !hasLab(t.id)).length;
  const what = labs || sounds ? `В уроках со звуком ${labs ? 'крутишь ручки и сразу слышишь' : ''}${labs && sounds ? ' или ' : ''}${sounds ? 'сравниваешь звук до и после' : ''}.` : '';
  const picker = TT.stylePicker(render);
  const k = ORDER.indexOf(m), prev = ORDER[k - 1], next = ORDER[k + 1];
  host.innerHTML = `<div class="d-wrap">
    <section class="d-mm-hero">
      <div class="d-crumb"><a href="kurs-mix.html">Звук и сведение</a><span aria-hidden="true">›</span><span>Модуль</span></div>
      <h1>${e(M.t)}</h1>
      <p class="d-lead">${e(M.why)} Каждый урок: что получится, схема, шаги в Live с галочками и лайфхак. ${what} Значения ручек и темп подстраиваются под жанр.</p>
      <div class="d-hero-row"><span class="d-pill">Уроков: <b>${all.length}</b></span>${labs ? `<span class="d-pill">Покрути и послушай: <b>${labs}</b></span>` : ''}${sounds ? `<span class="d-pill">Со звуком до/после: <b>${sounds}</b></span>` : ''}${picker.html}</div>
    </section>
    <section class="d-sec" aria-labelledby="tmH">
      <div class="d-sec-h"><div><div class="d-eyebrow">Уроки модуля</div><h2 id="tmH">По порядку</h2></div>
        <p>Бледные уроки не для твоего жанра: их можно взять как идею. Галочка: урок пройден.</p></div>
      <div class="d-mm-mods">${main.map(row).join('')}</div>
    </section>
    ${rest.length ? `<section class="d-sec" aria-labelledby="tmR">
      <div class="d-sec-h"><div><div class="d-eyebrow">Ещё</div><h2 id="tmR">${e(M.restT)}</h2></div><p>${e(M.restWhy)}</p></div>
      <div class="d-mm-mods">${rest.map(row).join('')}</div>
    </section>` : ''}
    <div class="d-step-nav" style="margin-bottom:48px">
      ${prev ? `<a class="d-btn d-btn--ghost" href="${e(TT.modHref(prev))}">← ${e(TT.MODS[prev].t)}</a>` : '<a class="d-btn d-btn--ghost" href="kurs-mix.html">← Глава 3: карта сведения</a>'}
      ${next ? `<a class="d-btn d-btn--main" href="${e(TT.modHref(next))}">${e(TT.MODS[next].t)} →</a>` : '<a class="d-btn d-btn--main" href="kurs-mix.html">Глава 3: карта сведения →</a>'}
    </div></div>`;
  picker.bind(host);
  document.title = `${M.t} · Live 12 · Курс (макет дизайна)`;
}
render();
D.footer();
})();
