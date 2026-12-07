/* Новый дизайн (макет): схемы старых уроков в новом виде. Те же данные, что рисует js/tutorials/visual.js:
   chain (цепочка устройств, значения ручек: партия × жанр из data/devices + свои set урока), duck (громкость под киком),
   shot (кадр Serum 2 с отметками), serumrows (строки настроек Serum 2), serum (рецепт партии из «По партиям»), blocks (карта трека).
   API: D.tutVis.block(b, ctx) → Promise<html>; ctx = D.tut.ctx(). Числа ручек — Widgets.fmt (js/widgets.js), как на сайте. */
(function () {
'use strict';
const D = window.D, e = D.esc;
const NAME = Object.fromEntries(CATALOG.map(d => [d.id, d.name]));
const loading = {};

/* данные устройства: data/devices/<id>.js регистрирует себя через devices-shim (D.DEV) */
function loadDev(id) {
  if (D.DEV[id]) return Promise.resolve(D.DEV[id]);
  if (!loading[id]) {
    loading[id] = new Promise(resolve => {
      const s = document.createElement('script');
      s.src = `data/devices/${id}.js`;
      s.onload = () => resolve(D.DEV[id] || null);
      s.onerror = () => { delete loading[id]; s.remove(); resolve(null); };
      document.head.appendChild(s);
    });
  }
  return loading[id];
}
/* база партии + правки жанра (как DeviceView.merge), потом set урока; show — какие ручки и в каком порядке */
function rowsFor(dev, node, ctx) {
  const map = new Map();
  if (node.part && dev.presets && dev.presets[node.part]) {
    (dev.presets[node.part].set || []).forEach(s => map.set(s.c, { ...s }));
    (dev.styles?.[ctx.style]?.set || []).forEach(s => {
      if (s.only && !s.only.includes(node.part)) return;
      if (s.not && s.not.includes(node.part)) return;
      map.set(s.c, { ...s, styled: true });
    });
  }
  (node.set || []).forEach(s => {
    const v = s.tempo ? Math.round(s.tempo * 60000 / ctx.bpm) : s.v;
    map.set(s.c, { ...s, v, styled: !!s.tempo });
  });
  const order = node.show || [...map.keys()];
  return order.map(id => ({ ctl: dev.controls.find(c => c.id === id), s: map.get(id) }))
    .filter(r => r.ctl && r.s).slice(0, node.show ? 5 : 4);
}
const valOf = s => (s.v === 'inf' ? Infinity : s.v);
const valText = (ctl, s) => (s.t ? s.t : ctl.kind === 'toggle' ? (s.v ? 'On' : 'Off') : ctl.kind === 'switch' ? String(s.v) : window.Widgets.fmt(ctl, valOf(s)));

function devCard(node, dev, ctx) {
  const rows = dev ? rowsFor(dev, node, ctx) : [];
  const list = rows.map(({ ctl, s }) => `<div><dt>${e(ctl.name)}</dt><dd>${e(D.plain(D.tut.tx(valText(ctl, s))))}</dd></div>`).join('');
  const styleNote = !rows.length && !node.note && dev && dev.styles && dev.styles[ctx.style] ? `${STYLES[ctx.style].name}: ${dev.styles[ctx.style].note}` : '';
  const note = node.note || styleNote;
  return `<a class="d-tdev" href="${e(D.tut.deviceHref(node.dev))}" title="Все ручки ${e(NAME[node.dev] || node.dev)}">
    <b>${e(NAME[node.dev] || node.dev)}</b>${list ? `<dl>${list}</dl>` : ''}${note ? `<span>${e(D.plain(D.tut.tx(note)))}</span>` : ''}</a>`;
}
async function chain(b, ctx) {
  const devs = await Promise.all(b.nodes.map(n => loadDev(n.dev)));
  return `<div class="d-tchain">${b.nodes.map((n, i) => devCard(n, devs[i], ctx)).join('<span class="d-tarr" aria-hidden="true">→</span>')}</div>
    <p class="d-note">Клик по устройству: все его ручки в справочнике.</p>`;
}

/* громкость под киком: 4 удара на такт, проседает и за восьмую возвращается */
function duck(b, ctx) {
  const Wd = 640, H = 70, beat = Wd / 4;
  const relMs = b.release ? b.release : Math.round(60000 / ctx.bpm / 2);
  const relW = Math.min(beat * 0.95, (relMs / (60000 / ctx.bpm)) * beat);
  const depth = b.depth || 0.8, loud = 6, low = loud + depth * (H - 12);
  let d = `M0 ${loud}`;
  for (let i = 0; i < 4; i++) {
    const x = i * beat;
    d += ` L${x} ${loud} L${x + 2} ${low} Q${(x + relW * 0.55).toFixed(1)} ${low} ${(x + relW).toFixed(1)} ${loud} L${x + beat} ${loud}`;
  }
  const kicks = Array.from({ length: 4 }, (_, i) => `<circle cx="${i * beat + 6}" cy="${H + 12}" r="5" fill="${D.PART_COLOR ? D.PART_COLOR.kick : '#4f8cff'}"/>`).join('');
  return `<div class="d-tduck"><svg viewBox="0 0 ${Wd} ${H + 22}" preserveAspectRatio="none" role="img" aria-label="Громкость под киком">
    <path d="${d}" fill="none" stroke="#ffc93c" stroke-width="3"/>${kicks}</svg>
    <div class="d-tduck-lab"><span>громкость</span><span>● удары кика · Release около ${e(relMs)} ms при ${e(ctx.bpm)} BPM</span></div></div>`;
}

function shot(b) {
  const marks = b.marks || [];
  return `<figure class="d-tshot"><a href="${e(b.src)}" target="_blank" rel="noopener" style="aspect-ratio:${e(b.w)} / ${e(b.h)}" title="Открыть крупно">
      <img src="${e(b.src)}" alt="${e(b.alt || 'Кадр Serum 2')}" loading="lazy" width="${e(b.w)}" height="${e(b.h)}">
      ${marks.map((m, i) => `<i style="left:${m.x}%;top:${m.y}%;width:${m.w}%;height:${m.h}%"><b>${i + 1}</b></i>`).join('')}</a>
    ${marks.length ? `<ol>${marks.map((m, i) => `<li><b>${i + 1}</b>${e(D.plain(D.tut.tx(m.label)))}</li>`).join('')}</ol>` : ''}
    ${b.note ? `<figcaption class="d-note">${e(D.plain(b.note))}</figcaption>` : ''}</figure>`;
}
const rowsTable = (head, rows, why) => `<div class="d-trows"><div class="d-trows-h">${head}</div>
  ${rows.map(([k, v]) => `<div><span>${e(D.plain(k))}</span><b>${e(D.plain(D.tut.tx(v)))}</b></div>`).join('')}${why ? `<p class="d-note">${e(D.plain(why))}</p>` : ''}</div>`;
const serumRows = b => rowsTable(`<b>Serum 2</b>${b.sub ? ` · ${e(D.plain(b.sub))}` : ''}`, b.rows);
/* рецепт Serum 2 для партии под жанр (data/parts-plugins.js) */
function serumPart(part, ctx) {
  const g = (typeof PART_GUIDE !== 'undefined' ? PART_GUIDE : {})[part];
  const all = (g && g.make ? g.make : []).filter(m => m.kind === 'serum');
  const r = all.find(m => !m.styles || m.styles.includes(ctx.style)) || all[0];
  return r ? rowsTable(`<b>${e(D.plain(r.tool))}</b> · ${e(D.plain(r.title))}`, r.params, r.why) : '';
}
const hasSerum = part => !!part && typeof PART_GUIDE !== 'undefined' && (PART_GUIDE[part]?.make || []).some(m => m.kind === 'serum');

/* карта трека: какие партии в каких частях */
function blocks(b) {
  const pct = x => `${(x / b.bars) * 100}%`;
  const secs = (b.sections || []).map(([name, start, len]) => `<span style="left:${pct(start)};width:${pct(len)}">${e(name)}</span>`).join('');
  const rows = b.rows.map(r => `<div class="d-tbrow"><span>${e(r.label)}</span><div>${r.on.map(([s, len]) => `<i style="left:${pct(s)};width:${pct(len)};background:${e(r.color || '#ffc93c')}"></i>`).join('')}</div></div>`).join('');
  return `<div class="d-tblocks"><div class="d-tbrow d-tbhead"><span></span><div>${secs}</div></div>${rows}${b.note ? `<p class="d-note">${e(D.plain(b.note))}</p>` : ''}</div>`;
}

async function block(b, ctx) {
  const R = { duck, shot, blocks, serumrows: serumRows, serum: x => serumPart(x.part, ctx) };
  const body = b.type === 'chain' ? await chain(b, ctx) : R[b.type] ? R[b.type](b, ctx) : '';
  if (!body) return '';
  const title = b.title ? `<div class="d-eyebrow" style="margin-bottom:8px">${e(D.plain(D.tut.tx(b.title)))}</div>` : '';
  return `<div class="d-vis d-tvis">${title}${body}</div>`;
}
/* схемы урока: свои (visual) или цепочка из devices со значениями под партию и жанр */
function blocksOf(t) {
  if (t.visual) return t.visual;
  return t.devices.length ? [{ type: 'chain', title: 'Цепочка: значения под твой жанр', nodes: t.devices.map(dev => ({ dev, part: t.part })) }] : [];
}

D.tutVis = { block, blocksOf, serumPart, hasSerum, NAME };
})();
