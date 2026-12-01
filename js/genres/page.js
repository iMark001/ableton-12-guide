/* Страница «Жанры»: жанр → оттенок → весь трек по порядку, как страница жанра на ableton.onefootstep.us:
   1 Звучание · 2 Элементы · 3 Ноты · 4 Барабаны · 5 Аранжировка · 6 Сведение · 7 Ошибки.
   Адрес: #<жанр>[/<оттенок>]. Жанр общий с MIDI-страницей и уроками (localStorage abl-guide-genre). */
(function () {
'use strict';
const D = window.GenreDraw, esc = D.esc, M = window.MusicCore, K = window.KeyCore, R = window.ExRoll;
const STORE = 'abl-guide-genre';
const SECTIONS = [['sig', 'Звучание'], ['el', 'Элементы'], ['notes', 'Ноты'], ['drums', 'Барабаны'], ['arr', 'Аранжировка'], ['mix', 'Сведение'], ['mis', 'Ошибки']];
const host = document.getElementById('genre');
let players = [];

/* ---------- состояние ---------- */
const ids = Object.keys(STYLES);
function fromHash() {
  const [g, s] = location.hash.slice(1).split('/');
  if (GENRES[g]) return { g, s };
  try { const v = JSON.parse(localStorage.getItem(STORE) || 'null'); if (v && GENRES[v.style]) return { g: v.style, s: v.sub }; } catch (_) { /* без памяти */ }
  return { g: ids.find(id => GENRES[id]), s: null };
}
function current() {
  const { g, s } = fromHash(), subs = GENRES[g].subs;
  const sub = subs.find(x => x.id === s) || subs.find(x => x.default) || subs[0];
  try { localStorage.setItem(STORE, JSON.stringify({ style: g, sub: sub.id })); } catch (_) { /* без памяти */ }
  return { g, sub, subs };
}

/* ---------- ноты жанра (из «Нот по жанрам») ---------- */
function notesBlock(g) {
  const list = (typeof NOTE_EXAMPLES !== 'undefined' ? NOTE_EXAMPLES : []).filter(e => e.genre === g).slice(0, 2);
  const page = D.IS_TEST ? 'test_midi.html' : 'midi.html';
  if (!list.length) return `<p class="gen-lead"><a href="${page}#examples">Ноты по жанрам →</a></p>`;
  const cards = list.map(ex => {
    const seq = ex.seq || (NOTES_LIB.find(n => n.id === ex.from) || {}).seq || '';
    return `<article class="nx" data-ex="${esc(ex.id)}"><h3>${esc(ex.title)}</h3>
      <p class="nx-meta">Тональность <b>${esc(M.keyName(ex.key.root, ex.key.scale).ableton)}</b> · ${ex.bpm} BPM · Загрузи: ${esc(ex.load)}</p>
      ${R.roll({ notes: K.parseNotes(seq), bars: ex.bars, key: ex.key })}
      <p class="nx-why"><b>Почему работает.</b> ${esc(ex.why)}</p></article>`;
  }).join('');
  return `${cards}<p class="gen-lead"><a class="btn sm" href="${page}#examples" data-notes="${esc(g)}">Все примеры нот жанра, со звуком и .mid →</a></p>`;
}

/* ---------- вывод ---------- */
function stop() { players.forEach(p => p && p.destroy && p.destroy()); players = []; }
function render() {
  stop();
  if (!ids.some(id => GENRES[id])) { host.innerHTML = '<div class="empty"><span class="big">⚠️</span>Данные жанров не загрузились. Обнови страницу.</div>'; return; }
  const { g, sub, subs } = current();
  const genreChips = ids.map(id => GENRES[id]
    ? `<a class="chip ${id === g ? 'on' : ''}" href="#${id}">${esc(STYLES[id].name)}</a>`
    : `<span class="chip off" title="скоро">${esc(STYLES[id].name)}</span>`).join('');
  const subChips = subs.length > 1 ? `<div class="chips gen-subs"><span class="muted">Оттенок:</span>${subs.map(s => `<a class="chip sm ${s.id === sub.id ? 'on' : ''}" href="#${g}/${s.id}">${esc(s.name)}</a>`).join('')}</div>` : '';
  const sec = (id, n, title, body) => `<section class="gen-sec" id="s-${id}"><h2><span class="stepn">${n}</span>${esc(title)}</h2>${body}</section>`;
  host.innerHTML = `
    <div class="chips gen-genres">${genreChips}</div>
    ${subChips}
    <h1 class="gen-title">${esc(sub.name)} <small>${sub.bpm[0]}–${sub.bpm[1]} BPM</small></h1>
    <nav class="gen-nav">${SECTIONS.map(([id, t], i) => `<a href="#${g}/${sub.id}" data-jump="s-${id}">${i + 1} ${esc(t)}</a>`).join('')}</nav>
    ${sec('sig', 1, 'Звучание', D.signature(sub))}
    ${sec('el', 2, 'Элементы трека — как сделать в Live 12', `<div class="gen-els">${sub.elements.map(D.element).join('')}</div>`)}
    ${sec('notes', 3, 'Ноты', notesBlock(g))}
    ${sec('drums', 4, 'Барабаны и ритм', sub.drums.map(D.drumGrid).join(''))}
    ${sec('arr', 5, 'Аранжировка', D.arrangement(sub.arrange, sub.bpmMain))}
    ${sec('mix', 6, 'Сведение и мастер', D.mix(sub.mix))}
    ${sec('mis', 7, 'Частые ошибки', D.mistakes(sub.mistakes))}`;
  host.querySelectorAll('.gd-player').forEach(el => {
    const d = sub.drums[Number(el.dataset.drum)];
    players.push(window.TutGroove.mount(el, D.drumDemo(d, sub), { bpm: sub.bpmMain }));
  });
}
host.addEventListener('click', e => {
  const j = e.target.closest('[data-jump]'), n = e.target.closest('[data-notes]'), k = e.target.closest('[data-m]');
  if (j) { e.preventDefault(); document.getElementById(j.dataset.jump).scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  if (n) { try { sessionStorage.setItem('abl-notes-genre', n.dataset.notes); } catch (_) { /* без памяти */ } }
  if (k && window.Synth) window.Synth.play([{ midi: Number(k.dataset.m), at: 0, dur: 0.6, vel: 0.8 }]);
});
addEventListener('hashchange', () => { render(); scrollTo({ top: 0 }); });
render();
})();
