/* Новый дизайн (макет): общие части всех страниц. Шапка с 5 главами, меню на телефоне, словарь терминов, память.
   Всё, что попадает в innerHTML, проходит через D.esc. */
(function () {
'use strict';
const D = window.D = window.D || {};

D.esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
D.$ = (s, el = document) => el.querySelector(s);
D.$$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Память: прогресс и жанр. Если браузер не даёт хранить, работаем без памяти. */
D.store = {
  get(key, def) { try { const v = JSON.parse(localStorage.getItem('dz-' + key)); return v ?? def; } catch { return def; } },
  set(key, val) { try { localStorage.setItem('dz-' + key, JSON.stringify(val)); } catch { /* без памяти */ } },
};

const GLYPH = {
  track: '<path d="M3 7h6v4H3zM11 7h10v4H11zM3 13h10v4H3zM15 13h6v4h-6z"/>',
  notes: '<path d="M3 5h18v14H3zM8 5v9M13 5v9M18 5v9"/>',
  mix: '<path d="M6 4v16M12 4v16M18 4v16"/><path d="M4 14h4M10 8h4M16 12h4"/>',
  plug: '<circle cx="12" cy="12" r="8"/><path d="M12 12l4-4"/>',
  ctrl: '<path d="M3 6h18v12H3z"/><path d="M7 14h2M11 14h2M15 14h2M7 10h.01M12 10h.01M17 10h.01"/>',
  ref: '<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11"/>',
};
D.glyph = (id, size = 20) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPH[id] || ''}</svg>`;
D.icon = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z" fill="currentColor"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>',
};

/* 5 глав курса (решение Артёма) + справочник отдельно */
D.CHAPTERS = [
  { id: 'track', n: 1, title: 'Трек', href: 'kurs.html#ch-track' },
  { id: 'notes', n: 2, title: 'Ноты', href: 'kurs.html#ch-notes' },
  { id: 'mix', n: 3, title: 'Звук и сведение', href: 'kurs-mix.html' },
  { id: 'plug', n: 4, title: 'Плагины', href: 'kurs-compressor.html' },
  { id: 'ctrl', n: 5, title: 'MiniLab 3 и автоматизация', href: 'kurs.html#ch-ctrl' },
];

/* диапазоны «3…6 dB» и «20 ms» не рвутся на две строки: склейка вокруг «…» и неразрывный пробел перед единицей */
const RANGE = /(\d)[ \u00a0]?…[ \u00a0]?(\d)/g, UNIT = /(\d) (dB|ms|Hz|kHz|BPM|%)/g;
D.glue = function (root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const v = n.nodeValue, g = v.replace(RANGE, '$1\u2060…\u2060$2').replace(UNIT, '$1\u00a0$2');
    if (g !== v) n.nodeValue = g;
  }
};

D.header = function (active) {
  const e = D.esc;
  const links = D.CHAPTERS.map(c => `<a href="${e(c.href)}" class="${c.id === active ? 'on' : ''}"><b>${c.n}</b>${e(c.title)}</a>`).join('');
  const sheet = D.CHAPTERS.map(c => `<a class="d-ch ${c.id === active ? 'on' : ''}" href="${e(c.href)}">${D.glyph(c.id)}<span><span class="d-xs">Глава ${c.n}</span><br><b>${e(c.title)}</b></span></a>`).join('');
  const top = document.createElement('header');
  top.className = 'd-top';
  top.innerHTML = `<div class="d-wrap">
    <a class="d-logo" href="kurs.html"><i></i>Live 12 · Курс <span class="d-tag">макет</span></a>
    <nav class="d-nav" aria-label="Главы курса">${links}</nav>
    <a class="d-ref-btn" href="kurs.html#ref">${D.glyph('ref', 18)}Справочник</a>
    <button class="d-menu-btn" aria-expanded="false" aria-controls="dDrawer">${D.glyph('track', 18)}Главы</button>
  </div>`;
  const drawer = document.createElement('div');
  drawer.className = 'd-drawer'; drawer.id = 'dDrawer';
  drawer.innerHTML = `<div class="d-scrim"></div><div class="d-sheet" role="dialog" aria-label="Главы курса">
    <button class="d-close" aria-label="Закрыть">×</button><h2>Главы курса</h2>${sheet}
    <hr style="border:0;border-top:1px solid var(--c-line);margin:16px 0">
    <a class="d-ch" href="kurs.html#ref">${D.glyph('ref')}<span><span class="d-xs">Когда нужно быстро</span><br><b>Справочник</b></span></a></div>`;
  document.body.prepend(drawer);
  document.body.prepend(top);
  const btn = D.$('.d-menu-btn', top);
  const toggle = open => { drawer.classList.toggle('open', open); btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', () => toggle(true));
  drawer.addEventListener('click', ev => { if (ev.target.closest('.d-scrim,.d-close,a')) toggle(false); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') toggle(false); });
};

/* Словарь простыми словами: термин в тексте подчёркнут пунктиром, нажал — объяснение. */
D.WORDS = {
  sidechain: ['Сайдчейн', 'Компрессор слушает одну дорожку (обычно кик), а делает тише другую (бас). Бас на мгновение уступает удару.'],
  threshold: ['Threshold (порог)', 'Громкость, выше которой компрессор начинает сжимать. Ниже порог, сильнее сжатие.'],
  ratio: ['Ratio (степень сжатия)', 'Во сколько раз сжимается то, что выше порога. При 3 : 1 рост на 3 dB на входе даёт 1 dB на выходе.'],
  attack: ['Attack (атака)', 'Как быстро компрессор включается. Медленная атака пропускает удар, быстрая срезает его.'],
  release: ['Release (отпускание)', 'Как быстро компрессор перестаёт сжимать. Слишком долго: следующий удар уже прижат.'],
  gr: ['GR (сколько срезано)', 'Сколько dB компрессор срезал прямо сейчас. В Live это индикатор на самом устройстве.'],
  db: ['dB (децибел)', 'Единица громкости. Разницу в 1 dB почти не слышно, 6 dB слышно сразу.'],
  hz: ['Hz (герц)', 'Высота звука. 50 Hz: самый низ, его больше чувствуешь телом. 5000 Hz: щелчки и яркость.'],
  lowcut: ['Low Cut (срез низа)', 'Фильтр убирает всё ниже выбранной частоты. Пэдам и лидам низ не нужен, он мешает басу.'],
  clip: ['CLIP (перегруз)', 'Звук упёрся в 0 dB на мастере. Верхушки волны срезаются, слышен треск.'],
  makeup: ['Makeup', 'Кнопка в Compressor: после сжатия сама возвращает громкость. При внешнем сайдчейне не работает.'],
  out: ['Out', 'Ручка громкости на выходе Compressor.'],
  glue: ['Glue Compressor', 'Компрессор для группы и мастера. Мягко склеивает звуки в одно целое.'],
  limiter: ['Limiter', 'Не пускает звук выше потолка. Ставят последним на мастер.'],
  master: ['Мастер (Main)', 'Последняя дорожка, куда сходятся все партии. То, что на ней, слышит слушатель.'],
  group: ['Группа', 'Несколько дорожек в одной папке: выдели их и нажми Cmd+G. Устройство на группе обрабатывает их все вместе.'],
  range: ['Range', 'Ручка Glue: сколько dB он может срезать максимум. 0 dB: не сжимает совсем. Обычно стоит −70 dB, как у железа.'],
  drywet: ['Dry/Wet', 'Смесь исходного (Dry) и обработанного (Wet) звука. 100 %: слышно только обработанное, 0 %: устройство как выключено.'],
  softclip: ['Soft Clip', 'Переключатель Glue: мягко срезает самые громкие пики, но окрашивает звук. Выход Glue не выше −0.5 dB (мануал).'],
  output: ['Output', 'Громкость на выходе устройства. У Saturator ей возвращают громкость после Drive. У Limiter с включённым Maximize это потолок на выходе: для стримингов −1 dB.'],
  ceiling: ['Ceiling (потолок)', 'Выше этого уровня Limiter звук не выпустит.'],
  maximize: ['Maximize', 'Кнопка Limiter: Ceiling становится Threshold, Input Gain становится Output. Опускаешь Threshold: трек громче.'],
  lookahead: ['Lookahead', 'Насколько заранее Limiter видит пик: 1.5, 3 или 6 ms. Короче: громче, но бас может искажаться (мануал).'],
  eqeight: ['EQ Eight', 'Эквалайзер Live: восемь полос. Убирает или поднимает частоты: срез низа, вырез гула, срез верха.'],
  lcfreq: ['Low Cut', 'Срез низа: всё ниже этой частоты EQ убирает. Ещё его называют high-pass.'],
  lctype: ['Крутизна среза', '48 dB/oct режет круто: ниже частоты почти ничего. 12 dB/oct мягче: низ уходит плавно.'],
  pkfreq: ['Peak Freq', 'Где стоит колокол Peak: какую частоту убрать или поднять.'],
  pkgain: ['Peak Gain', 'Насколько убрать (минус) или поднять (плюс) полосу вокруг частоты колокола.'],
  pkq: ['Peak Q', 'Ширина колокола. Большой Q: узкий, задевает один тон. Маленький: широкий и плавный.'],
  hcfreq: ['High Cut', 'Срез верха: всё выше этой частоты EQ убирает. Звук темнее и дальше. Ещё его называют low-pass.'],
  intrack: ['В треке', 'Партия звучит вместе с остальным мини-треком. Так слышно, кому она мешает и кому освобождает место.'],
  mask: ['Спор частот (маскировка)', 'Две партии звучат на одних частотах, и громкая закрывает тихую: тихую хуже слышно, хотя фейдер поднят.'],
  spectrum: ['Спектр', 'Картинка, где по горизонтали частоты от низа к верху, а по высоте громкость. В Live его показывают EQ Eight и Spectrum.'],
  mud: ['Гул (муть)', 'Полоса около 250…500 Hz. Когда её много у нескольких партий, микс звучит глухо и «в коробке».'],
  saturator: ['Saturator', 'Сатуратор Live: гнёт форму волны и добавляет обертоны. Тепло и плотность, а если много, то грязь.'],
  drive: ['Drive', 'Усиление на входе Saturator. Чем больше, тем глубже звук заходит в изгиб кривой и тем больше обертонов.'],
  type: ['Curve Type (кривая)', 'Форма кривой Saturator: как он гнёт волну. Soft Sine мягко, Analog Clip плотно, Digital Clip жёстко.'],
  harmonics: ['Обертоны', 'Новые частоты выше основного тона. Их добавляет сатурация. Благодаря им низ слышно там, где самого низа нет.'],
  phone: ['На телефоне', 'Телефон и ноутбук почти не играют самый низ. Цифра: насколько тише партия на телефоне, чем полный звук без Saturator. Ближе к 0: лучше слышно.'],
  density: ['Плотность', 'Насколько пики стали ниже средней громкости. Сатурация сглаживает пики: звук плотнее и на той же громкости кажется весомее. 0 dB: как было.'],
  drumbuss: ['Drum Buss', 'Комбайн Live для группы барабанов: компрессор, искажение, хруст верха, атака и «бум» низа в одном устройстве.'],
  dbdrive: ['Drive (Drum Buss)', 'Насколько сильно подать звук в искажение. Больше: плотнее, громче и грязнее.'],
  dbtype: ['Distortion', 'Тип искажения Drum Buss. Soft: плавный изгиб, Medium: ограничивает пики, Hard: клиппинг с подъёмом баса (мануал).'],
  crunch: ['Crunch', 'Хруст на средне-высоких частотах: клэп и хэты ярче. Много: шипит.'],
  damp: ['Damp', 'Срез верха после искажения: убирает резкость. Низко: глухо.'],
  transients: ['Transients', 'Атака выше 100 Hz. Плюс: удар и хвост сильнее. Минус: удар сильнее, хвост короче, меньше комнаты (мануал).'],
  boom: ['Boom', 'Резонанс на низу: добавляет «бум» на ноте Freq. Много: гул спорит с басом.'],
  dbcomp: ['Comp (Drum Buss)', 'Компрессор до искажения: быстрая атака, средний релиз, умеренный Ratio и много makeup (мануал). Склеивает группу.'],
  headroom: ['Запас (headroom)', 'Сколько dB от самого громкого места мастера до 0 dB. Гид: перед Limiter пик около −6 dB, это 6 dB запаса.'],
  allparts: ['Все фейдеры партий', 'Все фейдеры сразу. В Live выдели дорожки (щёлкни первую и с Shift последнюю) и двигай фейдер одной: остальные сдвинутся, разница сохранится (мануал).'],
  mfader: ['Мастер-фейдер', 'Громкость дорожки Main на выходе. Устройства мастера (Limiter, Glue) стоят до него: им приходит звук до мастер-фейдера (мануал).'],
  float: ['Красное на дорожке', 'Внутри Live звук считается в 32 битах: дорожки могут уходить в красное без искажений. Срезается только выше 0 dB на мастере, на выходе звуковой карты и при экспорте (мануал).'],
  truepeak: ['True Peak', 'Режим Limiter: не пускает пики между сэмплами. Нужен для стримингов вместе с запасом −1 dB.'],
};
D.term = (id, text) => `<button type="button" class="d-term" data-t="${D.esc(id)}">${D.esc(text || D.WORDS[id]?.[0] || id)}</button>`;

let pop = null;
function closePop() { if (pop) { pop.remove(); pop = null; } }
D.bindTerms = function (root = document) {
  root.addEventListener('click', ev => {
    const b = ev.target.closest('.d-term');
    if (!b) { if (!ev.target.closest('.d-pop')) closePop(); return; }
    const w = D.WORDS[b.dataset.t];
    if (!w) return;
    closePop();
    pop = document.createElement('div');
    pop.className = 'd-pop'; pop.setAttribute('role', 'tooltip');
    pop.innerHTML = `<b>${D.esc(w[0])}</b>${D.esc(w[1])}`;
    document.body.appendChild(pop);
    const r = b.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.left + scrollX, scrollX + innerWidth - pop.offsetWidth - 8));
    pop.style.left = left + 'px';
    pop.style.top = (r.bottom + scrollY + 8) + 'px';
  });
};

D.footer = function () {
  const f = document.createElement('footer');
  f.className = 'd-wrap d-foot';
  f.innerHTML = 'Макет нового дизайна для проверки. Звук и картинки в виджетах сделаны в браузере и показывают принцип: точные цифры смотри в Live. Названия ручек и диапазоны: мануал Live 12. Сайт не связан с Ableton AG.';
  document.body.appendChild(f);
};
})();
