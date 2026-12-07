/* Полная инструкция устройства на его странице (формат утвердил Артём 07.12.2026).
   Данные: data/guides/<id>.js (registerGuide), список устройств с инструкцией: data/guides/ready.js (window.GUIDES_READY).
   Тестовая страница до загрузки задаёт window.GUIDES_BASE (рабочая папка) и window.GUIDES_MARK = true:
   тогда видны метка «Новое» и блок «Ошибка в гиде» (поле fixes), на сайте их нет.
   Блок встаёт сразу под шапкой устройства (.dhero). Оглавление: кнопки с прокруткой, а не ссылки «#…»:
   адрес после # занят роутером сайта (#d-<id>/<партия>/<стиль>). */
(function () {
'use strict';
const esc = window.Widgets.esc;
const BASE = window.GUIDES_BASE || 'data/guides/';
const MARK = !!window.GUIDES_MARK;
const G = {};
const loading = {};
window.registerGuide = g => { G[g.id] = g; };

function load(id) {
  if (G[id]) return Promise.resolve(G[id]);
  if (loading[id]) return loading[id];
  loading[id] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${BASE}${id}.js`;
    s.onload = () => (G[id] ? resolve(G[id]) : reject(new Error('Файл инструкции пустой')));
    s.onerror = () => { delete loading[id]; s.remove(); reject(new Error('Не удалось загрузить инструкцию')); };
    document.head.appendChild(s);
  });
  return loading[id];
}

const p = (cls, label, text) => (text ? `<p class="${cls}"><b>${esc(label)}</b> ${esc(text)}</p>` : '');

function flow(g) {
  return `<div class="mg-flow">${g.flow.map(([t, s], i) => `${i ? '<span class="mg-arr" aria-hidden="true">→</span>' : ''}<div class="mg-node"><b>${esc(t)}</b><small>${esc(s)}</small></div>`).join('')}</div>`;
}
function types(g) {
  const T = g.types, dirs = T.head.slice(1);
  const cells = T.rows.flatMap(([row, ...cols]) => cols.map(([t, s], k) => `<div class="mg-type">
    <small>${esc(row)} · ${esc(dirs[k].toLowerCase())}</small><b>${esc(t)}</b><p>${esc(s)}</p></div>`));
  return `<div class="mg-types">${cells.join('')}</div><p class="mg-note">${esc(T.note)}</p>`;
}
function control(c) {
  const turn = c.less || c.more ? `<div class="mg-turn"><b>Покрутишь: что будет</b>
    ${c.less ? `<p><span aria-hidden="true">◀</span>${esc(c.less)}</p>` : ''}${c.more ? `<p><span aria-hidden="true">▶</span>${esc(c.more)}</p>` : ''}</div>` : '';
  return `<article class="mg-c">
    <header><b>${esc(c.n)}</b>${c.range ? `<span>${esc(c.range)}</span>` : ''}</header>
    ${c.where ? `<p class="mg-where">Где: ${esc(c.where)}</p>` : ''}
    ${p('mg-does', 'За что отвечает.', c.does)}${turn}${p('mg-link', 'Связано:', c.link)}
    ${c.err ? `<p class="mg-cerr"><b>Ошибка.</b> ${esc(c.err)}</p>` : ''}</article>`;
}
function mistake(m, i) {
  return `<article class="mg-m"><p class="mg-dont"><span aria-hidden="true">✕</span> <b>Не делай:</b> ${esc(m.dont)}</p>
    ${p('', 'Будет:', m.then)}${p('', 'Как услышать:', m.hear)}<p class="mg-fix"><span aria-hidden="true">✓</span> <b>Исправь:</b> ${esc(m.fix)}</p></article>`;
}
function chain(g) {
  return g.chain.map(c => `<div class="mg-ch"><b class="mg-chw">${esc(c.where)}</b>
    <div class="mg-chl">${c.line.split(' → ').map(x => `<span>${esc(x)}</span>`).join('<i aria-hidden="true">→</i>')}</div>
    ${p('', 'Почему так:', c.why)}${c.swap ? `<p class="mg-swap"><b>Если поменять порядок:</b> ${esc(c.swap)}</p>` : ''}</div>`).join('')
    + (g.pro ? `<p class="mg-pro"><b>У профи.</b> ${esc(g.pro)}</p>` : '');
}
function fixes(g) {
  if (!MARK || !g.fixes || !g.fixes.length) return '';
  return `<div class="mg-block mg-fixes" id="mg-fixes"><h3>Ошибка в гиде: предлагаю исправить</h3>
    <p class="mg-note">Нашёл, пока писал инструкцию. В рабочей копии уже исправлено (панель с ручками выше и ниже показывает исправленное), на сайте пока старое. Меняю на сайте только после твоего ответа.</p>
    <div class="mg-fx">${g.fixes.map(f => `<div class="mg-f"><p><b>Было:</b> ${esc(f.was)}</p><p><b>Стало:</b> ${esc(f.now)}</p><p class="mg-why"><b>Почему:</b> ${esc(f.why)}</p></div>`).join('')}</div></div>`;
}

function markup(g, name) {
  const toc = [['mg-idea', 'Как устроен'], ['mg-types', 'Четыре вида обработки'], ['mg-ctl', `Каждая ручка (${g.controls.length})`],
    ['mg-err', `Ошибки (${g.mistakes.length})`], ['mg-order', 'Порядок настройки'], ['mg-chain', 'Место в цепочке'], ['@picker', 'Настройки под партию и стиль']]
    .concat(MARK && g.fixes && g.fixes.length ? [['mg-fixes', 'Ошибка в гиде']] : []);
  return `<section class="mg" id="mg" aria-labelledby="mgH">
    ${MARK ? '<div class="mg-new">Новое: полная инструкция, на проверке</div>' : ''}
    <div class="sec-h"><div><h2 id="mgH">Полная инструкция: ${esc(name)}</h2><p>Каждая ручка, что будет, если крутить, ошибки, порядок настройки и место в цепочке. По мануалу Live 12 и заводским пресетам.</p></div></div>
    <div class="mg-toc">${toc.map(([id, t]) => `<button type="button" data-go="${esc(id)}">${esc(t)}</button>`).join('')}</div>
    <div class="mg-block" id="mg-idea"><h3>1. Как устроен</h3><p class="mg-lead">${esc(g.idea)}</p>${flow(g)}</div>
    <div class="mg-block" id="mg-types"><h3>2. Четыре вида обработки</h3>${types(g)}</div>
    <div class="mg-block" id="mg-ctl"><h3>3. Каждая ручка</h3><div class="mg-ctls">${g.controls.map(control).join('')}</div></div>
    <div class="mg-block" id="mg-err"><h3>4. Ошибки: не делай так</h3><div class="mg-ms">${g.mistakes.map(mistake).join('')}</div></div>
    <div class="mg-block" id="mg-order"><h3>5. Порядок настройки</h3><ol class="mg-steps">${g.order.map(s => `<li><b>${esc(s.do)}</b><span>Увидишь: ${esc(s.see)}</span></li>`).join('')}</ol></div>
    <div class="mg-block" id="mg-chain"><h3>6. Место в цепочке</h3>${chain(g)}</div>
    ${fixes(g)}
    ${g.src ? `<p class="src">Источники инструкции: ${g.src.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ')}</p>` : ''}
  </section>`;
}

function bind(sec, app) {
  sec.querySelector('.mg-toc').addEventListener('click', ev => {
    const b = ev.target.closest('[data-go]'); if (!b) return;
    const el = b.dataset.go === '@picker' ? app.querySelector('.picker') : sec.querySelector('#' + b.dataset.go);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function mount(app) {
  const id = app.dataset.dev, hero = app.querySelector('.dhero');
  if (!id || !hero || !(window.GUIDES_READY || []).includes(id) || app.querySelector('#mg')) return;
  load(id).then(g => {
    if (app.dataset.dev !== id || app.querySelector('#mg')) return;
    const name = (hero.querySelector('h1') || {}).textContent || id;
    hero.insertAdjacentHTML('afterend', markup(g, name));
    bind(app.querySelector('#mg'), app);
  }).catch(err => {
    hero.insertAdjacentHTML('afterend', `<div class="empty" id="mg"><span class="big">⚠️</span>${esc(err.message)}. Обнови страницу.</div>`);
  });
}

const app = document.getElementById('app');
if (app) new MutationObserver(() => mount(app)).observe(app, { childList: true });
window.DeviceGuide = { load, markup, G };
})();
