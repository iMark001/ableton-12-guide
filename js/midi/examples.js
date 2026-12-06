/* «Ноты по жанрам» — формат страницы Note Examples (ableton.onefootstep.us), утверждён Артёмом 30.11:
   жанр → готовые партии пиано-роллом → тональность, темп, такты, что загрузить → почему работает → вариант → ▶ / .mid.
   Данные — data/note-examples.js (+ NOTES_LIB для from), ноты читает KeyCore.parseNotes. */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore, R = window.ExRoll, G = window.ScaleGrid;
const STORE = 'abl-notes-genre';
let el = null;
const st = { genre: (() => { try { const g = sessionStorage.getItem(STORE); return NOTE_GENRES.some(x => x.id === g) ? g : NOTE_GENRES[0].id; } catch (_) { return NOTE_GENRES[0].id; } })() };

const HOW = [
  ['Создай MIDI-клип', 'двойной клик по пустой ячейке MIDI-дорожки; в клипе поставь длину петли (Loop Length) — 2, 4 или 8 тактов, как у примера'],
  ['Включи Scale в клипе', 'Root Note и Scale — как в строке «Тональность» у примера; клавиша K подсветит строки тональности'],
  ['Нажми B (режим рисования)', 'и ставь ноты по клеткам; Cmd+1 / Cmd+2 — сетка мельче / крупнее, Cmd+3 — триоли'],
  ['Длина и громкость', 'длину тяни за правый край ноты; громкость (акцент или тихая нота) — в полосе Velocity под нотами'],
  ['Или быстрее', 'нажми ⬇ .mid под примером и перетащи файл на MIDI-дорожку — ноты лягут на те же клетки'],
];
const LEGEND = 'Ноты как в Live (C3 — середина клавиатуры) · 1 клетка = 1/16 · оранжевые — главная партия · синие — бас · зелёные — второй голос (маримба, струнные) · фиолетовые — нота не из тональности · с обводкой — акцент (громко) · бледные — тихие · хвостик — слайд (на синте включи Glide).';

function notesOf(ex) {
  const seq = ex.seq || (NOTES_LIB.find(n => n.id === ex.from) || {}).seq || '';
  return K.parseNotes(seq);
}
function card(ex) {
  const notes = notesOf(ex), kn = M.keyName(ex.key.root, ex.key.scale);
  return `<article class="nx" data-ex="${U.esc(ex.id)}">
    <h3>${U.esc(ex.title)}</h3>
    <p class="nx-meta"><span class="nx-sub">${U.esc(ex.sub)}</span> Тональность <b>${U.esc(kn.ableton)}</b> · ${ex.bpm} BPM · ${ex.bars} ${ex.bars === 1 ? 'такт' : ex.bars < 5 ? 'такта' : 'тактов'} · Загрузи: ${U.esc(ex.load)}</p>
    ${R.roll({ notes, bars: ex.bars, key: ex.key })}
    <div class="row-btns"><button class="btn sm pri" data-act="play">▶ Слушать</button><button class="btn sm ghost" data-act="stop">■ Стоп</button><button class="btn sm ghost" data-act="mid">⬇ .mid</button></div>
    <p class="nx-why"><b>Почему работает.</b> ${U.esc(ex.why)}</p>
    <p class="nx-var"><b>Вариант.</b> ${U.esc(ex.variation)}</p>
  </article>`;
}
function render() {
  if (!el) return;
  const genre = NOTE_GENRES.find(g => g.id === st.genre), list = NOTE_EXAMPLES.filter(e => e.genre === st.genre);
  el.innerHTML = `<section class="step nxs">
    <h2>Ноты по жанрам: басы, аккорды, мелодии</h2>
    <div class="chips">${NOTE_GENRES.map(g => `<button class="chip ${g.id === st.genre ? 'on' : ''}" data-genre="${g.id}">${U.esc(g.name)} <small>${U.esc(g.subs)}</small></button>`).join('')}
    </div>
    <details class="nx-how"><summary>Как ввести эти ноты в клип Live 12</summary>
      <ol class="pp-steps">${HOW.map(([h, t]) => `<li><b>${U.esc(h)}</b><span>${U.esc(t)}</span></li>`).join('')}</ol></details>
    <p class="nx-legend">${U.esc(LEGEND)}</p>
    <h3 class="nx-genre">${U.esc(genre.name)} — ${list.length} ${list.length < 5 ? 'примера' : 'примеров'}</h3>
    ${genre.assembled ? `<p class="nx-legend">Отдельной страницы нот для этого жанра у источника нет — примеры собраны из близких жанров (${U.esc(genre.subs.replace(/^из /, ''))}) и подписаны.</p>` : ''}
    ${list.map(card).join('')}
  </section>`;
}
function onClick(e) {
  const g = e.target.closest('[data-genre]'), a = e.target.closest('[data-act]'), k = e.target.closest('[data-m]');
  if (g) { st.genre = g.dataset.genre; try { sessionStorage.setItem(STORE, st.genre); } catch (_) { /* без памяти */ } render(); return; }
  if (k) { MP.keybar.playNote(k.dataset.m); return; }
  if (!a) return;
  const art = a.closest('[data-ex]'), ex = art && NOTE_EXAMPLES.find(x => x.id === art.dataset.ex);
  if (a.dataset.act === 'stop') { if (window.Synth) window.Synth.stop(); return; }
  if (!ex) return;
  const notes = notesOf(ex), sec = 60 / ex.bpm / 4;
  if (a.dataset.act === 'play') {
    U.sound(S => { S.stop(); S.play(notes.map(([m, s, l, f = '']) => ({ midi: m, at: s * sec, dur: l * sec * 0.92, vel: f.includes('a') ? 0.95 : f.includes('g') ? 0.4 : 0.7 }))); G.playhead(art, ex.bars * 16, sec); });
  }
  if (a.dataset.act === 'mid') U.download(K.notesToMidi(notes, { bpm: ex.bpm, name: ex.title }), `${U.safeName(ex.title)}.mid`);
}

MP.tabs.examples = {
  title: 'Ноты по жанрам',
  render(host) { el = host; host.addEventListener('click', onClick); render(); },
  destroy() { el = null; },
};
})();
