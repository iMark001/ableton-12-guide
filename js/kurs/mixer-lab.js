/* Новый дизайн: мини-трек из 8 партий на настоящем движке (js/lab/lab-core.js через D.lab).
   Микшер (фейдер, Low Cut, «Уступает кику» = сайдчейн от кика), карта частот со спорами, мастер с индикатором и CLIP,
   задание с галочками. Каждое нажатие пересчитывает звук, споры и пик мастера; играющий звук меняется на лету.
   Вид и разметка — из макета дизайнера (mixer.js), модель-заглушка заменена. */
(function () {
'use strict';
const D = window.D, LB = D.lab, L = LB.L;

/* Low Cut: частота среза (Hz) для каждой партии; кику, сабу и басу низ нужен */
const CUT = { clap: 150, hats: 300, pad: 300, lead: 250, pluck: 250 };
const NO_CUT = { kick: 'Кику низ нужен', sub: 'Саб и есть самый низ', bass: 'Басу низ нужен' };
const SC_OK = new Set(['sub', 'bass', 'pad', 'lead', 'pluck']);
const FADER = { min: -24, max: 6 };

/* подсказка к спору: что нажать, чтобы его убрать */
function hint(p, st) {
  const m = p.masker, c = st.parts[m];
  if (p.kind === 'time') return c.sc ? `опусти фейдер ${LB.gen(m)}` : `включи «Уступает» у ${LB.gen(m)}`;
  if (CUT[m] && !c.lowcut) return `включи Low Cut у ${LB.gen(m)}`;
  return `опусти фейдер ${LB.gen(m)} на 3…6 dB`;
}
const taskText = p => (p.kind === 'time' ? `${LB.name(p.masker)} не глушит удар кика` : `${LB.name(p.masker)} не закрывает ${LB.acc(p.masked)}`);

D.mixer = function (host, opts = {}) {
  const e = D.esc, ids = L.IDS;
  const st = L.defaultState(), cache = {};
  const uid = 'mx' + Math.random().toString(36).slice(2, 7);
  const bands = Object.fromEntries(ids.map(id => [id, LB.bandsOf(id)]));
  const seen = new Map();                 /* споры низа, которые уже были: остаются в списке и зеленеют, когда решены */
  let last = null;
  host.innerHTML = `
    <div class="d-task" aria-live="polite"></div>
    <div class="d-ab-row" style="margin:12px 0">
      <button class="d-play" aria-label="Слушать мини-трек">${D.icon.play}</button>
      <span class="d-small d-muted">Мини-трек, 8 партий, ${L.BPM} BPM. Крути и слушай, как меняется низ.</span>
    </div>
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Карта частот: кто где живёт</div><div class="d-fmap"></div>
      <div class="d-vis-cap"><span>Слева низкие звуки, справа высокие. Пунктир: срезано Low Cut.</span><span style="color:var(--c-bad-text)">Красная штриховка: спор, одна партия закрывает другую</span></div></div>
    <div class="d-vis"><div class="d-eyebrow" style="margin-bottom:8px">Микшер</div><div class="d-mixer"></div></div>
    <div class="d-later"></div>
    <div class="d-ok-box"></div>`;
  const $ = q => host.querySelector(q);

  function strip(id) {
    const c = st.parts[id], col = D.PART_COLOR[id];
    const cut = CUT[id] ? `title="${e('Срезает всё ниже ' + CUT[id] + ' Hz')}"` : `disabled title="${e(NO_CUT[id] || '')}"`;
    return `<div class="d-ch" data-id="${e(id)}">
      <div class="d-ch-name"><i style="background:${col}"></i>${e(LB.name(id))}</div>
      <div class="d-ch-db">${e(D.fmtDb(c.gain))}</div>
      <div class="d-fader"><div class="slot"></div><div class="lvl" style="background:${col}"></div><div class="cap"></div>
        <input type="range" min="${FADER.min}" max="${FADER.max}" step="0.5" value="${c.gain}" aria-label="${e('Громкость: ' + LB.name(id))}"></div>
      <button class="d-tg ${c.lowcut ? 'on' : ''}" data-t="lowcut" ${cut}>Low Cut</button>
      <button class="d-tg ${c.sc ? 'on' : ''}" data-t="sc" ${SC_OK.has(id) ? '' : 'disabled'} title="Уступает кику (сайдчейн)">Уступает</button>
    </div>`;
  }
  const masterStrip = () => `<div class="d-ch master" data-id="master">
      <div class="d-ch-name">Мастер</div><div class="d-ch-db" id="${uid}pk"></div>
      <canvas class="d-mcv"></canvas>
      <div class="d-clip" id="${uid}clip"><i></i>CLIP</div></div>`;
  function placeCap(ch) {
    const c = st.parts[ch.dataset.id], f = (c.gain - FADER.min) / (FADER.max - FADER.min);
    const fd = ch.querySelector('.d-fader'), cap = ch.querySelector('.cap'), lvl = ch.querySelector('.lvl');
    if (fd.clientWidth > fd.clientHeight) {          /* телефон: фейдер лёжа */
      const W = fd.clientWidth - 12;
      cap.style.left = (6 + f * W) + 'px'; cap.style.top = ''; lvl.style.width = Math.max(0, f * W) + 'px'; lvl.style.height = '';
    } else {
      const H = fd.clientHeight - 12;
      cap.style.top = (6 + (1 - f) * H) + 'px'; cap.style.left = ''; lvl.style.height = Math.max(0, f * H) + 'px'; lvl.style.width = '';
    }
  }
  const caps = () => host.querySelectorAll('.d-ch[data-id]:not(.master)').forEach(placeCap);

  function drawMap(zones) {
    const w = Math.max(280, $('.d-fmap').clientWidth);
    const parts = ids.map(id => ({ id, name: LB.name(id), bands: bands[id], cut: st.parts[id].lowcut, sc: st.parts[id].sc }));
    $('.d-fmap').innerHTML = D.freqMap(parts, zones, w, uid) + D.clashLegend(zones);
  }
  function tasks(r) {
    const now = new Map(r.clash.pairs.map(p => [LB.pairKey(p), p]));
    for (const p of r.clash.pairs) if (LB.isLow(p) && !seen.has(LB.pairKey(p))) seen.set(LB.pairKey(p), p);
    const list = [...seen.entries()].map(([k, p]) => {
      const live = now.get(k);
      return { ok: !live, t: taskText(p), hint: hint(live || p, st) };
    });
    const clip = r.master.clips > 0;
    return list.concat([{ ok: !clip, t: 'На мастере не горит CLIP', hint: 'опусти фейдеры самых громких партий' }]);
  }
  function show(r) {
    const zones = r.clash.pairs.map(LB.toZone);
    drawMap(zones);
    const list = tasks(r), okAll = list.every(t => t.ok);
    $('.d-task').innerHTML = list.map(t => `<div class="${t.ok ? 'ok' : ''}"><i>${t.ok ? '✓' : '!'}</i><span>${e(t.t)}</span>${t.ok ? '' : `<small class="d-xs">(${e(t.hint)})</small>`}</div>`).join('');
    const mid = zones.filter(z => !LB.isLow(z));
    $('.d-later').innerHTML = mid.length ? `<p class="d-note" style="margin:10px 0 0">На карте есть и споры в середине: ${e(mid.map(z => z.label.toLowerCase()).join(', '))}. Их разберём в следующих уроках, но можно попробовать уже сейчас: Low Cut и фейдеры.</p>` : '';
    $('.d-ok-box').innerHTML = okAll ? `<div class="d-call d-call--live" style="border-color:rgba(10,172,35,.45);background:rgba(10,172,35,.08)"><span class="d-ico" style="background:rgba(10,172,35,.25);color:var(--c-good-text)">✓</span><b style="color:var(--c-good-text)">Получилось</b><p>Низ чистый: удар кика слышно, саб и бас не спорят с ним, перегруза нет.</p></div>` : '';
    const pk = Math.round(r.master.peak * 10) / 10;
    const pkEl = host.querySelector('#' + uid + 'pk'); if (pkEl) pkEl.textContent = D.fmtDb(pk);
    const lamp = host.querySelector('#' + uid + 'clip');
    if (lamp) { lamp.classList.toggle('on', r.master.clips > 0); lamp.setAttribute('aria-label', r.master.clips > 0 ? 'Перегруз: горит CLIP' : 'Перегруза нет'); }
    const mcv = host.querySelector('.d-mcv'); if (mcv) D.drawMeter(mcv, r.master.peak);
    if (opts.onChange) opts.onChange(okAll, list);
  }

  /* пересчёт не чаще раза за кадр; звук подменяем с паузой 80 ms, чтобы при движении фейдера не дёргался */
  let raf = 0, sndT = 0;
  function update() {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (!host.isConnected) return;
      last = LB.render(st, cache);
      show(last);
      if (LB.playing()) { clearTimeout(sndT); sndT = setTimeout(() => { if (LB.playing() && host.isConnected) LB.set(last.master.y); }, 80); }
    });
  }

  $('.d-mixer').innerHTML = ids.map(strip).join('') + masterStrip();
  caps();
  last = LB.render(st, cache);
  show(last);

  host.addEventListener('input', ev => {
    const r = ev.target.closest('.d-fader input'); if (!r) return;
    const ch = r.closest('.d-ch'); st.parts[ch.dataset.id].gain = +r.value;
    ch.querySelector('.d-ch-db').textContent = D.fmtDb(+r.value);
    placeCap(ch); update();
  });
  host.addEventListener('click', ev => {
    const t = ev.target.closest('.d-tg');
    if (t && !t.disabled) {
      const id = t.closest('.d-ch').dataset.id, c = st.parts[id];
      if (t.dataset.t === 'lowcut') c.lowcut = c.lowcut ? 0 : CUT[id];
      else c.sc = !c.sc;
      t.classList.toggle('on', !!c[t.dataset.t]); update(); return;
    }
    const pl = ev.target.closest('.d-play');
    if (!pl) return;
    if (LB.playing()) { LB.stop(); pl.innerHTML = D.icon.play; pl.setAttribute('aria-label', 'Слушать мини-трек'); return; }
    if (LB.play(last.master.y)) { pl.innerHTML = D.icon.stop; pl.setAttribute('aria-label', 'Остановить'); }
  });
  let rt = 0;
  const onResize = () => {
    if (!host.isConnected) { removeEventListener('resize', onResize); return; }
    clearTimeout(rt); rt = setTimeout(() => { caps(); show(last); }, 150);
  };
  addEventListener('resize', onResize);
  return { state: st, update, last: () => last };
};
})();
