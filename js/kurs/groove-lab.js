/* Новый дизайн (макет): лаборатория «Грув хэтов» для уроков «Хэты, которые качают» (hat-accent) и «Свинг за минуту» (groove-pool).
   Звук — плеер js/tutorials/groove.js (синтез в браузере). Ручки меняют громкости нот (Velocity, как в Live) и свинг прямо
   во время игры: плеер читает шаги дорожки на каждой ноте. Свинг в % как на старой странице: 50 % ровно, 50 + 50 × сдвиг.
   Значения «как в уроке» — из demo уроков (data/tut-drums.js), свинг жанра — TUT_STYLE. */
(function () {
'use strict';
const D = window.D, e = D.esc;
const ON = [0, 4, 8, 12], OFF = [2, 6, 10, 14], ODD = [1, 3, 5, 7, 9, 11, 13, 15];
const pct = s => Math.round(50 + s * 50);            /* сдвиг 0…0.5 → свинг 50…75 % */
const shift = p => (p - 50) / 50;

/* стартовые точки лаборатории по урокам */
const START = {
  'hat-accent': { pat: 8, on: 55, off: 115, soft: 0, roll: true, swing: 'style' },
  'groove-pool': { pat: 16, on: 70, off: 110, soft: 50, roll: false, swing: 0.3 },
};
const KNOBS = [
  { id: 'on', name: 'Удары с киком', min: 1, max: 127, hint: 'Velocity хэтов на 1, 2, 3 и 4-й доле' },
  { id: 'off', name: 'Офбит', min: 1, max: 127, hint: 'Velocity хэтов между киками' },
  { id: 'soft', name: 'Тихие 16-е', min: 0, max: 127, hint: 'Velocity шестнадцатых между восьмыми', only: 16 },
  { id: 'swing', name: 'Свинг', min: 50, max: 75, hint: '50 % ровно; больше: каждая вторая 16-я позже', unit: '%' },
];

function stepsOf(s) {
  return Array.from({ length: 16 }, (_, i) => {
    if (ON.includes(i)) return s.on;
    if (OFF.includes(i)) return s.off;
    if (s.pat === 16) return s.soft;
    return i === 15 && s.roll ? 90 : 0;
  });
}
function verdict(s, styleSwing, styleName) {
  const out = [];
  if (s.on >= s.off) out.push(['over', 'Удары с киком не тише офбита: хэт звучит как метроном.']);
  else if (s.on < 25) out.push(['low', 'Удары с киком почти не слышно: остался один офбит, грув стал пустым.']);
  else if (s.on <= s.off * 0.65) out.push(['ok', `Тише с киком (${s.on}), громче на офбите (${s.off}): хэт толкает к офбиту, кику остаётся место.`]);
  else out.push(['low', 'Разница маленькая: опусти удары с киком примерно вдвое от офбита (урок).']);
  const p = s.swingPct, genre = styleSwing > 50 ? `В ${styleName} гид ставит ${styleSwing} %.` : `В ${styleName} гид свинг не ставит.`;
  if (s.pat === 16 && !s.soft) out.push(['low', 'Тихие 16-е на нуле: сдвигать нечего. Подними «Тихие 16-е», и свинг станет слышно.']);
  else if (s.pat === 8) out.push(['low', `Свинг ${p} %: он сдвигает только шестнадцатые между восьмыми. На восьмых сдвинется лишь перекат в конце такта. Включи шестнадцатые, чтобы услышать раскачку.`]);
  else if (p <= 50) out.push(['low', `Свинг 50 %: все шестнадцатые точно в сетке, ровно, как машина. ${genre}`]);
  else if (p <= 66) out.push(['ok', `Свинг ${p} %: каждая вторая шестнадцатая позже, хэт в раскачку. ${genre}`]);
  else out.push(['over', `Свинг ${p} %: позже триоли (66 %), шестнадцатые хромают. ${genre}`]);
  return out;
}

D.grooveLab = function (host, lessonId, ctx) {
  const st0 = START[lessonId];
  if (!st0) return null;
  const styleSwing = pct(ctx.swing || 0), styleName = STYLES[ctx.style].name;
  const s = { ...st0, swingPct: st0.swing === 'style' ? styleSwing : pct(st0.swing) };
  const hat = { sound: 'hat', steps: stepsOf(s), swing: shift(s.swingPct) };
  const side = { label: 'Как крутишь', tracks: [{ sound: 'kick', steps: ON.reduce((a, i) => (a[i] = 120, a), Array(16).fill(0)) }, hat] };
  const demo = { bpm: 'style', a: side, b: side };
  host.innerHTML = `<div class="d-glab">
    <div class="d-tdemo d-glab-play"></div>
    <div class="d-glab-ctl">
      <div class="d-glab-pat" role="group" aria-label="Рисунок хэтов">
        <button class="d-btn d-btn--ghost d-btn--sm" data-pat="8">Восьмые</button><button class="d-btn d-btn--ghost d-btn--sm" data-pat="16">Шестнадцатые</button>
        <label class="d-glab-roll"><input type="checkbox" ${s.roll ? 'checked' : ''}> Перекат в конце такта</label></div>
      ${KNOBS.map(k => `<label class="d-glab-k" data-k="${k.id}"><span><b>${e(k.name)}</b><em></em></span>
        <input type="range" min="${k.min}" max="${k.max}" step="1" aria-label="${e(k.name)}"><small>${e(k.hint)}</small></label>`).join('')}
      <div class="d-glab-pre"><span class="d-eyebrow">Готовые варианты</span>
        <div class="d-presets"><button class="d-preset" data-pre="lesson">Как в уроке</button>
        <button class="d-preset" data-pre="flat">Ровно: всё 100</button>
        <button class="d-preset bad" data-pre="limp">Перебор: свинг 75 %</button></div></div>
    </div>
    <div class="d-glab-say"></div></div>`;
  const $ = q => host.querySelector(q);
  const player = window.TutGroove.mount($('.d-glab-play'), demo, ctx);
  function paint() {
    hat.steps.splice(0, 16, ...stepsOf(s));
    hat.swing = shift(s.swingPct);
    const row = host.querySelectorAll('.d-glab-play .grow')[1];
    if (row) row.querySelectorAll('.gc').forEach((c, i) => { const v = hat.steps[i]; c.classList.toggle('hit', !!v); c.querySelector('b').style.height = `${Math.round((v / 127) * 100)}%`; });
    KNOBS.forEach(k => {
      const box = host.querySelector(`[data-k="${k.id}"]`), v = k.id === 'swing' ? s.swingPct : s[k.id];
      box.hidden = !!k.only && s.pat !== k.only;
      box.querySelector('input').value = String(v);
      box.querySelector('em').textContent = k.unit ? `${v} ${k.unit}` : String(v);
    });
    host.querySelectorAll('[data-pat]').forEach(b => b.classList.toggle('on', +b.dataset.pat === s.pat));
    $('.d-glab-roll').hidden = s.pat !== 8;
    $('.d-glab-say').innerHTML = verdict(s, styleSwing, styleName).map(([k, t]) => `<p class="d-verdict"><i class="${k}">${k === 'ok' ? 'в самый раз' : k === 'over' ? 'перебор' : 'смотри'}</i><span>${e(t)}</span></p>`).join('');
  }
  host.addEventListener('input', ev => {
    const k = ev.target.closest('[data-k]');
    if (k) { const v = +ev.target.value; if (k.dataset.k === 'swing') s.swingPct = v; else s[k.dataset.k] = v; paint(); return; }
    if (ev.target.closest('.d-glab-roll')) { s.roll = ev.target.checked; paint(); }
  });
  host.addEventListener('click', ev => {
    const p = ev.target.closest('[data-pat]');
    if (p) { s.pat = +p.dataset.pat; if (s.pat === 16 && !s.soft) s.soft = 50; paint(); return; }
    const pre = ev.target.closest('[data-pre]');
    if (!pre) return;
    if (pre.dataset.pre === 'lesson') Object.assign(s, st0, { swingPct: st0.swing === 'style' ? styleSwing : pct(st0.swing) });
    if (pre.dataset.pre === 'flat') Object.assign(s, { on: 100, off: 100, soft: s.pat === 16 ? 100 : 0, swingPct: 50 });
    if (pre.dataset.pre === 'limp') Object.assign(s, { pat: 16, soft: s.soft || 50, swingPct: 75 });
    paint();
  });
  paint();
  return player;
};
D.grooveLab.has = id => !!START[id];
})();
