/* Новый дизайн (макет): старые уроки «Туториалов» (data/tut-*.js) в новой оболочке. Текст уроков не меняется:
   берётся как есть, с подстановками под жанр ({bpm}, {style}, {ms:x}) и правками byStyle — так же, как на tutorials.html.
   Модули главы 3: какая вкладка уроков в каком модуле. Жанр общий с «Туториалами» (sessionStorage tut-style).
   Подключать после data/core.js, data/tutorials.js, data/tut-*.js и ui.js. */
(function () {
'use strict';
const D = window.D;
const STORE = 'tut-style';
/* js/tutorials/groove.js берёт помощники из window.Tabs (js/tabs.js); здесь только они, без вкладок */
window.Tabs = window.Tabs || { esc: D.esc, $: (s, el = document) => el.querySelector(s), $$: (s, el = document) => [...el.querySelectorAll(s)] };
/* оболочка урока при смене шага зовёт D.snd.stop(): глушим и плееры уроков (грув, посылы), не только мини-трек */
const snd0 = D.snd;
D.snd = Object.assign({}, snd0, { stop() {
  if (snd0) snd0.stop();
  if (window.TutGroove) window.TutGroove.stopAll();
  if (D.sendLab) D.sendLab.stop();
} });

/* модули главы 3 со старыми уроками; названия и «зачем» — как на главной и на странице главы */
const MODS = {
  drums: { tab: 'drums', t: 'Ударные и грув', why: 'Кик, хэты и клэп, которые качают, а не просто стучат.' },
  sound: { tab: 'sound', t: 'Басы, лиды, пэды и эффекты', why: 'Свои звуки из встроенных синтезаторов Live.' },
  serum: { tab: 'serum', t: 'Те же партии в Serum 2', why: 'По желанию, если у тебя есть Serum 2.' },
  space: { tab: 'mix', t: 'Пространство и ширина', why: 'Реверб и дилей на посылах, ширина без каши.', ids: ['sends', 'delay-air', 'width', 'split-bands'],
    restT: 'Ещё уроки сведения из старой вкладки', restWhy: 'Эти приёмы частично есть в новых уроках главы. Здесь они целиком, как были.' },
};

function load() {
  try { const s = sessionStorage.getItem(STORE); return s && TUT_STYLE[s] ? s : ''; } catch { return ''; }
}
const state = { style: load() || 'house' };
const st = () => TUT_STYLE[state.style];
const ctx = () => ({ style: state.style, bpm: st().bpm, swing: st().swing, kick: st().kick });
/* числа в тексте под темп жанра — как в js/tutorials/page.js */
const tx = s => String(s ?? '').replace(/\{bpm\}/g, st().bpm).replace(/\{style\}/g, STYLES[state.style].name)
  .replace(/\{ms:([\d.]+)\}/g, (_, k) => Math.round(+k * 60000 / st().bpm));
function setStyle(id) {
  if (!TUT_STYLE[id]) return;
  state.style = id;
  try { sessionStorage.setItem(STORE, id); } catch { /* приватный режим: выбор не запомнится */ }
}
/* урок с правками под стиль: ключи byStyle — один или несколько стилей через пробел */
function resolve(t) {
  const key = Object.keys(t.byStyle || {}).find(k => k.split(' ').includes(state.style));
  return key ? { ...t, ...t.byStyle[key] } : t;
}
/* уроки модуля: сначала свои (ids), потом остальные уроки вкладки (rest) */
function lessonsOf(m) {
  const all = TUTORIALS.filter(t => t.tab === MODS[m].tab);
  if (!MODS[m].ids) return { main: all, rest: [] };
  const main = MODS[m].ids.map(id => all.find(t => t.id === id)).filter(Boolean);
  return { main, rest: all.filter(t => !MODS[m].ids.includes(t.id)) };
}
function modOf(id) {
  const t = TUTORIALS.find(x => x.id === id);
  return t ? Object.keys(MODS).find(m => MODS[m].tab === t.tab) || '' : '';
}
const lessonHref = id => `kurs-lesson.html?l=${encodeURIComponent(id)}`;
const modHref = m => `kurs-module.html?m=${encodeURIComponent(m)}`;
/* ссылки из старых уроков — на тестовые страницы, как на tutorials.html */
function linkHref(h) {
  if (/^(index|devices)\.html#(d-|p-|g-|parts)/.test(h)) return 'devices.html' + h.slice(h.indexOf('#'));
  if (h === 'index.html' || h.startsWith('index.html#')) return 'index.html' + h.slice('index.html'.length);
  const m = /^(midi|minilab|automation|tutorials)\.html(#.*)?$/.exec(h);
  return m ? `${m[1]}.html${m[2] || ''}` : h;
}
/* название урока без длинного тире: «А — Б» → «А, Б» (в тексте урока D.plain: «А: Б») */
const title = s => D.plain(String(s ?? '').replace(/\s—\s/g, ', '));
const deviceHref = id => `devices.html#d-${id}`;
const styleNames = list => list.map(id => (STYLES[id] || {}).name || id).join(', ');
/* выбор жанра: подпись и список, смена перерисовывает страницу */
function stylePicker(onChange) {
  const opts = Object.keys(TUT_STYLE).map(id => `<option value="${D.esc(id)}" ${id === state.style ? 'selected' : ''}>${D.esc(STYLES[id].name)}</option>`).join('');
  const html = `<label class="d-pill d-tpick">Жанр: <select aria-label="Жанр">${opts}</select></label>`;
  const bind = root => {
    const sel = root.querySelector('.d-tpick select');
    if (sel) sel.addEventListener('change', () => { setStyle(sel.value); onChange(); });
  };
  return { html, bind };
}

D.tut = { MODS, state, ctx, tx, title, resolve, lessonsOf, modOf, lessonHref, modHref, linkHref, deviceHref, styleNames, stylePicker, setStyle };
})();
