/* Новый дизайн (макет): главная курса. Что это, где начать, «продолжить», 5 глав с прогрессом, справочник.
   Названия глав, модулей и число уроков: служебных данных курса и data/tut-*.js (start 7, arrange 9, harmony 16,
   drums 19, sound 15, serum 10, mix 13, work 8). Группы устройств и их число: data/core.js (GROUPS) + data/catalog.js.
   Прогресс по главам на макете: пример. Шаг урока «Сайдчейн» берётся из памяти браузера, если урок уже открывали. */
(function () {
'use strict';
const D = window.D, e = D.esc;

const plural = (n, f) => {
  const a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? f[0] : a >= 2 && a <= 4 && (b < 12 || b > 14) ? f[1] : f[2]}`;
};
const LESSONS = ['урок', 'урока', 'уроков'];
const DEVICES = ['устройство', 'устройства', 'устройств'];

/* Урок, на котором остановился (макет урока kurs-kick-bass.html) */
const LESSON = {
  key: 'lesson-sidechain', title: 'Подружи кик и бас: сайдчейн', href: 'kurs-kick-bass.html',
  where: 'Глава 3 · Звук и сведение · модуль «Кик и бас не спорят» · урок 1 из 3',
  steps: ['Зачем', 'Послушай', 'Сделай в Live', 'Как у профи', 'Проверь себя'],
  next: 'Кик и бас: держи низ чистым',
};
/* Первый урок курса: data/tut-start.js, id live-basics */
const FIRST = {
  title: 'Live за пять минут: где что',
  where: 'Глава 1 · Трек · урок 1 из 16',
  goal: 'Разобраться в двух главных окнах, двух видах дорожек и пяти клавишах, без которых дальше неудобно.',
};

/* Группы устройств из каталога (85 штук) */
function deviceGroups() {
  const groups = typeof GROUPS !== 'undefined' ? GROUPS : [];
  const cat = typeof CATALOG !== 'undefined' ? CATALOG : [];
  return groups.map(g => ({ id: g.id, t: g.name, n: cat.filter(d => d.group === g.id).length }));
}
/* Группы, где в макете уже есть уроки «крутишь и слышишь» */
const READY_LABS = {
  dyn: { href: 'kurs-compressor.html', why: 'Готовы в макете 3 урока: Compressor, Glue Compressor и Limiter, крутишь и слышишь.' },
  eq: { href: 'kurs-eq.html', why: 'Готовы в макете 2 урока: EQ Eight по партиям и споры частот, крутишь и видишь спектр.' },
  sat: { href: 'kurs-saturator.html', why: 'Готовы в макете 2 урока: Saturator (саб слышно на телефоне) и Drum Buss (барабаны плотнее), крутишь и слышишь.' },
};

/* 5 глав. done: пример прогресса для макета. now: модуль, где сейчас человек. */
function chapters() {
  const dev = deviceGroups();
  return [
    { id: 'track', n: 1, title: 'Трек', learn: 'Собрать трек от пустого проекта до готовой формы в своём жанре.', mods: [
      { t: 'С чего начать', why: 'Первый дроп с нуля: бас, барабаны, аккорды, плак, сведение.', n: 7, done: 7 },
      { t: 'Аранжировка', why: 'Как из петли на 8 тактов сделать трек: части, брейки, переходы.', n: 9, done: 4 },
      { t: 'Трек в твоём жанре', why: '9 жанров по шагам: что загрузить, какие ноты, как свести.', extra: '9 жанров' },
    ] },
    { id: 'notes', n: 2, title: 'Ноты', learn: 'Аккорды, мелодия и тональность без знания нот.', mods: [
      { t: 'Гармония и мелодия', why: 'Аккорды, лады и мелодии в режиме Scale, без теории.', n: 16, done: 6 },
      { t: 'Ноты по жанрам', why: 'Готовые партии на пиано-ролле: смотришь, слушаешь, переносишь в Live.', extra: 'примеры' },
    ] },
    { id: 'mix', n: 3, title: 'Звук и сведение', learn: 'Сделать партии и сложить их так, чтобы всё было слышно и качало.', mods: [
      { part: 'Звук: делаем партии' },
      { t: 'Ударные и грув', why: 'Кик, хэты и клэп, которые качают, а не просто стучат.', n: 19, done: 19, href: 'kurs-module.html?m=drums' },
      { t: 'Басы, лиды, пэды и эффекты', why: 'Свои звуки из встроенных синтезаторов Live.', n: 15, done: 6, href: 'kurs-module.html?m=sound' },
      { t: 'Те же партии в Serum 2', why: 'По желанию, если у тебя есть Serum 2.', n: 10, done: 0, href: 'kurs-module.html?m=serum' },
      { part: 'Сведение: складываем вместе' },
      { t: 'Громкость: кто громче, кто тише', why: 'С этого начинается любое сведение.', n: 1, done: 1, href: 'kurs-clip.html' },
      { t: 'Кик и бас не спорят', why: 'Низ без каши: удар кика слышно, бас качает.', n: 3, done: 0, now: true, href: LESSON.href },
      { t: 'Каждой партии свой этаж', why: 'Эквалайзер: убрать лишний низ у всех, кроме кика и баса.', n: 2, done: 0 },
      { t: 'Плотность и удар', why: 'Компрессия: ударные плотнее, но живые.', n: 2, done: 0 },
      { t: 'Пространство и ширина', why: 'Реверб и дилей на посылах, ширина без каши.', n: 4, done: 0, href: 'kurs-module.html?m=space' },
      { t: 'Мастер: громко и чисто', why: 'Последняя цепочка и громкость, как у релизов.', n: 1, done: 0 },
    ] },
    { id: 'plug', n: 4, title: 'Плагины', learn: 'Что делает каждая ручка: крутишь и слышишь, отдельно и в цепочке.', unit: DEVICES,
      mods: dev.map(g => ({ t: g.t, n: g.n, done: 0, href: (READY_LABS[g.id] || {}).href || '', why: (READY_LABS[g.id] || {}).why || '' })) },
    { id: 'ctrl', n: 5, title: 'MiniLab 3 и автоматизация', learn: 'Работать руками и быстрее: контроллер, автоматизация, привычки.', mods: [
      { t: 'MiniLab 3 в Live', why: 'Подключить, понять кнопки, разложить ручки под партии.', extra: '4 части' },
      { t: 'Автоматизация', why: 'Записать движение ручки, нарисовать и поправить линию.', extra: '4 части' },
      { t: 'Рабочий процесс', why: 'Шаблоны, клавиши, свои пресеты, как доделывать треки.', n: 8, done: 0 },
    ] },
  ];
}

const sum = (mods, k) => mods.reduce((s, m) => s + (m[k] || 0), 0);

function ring(frac, n, kind) {
  const r = 24, len = 2 * Math.PI * r, col = kind === 'done' ? 'var(--c-good)' : kind === 'none' ? 'var(--c-surface-3)' : 'var(--c-accent)';
  return `<div class="d-ring" aria-hidden="true"><svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="${r}" fill="none" stroke="var(--c-surface-3)" stroke-width="5"/>
    <circle cx="28" cy="28" r="${r}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(len * frac).toFixed(1)} ${len.toFixed(1)}"/></svg><span>${n}</span></div>`;
}

function chapState(c) {
  const total = sum(c.mods, 'n'), done = sum(c.mods, 'done');
  const unit = c.unit || LESSONS;
  if (c.mods.some(m => m.now)) return { kind: 'now', total, done, word: 'сейчас здесь', line: `пройдено ${done} из ${plural(total, unit)}` };
  if (total && done >= total) return { kind: 'done', total, done, word: '✓ пройдено', line: plural(total, unit) };
  if (done > 0) return { kind: 'part', total, done, word: 'начато', line: `пройдено ${done} из ${plural(total, unit)}` };
  const allCounted = c.mods.every(m => m.part || m.n);
  return { kind: 'none', total, done, word: 'не начато', line: allCounted ? plural(total, unit) : plural(c.mods.filter(m => !m.part).length, ['модуль', 'модуля', 'модулей']) };
}

function modRow(m, unit) {
  if (m.part) return `<div class="d-mod-part d-eyebrow">${e(m.part)}</div>`;
  const kind = m.now ? 'now' : m.n && m.done >= m.n ? 'done' : '';
  const right = m.now ? 'сейчас: урок 1' : m.extra ? m.extra : kind === 'done' ? `✓ ${plural(m.n, unit)}` : m.done ? `${m.done} из ${m.n}` : plural(m.n, unit);
  const tag = m.href ? 'a' : 'div';
  return `<${tag} class="d-mod ${kind}"${m.href ? ` href="${e(m.href)}"` : ''}><span class="d-tick">${kind === 'done' ? '✓' : kind === 'now' ? '●' : ''}</span>
    <span><b>${e(m.t)}</b>${m.why ? `<small>${e(m.why)}</small>` : ''}</span><em>${e(right)}</em></${tag}>`;
}

function chapBox(c, open) {
  const s = chapState(c), frac = s.total ? s.done / s.total : 0;
  const ringKind = s.kind === 'done' ? 'done' : s.kind === 'none' ? 'none' : 'go';
  return `<div class="d-chap-box" id="ch-${e(c.id)}">
    <button class="d-chap ${s.kind === 'now' ? 'now' : ''} ${open ? 'open' : ''}" aria-expanded="${open}" aria-controls="mods-${e(c.id)}">
      ${ring(frac, c.n, ringKind)}
      <span><span class="d-xs">Глава ${c.n}</span><h3>${e(c.title)}</h3><p>${e(c.learn)}</p></span>
      <span class="d-chap-meta"><span class="d-state ${s.kind === 'now' ? 'now' : s.kind === 'done' ? 'done' : ''}">${e(s.word)}</span>${e(s.line)}
        <span class="d-chap-chev" aria-hidden="true">▾</span></span>
    </button>
    <div class="d-mods" id="mods-${e(c.id)}" ${open ? '' : 'hidden'}>${c.mods.map(m => modRow(m, c.unit || LESSONS)).join('')}</div>
  </div>`;
}

function contCard(fresh) {
  if (fresh) {
    return `<aside class="d-cont" aria-label="Где начать">
      <div class="d-eyebrow">Впервые здесь? Начни отсюда</div>
      <h2>${e(FIRST.title)}</h2>
      <p class="d-xs">${e(FIRST.where)}</p>
      <p class="d-cont-goal">${e(FIRST.goal)}</p>
      <a class="d-btn d-btn--main" href="#ch-track">Начать урок 1 →</a>
      <div class="d-cont-next">Уже знаешь основы? Открой любую главу ниже: порядок рекомендованный, но не обязательный.</div>
    </aside>`;
  }
  const st = D.store.get(LESSON.key, null) || { cur: 2, done: [0, 1] };
  const done = new Set(st.done || []), cur = Math.min(Math.max(+st.cur || 0, 0), LESSON.steps.length - 1);
  const segs = LESSON.steps.map((t, i) => `<span class="${done.has(i) ? 'done' : i === cur ? 'now' : ''}" title="${e(t)}"></span>`).join('');
  return `<aside class="d-cont" aria-label="Продолжить">
    <div class="d-eyebrow">Продолжить с места, где остановился</div>
    <h2>${e(LESSON.title)}</h2>
    <p class="d-xs">${e(LESSON.where)}</p>
    <div class="d-cont-steps" aria-hidden="true">${segs}</div>
    <p class="d-cont-goal">Шаг ${cur + 1} из ${LESSON.steps.length}: <b>${e(LESSON.steps[cur])}</b></p>
    <a class="d-btn d-btn--main" href="${e(LESSON.href)}#s${cur + 1}">Продолжить урок →</a>
    <div class="d-cont-next">Потом: урок 2 «${e(LESSON.next)}»</div>
  </aside>`;
}

const HOWTO = [
  ['Зачем', 'Какую проблему решаем. Картинка вместо лекции.'],
  ['Послушай', 'Было и стало одной кнопкой. Сначала слышишь разницу.'],
  ['Сделай в Live', 'Шаги с галочками. После каждого: что увидишь на экране.'],
  ['Как у профи', 'Цифры из 545 проектов и приёмы, которые работают.'],
  ['Проверь себя', 'Почини мини-трек или ответь на вопрос.'],
];

function refCards() {
  const g = deviceGroups();
  return `<div class="d-ref-grid">
    <a class="d-ref" href="devices.html"><span class="d-ref-ico">${D.glyph('plug')}</span><h3>Все 85 устройств</h3>
      <span class="d-search">⌕ Найти: Compressor, EQ Eight…</span>
      <ul>${g.slice(0, 4).map(x => `<li>${e(x.t)}: ${x.n}</li>`).join('')}<li>и ещё ${g.length - 4} групп</li></ul></a>
    <a class="d-ref" href="midi.html#play"><span class="d-ref-ico">${D.glyph('notes')}</span><h3>Быстрые ответы</h3>
      <p>Короткий вопрос, ответ за минуту.</p>
      <ul><li>Какие клавиши жать в моей тональности?</li><li>Подойдёт ли луп из пака?</li><li>Как сменить тональность трека?</li><li>Сведутся ли два трека?</li></ul></a>
    <div class="d-ref"><span class="d-ref-ico">${D.glyph('ref')}</span><h3>Словарь простыми словами</h3>
      <p>Нажми на слово, чтобы увидеть объяснение.</p>
      <ul><li>${D.term('sidechain', 'Сайдчейн')}</li><li>${D.term('threshold', 'Threshold')}</li><li>${D.term('lowcut', 'Low Cut')}</li><li>${D.term('clip', 'CLIP')}</li></ul></div>
    <a class="d-ref" href="kurs-kick-bass.html#s5"><span class="d-ref-ico">${D.glyph('mix')}</span><h3>Лаборатория: мини-трек</h3>
      <p>8 партий, карта частот и лампа CLIP. Почини кашу в низу сам и услышь, как стало.</p></a>
  </div>`;
}

function genrePicker() {
  const list = typeof STYLES !== 'undefined' ? Object.values(STYLES).map(s => s.name) : [];
  return `<div class="d-pop d-genre-pop" role="dialog" aria-label="Выбери жанр" hidden><b>Твой жанр</b>
    <p class="d-xs" style="margin:4px 0 10px">Темп, примеры и стартовые значения в уроках подстроятся под него.</p>
    <div class="d-genres">${list.map(n => `<button class="d-pill" data-genre="${e(n)}">${e(n)}</button>`).join('')}</div></div>`;
}

function render(host) {
  const fresh = D.store.get('home-fresh', false) || /[?&]new=1/.test(location.search);
  const genre = D.store.get('genre', 'Deep House');
  const chs = chapters();
  host.innerHTML = `<div class="d-wrap">
    <div class="d-mock"><span>Макет главной:</span>
      <div class="d-seg" role="group" aria-label="Состояние главной"><button data-fresh="0" class="${fresh ? '' : 'on'}">Уже учусь</button><button data-fresh="1" class="${fresh ? 'on' : ''}">Первый раз</button></div></div>
    <section class="d-hero">
      <div>
        <div class="d-eyebrow">Курс по Ableton Live 12 для начинающих</div>
        <h1>Делаем треки в Live&nbsp;12. <em>Сначала покажем, потом сделаешь сам.</em></h1>
        <p class="d-lead">5 глав, короткие уроки по 5 шагов. В каждом уроке есть звук и картинка: слышишь разницу, видишь, что поменялось, и повторяешь в своём Live.</p>
        <div class="d-hero-row">
          <button class="d-pill d-genre-btn" aria-haspopup="dialog">Твой жанр: <b>${e(genre)}</b> · сменить</button>
          <span class="d-pill d-hide-phone">Прогресс хранится в этом браузере</span>
        </div>
        ${genrePicker()}
      </div>
      ${contCard(fresh)}
    </section>

    <section class="d-sec" aria-labelledby="howH">
      <div class="d-sec-h"><div><div class="d-eyebrow">Как устроен урок</div><h2 id="howH">5 шагов, один экран за раз</h2></div>
        <p>Каждый шаг отмечается галочкой. Ушёл на середине: курс помнит шаг и вернёт тебя туда.</p></div>
      <div class="d-howto">${HOWTO.map(([t, p], i) => `<div><i>${i + 1}</i><b>${e(t)}</b><p>${e(p)}</p></div>`).join('')}</div>
    </section>

    <section class="d-sec" aria-labelledby="pathH">
      <div class="d-sec-h"><div><div class="d-eyebrow">Твой путь</div><h2 id="pathH">5 глав курса</h2></div>
        <p>Порядок рекомендованный, но не обязательный. Нажми на главу, чтобы увидеть модули. <span class="d-demo">Прогресс на макете: пример.</span></p></div>
      <div class="d-path">${chs.map(c => chapBox(c, c.id === 'mix')).join('')}</div>
    </section>

    <section class="d-sec" id="ref" aria-labelledby="refH">
      <div class="d-sec-h"><div><div class="d-eyebrow">Справочник</div><h2 id="refH">Когда нужно быстро</h2></div>
        <p>Не урок, а шпаргалка: найти устройство, получить ответ, вспомнить слово. Кнопка «Справочник» есть в шапке на каждой странице.</p></div>
      ${refCards()}
    </section>
  </div>`;
  bind(host);
}

function toggle(box, open) {
  const btn = box.querySelector('.d-chap'), mods = box.querySelector('.d-mods');
  btn.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); mods.hidden = !open;
}

function bind(host) {
  D.bindTerms(host);
  host.querySelectorAll('.d-chap').forEach(b => b.addEventListener('click', () => toggle(b.parentElement, b.getAttribute('aria-expanded') !== 'true')));
  host.querySelectorAll('[data-fresh]').forEach(b => b.addEventListener('click', () => {
    D.store.set('home-fresh', b.dataset.fresh === '1');
    if (/[?&]new=1/.test(location.search)) history.replaceState(null, '', location.pathname);
    render(host);
  }));
  const pop = host.querySelector('.d-genre-pop'), gb = host.querySelector('.d-genre-btn');
  gb.addEventListener('click', ev => { ev.stopPropagation(); pop.hidden = !pop.hidden; gb.setAttribute('aria-expanded', String(!pop.hidden)); });
  pop.addEventListener('click', ev => ev.stopPropagation());
  pop.querySelectorAll('[data-genre]').forEach(b => b.addEventListener('click', () => { D.store.set('genre', b.dataset.genre); render(host); }));
}
/* клик мимо окна жанров закрывает его (один обработчик на страницу) */
document.addEventListener('click', () => { const p = document.querySelector('.d-genre-pop'); if (p) p.hidden = true; });

function openFromHash(host) {
  const m = /^#ch-(\w+)/.exec(location.hash);
  if (!m) return;
  const box = host.querySelector('#ch-' + m[1]);
  if (!box) return;
  toggle(box, true);
  box.scrollIntoView({ block: 'start' });
}

D.header(null);
const host = document.getElementById('home');
render(host);
D.footer();
openFromHash(host);
addEventListener('hashchange', () => openFromHash(host));
})();
