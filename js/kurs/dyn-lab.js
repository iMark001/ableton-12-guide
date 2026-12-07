/* Новый дизайн: лаборатория «крутишь → слышишь» для устройств динамики (Compressor, Glue Compressor, Limiter).
   Устройство описывает себя в cfg (ручки, зоны, фразы, звук), здесь только экран: картинка, ручки, карточка ручки,
   три мини-картинки, готовые варианты. Звук — настоящий, из лаборатории (js/lab) через D.sim / D.lab.
   cfg: { state:{kind,p,sel,bypass,preset}, presets:[{t,kind?,p,bad?,sel?}] (sel — какую ручку показать после нажатия: фраза о главном в варианте), knobs:[id], controls:{id:{name (под ручкой),title? (в карточке),range,min,max,curve,kind,opts}},
          fmt(id,v), snap(id,v), zones(id,c,st,sig) → [[от,до,зона]] (у ступенчатых ручек — зона на каждую ступень),
          legend:{id:[лево,середина,право]}, lr:{id:[влево,вправо]}, mini:{id:{kind|all:[[значение,зона,подпись,метка?]]}},
          verdict(id,k,st,res,side), hint?(id,st,sig), tag?(id,k,side), kinds:[{id,t}], kindsLabel?, color(kind), devName,
          toggle?:{key,term,label,sub}, signal(kind,beats), process(sig,p), audio(kind,p,bypass), loopBeats?(kind),
          readout(res,st,sig) → [html], line(p) → {thrDb}|{ceilingDb}, lineName, full?(число или kind → число), note,
          draw?(canvas, {sig,res,st,bypass,mini}) — своя картинка вместо волны (EQ: спектр), legendItems?:[[css | 'lc' (цвет партии), подпись]], toggle.keep — переключатель не сбрасывается вариантом,
          ab?:[подпись «как было», подпись «как сейчас»] вместо «Без / С устройством» } */
