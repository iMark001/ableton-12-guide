/* Страница «Жанры»: данные по жанрам в формате страниц жанров ableton.onefootstep.us
   (звучание → элементы «Загрузи / Поставь / Должен услышать» → ноты → барабаны → аранжировка → сведение → ошибки).
   Каждый жанр — свой файл data/genres/<id>.js с вызовом genreAdd(id, [оттенки]). Схема — _staging/GENRES-AUTHORING.md.
   Числа и сетки — с сайта (ref/research/onefootstep/extract/*.json), тексты — наши, по-русски. */
const GENRES = {};
function genreAdd(id, subs) { GENRES[id] = { subs }; }
/* Звуки плеера барабанов (js/tutorials/groove.js) и их подписи */
const GENRE_SOUNDS = ['kick', 'hat', 'ohat', 'shaker', 'clap', 'snare', 'tom', 'rim', 'bass', 'pad'];
/* Устройства не из каталога 85 стоковых (ссылки на страницу устройства нет) */
const GENRE_EXTRA_DEVICES = ['Granulator III', 'Groove Pool', 'MIDI Tools', 'Push'];