(function () {
'use strict';
const D = window.D, e = D.esc;
const ZL = { low: 'мало', ok: 'в самый раз', over: 'перебор' };
const ZC = { ok: '#0aac23', over: '#dc3c3d', low: '#7d8bb0' };
const clamp01 = x => Math.max(0, Math.min(1, x));

/* значение ↔ положение ручки 0…1: лог-шкала как в Live (Ratio, Attack, Release); ступени (Glue) — равными шагами */
const steps = c => (c.kind === 'switch' && Array.isArray(c.opts) ? c.opts : null);
function frac(c, v) {
  const o = steps(c);
  if (o) return o.length < 2 ? 0 : Math.max(0, o.indexOf(String(v))) / (o.length - 1);
  return c.curve === 'log' ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min);
}
function unfrac(c, f) {
  const o = steps(c);
  if (o) return o[Math.round(clamp01(f) * (o.length - 1))];
  return c.curve === 'log' ? c.min * Math.pow(c.max / c.min, f) : c.min + f * (c.max - c.min);
}
/* зоны в долях ручки; у ступенчатой зона ступени — от середины до середины соседних; одинаковые соседи склеены */
function zonesFrac(c, segs) {
  const o = steps(c);
  const raw = o
    ? segs.map((k, i) => ({ a: clamp01((i - 0.5) / (o.length - 1)), b: clamp01((i + 0.5) / (o.length - 1)), k }))
    : segs.map(([a, b, k]) => ({ a: clamp01(frac(c, Math.max(c.min, a))), b: clamp01(frac(c, Math.min(c.max, b))), k }));
  return raw.filter(z => z.b > z.a).reduce((acc, z) => {
    const l = acc[acc.length - 1];
    return l && l.k === z.k && Math.abs(l.b - z.a) < 1e-9 ? [...acc.slice(0, -1), { ...l, b: z.b }] : [...acc, z];
  }, []);
}
const zoneAt = (zs, f) => (zs.find(z => f >= z.a && f <= z.b) || zs[zs.length - 1]).k;

D.dyn = { frac, unfrac, steps, zonesFrac };

D.dynLab = function (host, cfg) {
  const st = cfg.state, C = cfg.controls;
  const fullOf = () => (typeof cfg.full === 'function' ? cfg.full(st.kind) : cfg.full || 0.6);
  const sigs = {};
  let raf = 0;
  const beats = () => (host.clientWidth < 560 ? 2 : 4);
  const sig = () => { const b = beats(), k = st.kind + b; return sigs[k] || (sigs[k] = cfg.signal(st.kind, b)); };
  const col = () => cfg.color(st.kind);
  const zones = id => zonesFrac(C[id], cfg.zones(id, C[id], st, sig()));
  const minisOf = id => cfg.mini[id][st.kind] || cfg.mini[id].all;

  const kinds = cfg.kinds.length > 1
    ? `<div class="d-seg" role="group" aria-label="${e(cfg.kindsLabel || 'Что сжимаем')}">${cfg.kinds.map(k => `<button data-kind="${e(k.id)}">${e(k.t)}</button>`).join('')}</div>` : '';
  const tg = cfg.toggle
    ? `<div class="d-switch" role="switch" tabindex="0"><i></i>${D.term(cfg.toggle.term, cfg.toggle.label)}<span class="d-xs">${e(cfg.toggle.sub)}</span></div>` : '';
  host.innerHTML = `<div class="d-lab">
    <div class="d-lab-l">
      <div class="d-ab-row d-lab-ctl">
        <button class="d-play" aria-label="Слушать">${D.icon.play}</button>${kinds}
        <div class="d-seg" role="group" aria-label="Сравнить"><button data-byp="1">${e(cfg.ab ? cfg.ab[0] : 'Без')}</button><button data-byp="0">${e(cfg.ab ? cfg.ab[1] : 'С ' + cfg.devName)}</button></div>
      </div>
      <div class="d-lab-wave"><canvas class="d-wave"></canvas>
        <div class="d-legend" style="margin-top:8px">${cfg.legendItems ? cfg.legendItems.map(([css, t]) => `<span>${css === 'lc' ? '<i class="lc"></i>' : `<i style="${css}"></i>`}${e(t)}</span>`).join('') : `<span><i style="background:rgba(255,255,255,.3)"></i>до</span><span><i class="lc"></i>после</span><span><i style="background:repeating-linear-gradient(90deg,${cfg.lineName === 'потолок' ? '#bdbbc9' : '#ffc93c'} 0 4px,transparent 4px 7px);height:3px"></i>${e(cfg.lineName || 'порог')}</span><span><i style="background:#dc3c3d"></i>срезано</span>`}</div></div>
      <div class="d-readout d-lab-read"></div>
      <div class="d-lab-pre"><div class="d-eyebrow" style="margin-bottom:8px">Готовые варианты</div><div class="d-presets"></div></div>
    </div>
    <div class="d-lab-r">
      <div class="d-lab-knobs"><div class="d-knobs" style="--n:${cfg.knobs.length}"></div>${tg}</div>
      <div class="d-kcard d-lab-card"></div>
    </div>
    <div class="d-lab-minis"><div class="d-eyebrow d-minis-h" style="margin-bottom:8px"></div><div class="d-minis"></div></div>
    </div>
    <p class="d-note" style="margin-top:12px">${e(cfg.note)}</p>`;
  const $ = q => host.querySelector(q);

  function draw(res) {
    if (cfg.draw) { cfg.draw($('.d-wave'), { sig: sig(), res, st, bypass: st.bypass }); return; }
    const p = D.lab.playing() ? window.LabPlayer.pos() : -1, lb = cfg.loopBeats ? cfg.loopBeats(st.kind) : 4;
    D.drawWave($('.d-wave'), { inWave: sig().wave, outWave: st.bypass ? sig().wave : res.wave, gr: st.bypass ? null : res.gr,
      ...(st.bypass ? {} : cfg.line(st.p)), color: col(), clip: true, full: fullOf(), playhead: p < 0 ? -1 : (p * lb / beats()) % 1 });
  }
  function knobs() {
    $('.d-knobs').innerHTML = cfg.knobs.map(id => {
      const c = C[id], v = cfg.fmt(id, st.p[id]);
      return `<button class="d-knob ${st.sel === id ? 'on' : ''}" data-k="${id}" aria-label="${e(c.name + ': ' + v)}">${D.knobSvg(frac(c, st.p[id]), zones(id), st.sel === id)}<b>${e(c.name)}</b><span>${e(v)}</span></button>`;
    }).join('');
  }
  /* каркас карточки строится, когда выбрали другую ручку или партию; ползунок не пересоздаётся, пока его тянут */
  function frame(id) {
    const c = C[id], box = $('.d-kcard');
    if (box.dataset.for === id + st.kind) return box;
    box.dataset.for = id + st.kind;
    box.innerHTML = `<h3>${D.term(id, c.title || c.name)} <small>${e(D.plain(c.range || (c.opts || []).join(', ')))}</small></h3>
      <div class="d-zone"><div class="d-zone-bar"></div><div class="d-zone-mark"></div>
        <input type="range" min="0" max="1000" aria-label="${e(c.name)}"></div>
      <div class="d-zone-lab"><span>${e(cfg.legend[id][0])}</span><span>${e(cfg.legend[id][2])}</span></div>
      <div class="d-verdict"></div>
      <div class="d-lr"><div><b>← Влево</b>${e(cfg.lr[id][0])}</div><div><b>Вправо →</b>${e(cfg.lr[id][1])}</div></div>`;
    $('.d-minis-h').textContent = `${minisOf(id).length === 2 ? 'Два' : 'Три'} положения ручки ${c.title || c.name}: нажми, чтобы поставить`;
    $('.d-minis').innerHTML = minisOf(id).map(([v, zk, t, lab], i) => `<button class="d-mini" data-mini="${i}"><b><i style="background:${ZC[zk]}"></i>${e(lab || ZL[zk])}<span class="d-xs" style="margin-left:auto">${e(cfg.fmt(id, v))}</span></b><canvas class="d-wave-sm"></canvas><p>${e(t)}</p></button>`).join('');
    return box;
  }
  function card(res) {
    const id = st.sel, c = C[id], zs = zones(id), f = frac(c, st.p[id]), k = zoneAt(zs, f), side = f < 0.5 ? 'left' : 'right';
    const box = frame(id), minis = minisOf(id);
    box.querySelector('.d-zone-bar').innerHTML = zs.map(z => `<i class="${z.k}" style="width:${((z.b - z.a) * 100).toFixed(2)}%"></i>`).join('');
    box.querySelector('.d-zone-mark').style.left = (f * 100).toFixed(2) + '%';
    const inp = box.querySelector('.d-zone input');
    if (document.activeElement !== inp) inp.value = String(Math.round(f * 1000));
    const tg = cfg.tag && cfg.tag(id, k, side), tagCls = Array.isArray(tg) ? tg[1] : k;
    const tag = (Array.isArray(tg) ? tg[0] : tg) || ZL[k];
    const hint = cfg.hint ? cfg.hint(id, st, sig()) : '';
    box.querySelector('.d-verdict').innerHTML = `<i class="${tagCls}">${e(tag)}</i><span>${e(cfg.verdict(id, k, st, res, side))}</span>${hint ? `<p class="d-note" style="flex-basis:100%;margin:6px 0 0">${e(hint)}</p>` : ''}`;
    host.querySelectorAll('.d-mini').forEach((b, i) => b.classList.toggle('cur', Math.abs(frac(c, minis[i][0]) - f) < 0.03));
    const cvs = host.querySelectorAll('.d-mini canvas');
    minis.forEach(([v], i) => {
      const p = { ...st.p, [id]: v }, r = cfg.process(sig(), p);
      if (cfg.draw) { cfg.draw(cvs[i], { sig: sig(), res: r, st: { ...st, p }, mini: true }); return; }
      D.drawWave(cvs[i], { inWave: sig().wave, outWave: r.wave, gr: r.gr, ...cfg.line(p), color: col(), mini: true, clip: true, full: fullOf() });
    });
  }
  function presets() {
    $('.d-presets').innerHTML = cfg.presets.map((p, i) => `<button class="d-preset ${st.preset === i ? 'on' : ''} ${p.bad ? 'bad' : ''}" data-p="${i}">${e(p.t)}</button>`).join('');
  }
  function segs() {
    host.querySelectorAll('[data-kind]').forEach(b => b.classList.toggle('on', b.dataset.kind === st.kind));
    host.querySelectorAll('[data-byp]').forEach(b => b.classList.toggle('on', (b.dataset.byp === '1') === st.bypass));
    const sw = $('.d-switch');
    if (sw) { const on = !!st.p[cfg.toggle.key]; sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on)); }
    const lc = $('.d-legend .lc'); if (lc) lc.style.background = col();
  }
  let res = null, sndT = 0;
  const sound = () => cfg.audio(st.kind, st.p, st.bypass);
  function all() {
    res = cfg.process(sig(), st.p);
    draw(res);
    $('.d-readout').innerHTML = cfg.readout(res, st, sig()).map(x => `<span>${x}</span>`).join('');
    knobs(); card(res); presets(); segs();
    /* играющий звук меняем на лету, с паузой 80 ms: пока тянешь ручку, звук не дёргается */
    if (D.lab.playing()) { clearTimeout(sndT); sndT = setTimeout(() => { if (D.lab.playing() && host.isConnected) D.lab.set(sound()); }, 80); }
  }
  function setVal(id, v) { st.p = { ...st.p, [id]: steps(C[id]) ? v : cfg.snap(id, v) }; st.preset = -1; all(); }
  const flip = () => { st.p = { ...st.p, [cfg.toggle.key]: !st.p[cfg.toggle.key] }; st.preset = -1; all(); };

  host.addEventListener('click', ev => {
    const t = ev.target;
    const kb = t.closest('[data-k]'); if (kb) { st.sel = kb.dataset.k; all(); return; }
    const kd = t.closest('[data-kind]'); if (kd) { st.kind = kd.dataset.kind; all(); return; }
    const bp = t.closest('[data-byp]'); if (bp) { st.bypass = bp.dataset.byp === '1'; all(); return; }
    const pr = t.closest('[data-p]');
    if (pr) { const p = cfg.presets[+pr.dataset.p], tk = cfg.toggle && cfg.toggle.keep ? cfg.toggle.key : null; st.p = { ...p.p, ...(tk ? { [tk]: st.p[tk] } : {}) }; if (p.kind) st.kind = p.kind; if (p.sel) st.sel = p.sel; st.preset = +pr.dataset.p; st.bypass = false; all(); return; }
    const mi = t.closest('[data-mini]'); if (mi) { setVal(st.sel, minisOf(st.sel)[+mi.dataset.mini][0]); return; }
    if (t.closest('.d-switch')) { flip(); return; }
    const pl = t.closest('.d-play'); if (!pl) return;
    if (D.lab.playing()) { D.lab.stop(); pl.innerHTML = D.icon.play; cancelAnimationFrame(raf); draw(res); return; }
    if (D.lab.play(sound())) { pl.innerHTML = D.icon.stop; const loop = () => { if (!host.isConnected || !D.lab.playing()) return; draw(res); raf = requestAnimationFrame(loop); }; loop(); }
  });
  host.addEventListener('input', ev => {
    const r = ev.target.closest('.d-zone input'); if (!r) return;
    setVal(st.sel, unfrac(C[st.sel], +r.value / 1000));
  });
  /* ручку можно тянуть мышью или пальцем вверх и вниз */
  host.addEventListener('pointerdown', ev => {
    const kb = ev.target.closest('.d-knob'); if (!kb) return;
    const id = kb.dataset.k, c = C[id], y0 = ev.clientY, f0 = frac(c, st.p[id]);
    st.sel = id;
    let last = st.p[id];
    const move = m => { const v = unfrac(c, clamp01(f0 + (y0 - m.clientY) / 180)); if (v !== last) { last = v; setVal(id, v); } };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  host.addEventListener('keydown', ev => {
    if (cfg.toggle && ev.target.closest('.d-switch') && (ev.key === ' ' || ev.key === 'Enter')) { ev.preventDefault(); flip(); }
  });
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (host.isConnected) all(); }, 150); });
  all();
};
})();
