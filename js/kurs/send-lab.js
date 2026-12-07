/* Новый дизайн (макет): лаборатория «Один реверб на всех» для урока «Посылы» (sends). Звук — мини-трек лаборатории
   (D.lab.baseRender().stems, js/lab/lab-core.js), играет в WebAudio: каждая партия идёт сухой на мастер и через Send
   на Return A: Predelay → Reverb (свёртка с шумом, который затухает на 60 dB за Decay) → Low Cut → High Cut → мастер.
   Ручки меняют звук сразу. Над ручками — что звучит в хвосте Return A по этажам.
   Цифры: Decay и Predelay по партиям, Low Cut 200–400 Hz и High Cut 8–10 kHz после реверба — data/devices/reverb.js,
   точные 300 Hz и 9 kHz — пресет EQ Eight для Return (eq-eight.js, mixbus), как на схеме урока под лабораторией;
   клэп в реверб около −15 dB «на слух», кик сухой — data/devices/drum-rack.js; кик в румбл около −10 dB — reverb.js (kick);
   у профи Low Cut на Return — ref/research/projects/als_stats.md (373 из 401 EQ, медиана 200 Hz).
   Громкость Send пэда и плака в источниках числом не задана: в лаборатории это стартовая точка, так и подписано. */
(function () {
'use strict';
const D = window.D, e = D.esc;
const PARTS = [{ id: 'pad', t: 'Пэд' }, { id: 'clap', t: 'Клэп' }, { id: 'pluck', t: 'Плак' }, { id: 'kick', t: 'Кик' }];
const LOW_CUT = 300, HIGH_CUT = 9000, OFF_DB = -40, MASTER = 0.6;   /* EQ Eight на Return: data/devices/eq-eight.js (mixbus), 12 dB/oct как у фильтра WebAudio */
const START = { pad: -12, clap: -15, pluck: -15, kick: OFF_DB, decay: 1.5, predelay: 20, lc: true, hc: true };
const BANDS = [['Саб', 20, 60], ['Низ', 60, 250], ['Середина', 250, 2000], ['Верх', 2000, 6000], ['Воздух', 6000, 20000]];
const NB = ' ';
const dbTxt = v => (v <= OFF_DB ? `−∞${NB}dB` : `${v < 0 ? '−' : ''}${Math.abs(v)}${NB}dB`);
const gainOf = v => (v <= OFF_DB ? 0 : Math.pow(10, v / 20));
const amount = v => (v <= OFF_DB ? 'нет, сухо' : v < -24 ? 'чуть-чуть' : v < -12 ? 'немного' : v < -6 ? 'заметно' : 'много');
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);

let ac = null, current = null;
function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ac) ac = new AC();
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
/* хвост реверба: стерео шум, громкость падает на 60 dB за decay секунд */
function impulse(ctx, decay) {
  const n = Math.round(ctx.sampleRate * Math.min(decay * 1.1, 9)), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(10, (-3 * i) / (ctx.sampleRate * decay));
  }
  return ir;
}

/* фразы под ручками: [зона, текст]; зона ok — в самый раз, low — смотри, over — перебор */
function kickSay(s) {
  if (s.kick <= OFF_DB) return null;
  return s.lc
    ? ['low', 'Кик в общем реверб: Low Cut срезал его низ, в хвосте остался щелчок. Гид держит кик сухим (Drum Rack: «клэп в пространстве, кик сухой»). Кик шлют в отдельный реверб только ради техно-румбла: урок «Техно-румбл из кика».']
    : ['over', 'Кик в реверб без Low Cut: в хвосте загорелись саб и низ (картинка сверху), хвост гудит и мутит низ микса.'];
}
function decaySay(d) {
  const ok = d >= 0.8 && d <= 8;
  const t = `Decay ${d}${NB}s. Гид: клэпу 0.8–1.5${NB}s («пространство без мути»), плаку 1–2${NB}s, пэду 3–8${NB}s.`;
  return [ok ? 'ok' : 'low', ok ? t : `${t} Сейчас ${d < 0.8 ? 'короче' : 'длиннее'}, чем гид советует любой партии.`];
}
function verdicts(s) {
  const sent = PARTS.filter(p => s[p.id] > OFF_DB);
  if (!sent.length) return [['low', 'Все Send на −∞: реверба нет. Партии сухие, у каждой своё «нигде». Подними Send у пэда и клэпа.']];
  const out = [];
  const k = kickSay(s);
  if (k) out.push(k);
  if (!s.lc) out.push(['over', `Low Cut на Return выключен: низ хвостов копится и мутит микс. Гид: после реверба Low Cut 200–400${NB}Hz. У профи он стоит на 373 из 401 EQ на Return, чаще всего на 200${NB}Hz.`]);
  if (!s.hc) out.push(['low', `High Cut на Return выключен: хвост ярче, на верхах шипит. Гид: High Cut 8–10${NB}kHz после реверба.`]);
  const room = sent.filter(p => p.id !== 'kick');   /* кик уже разобран своей фразой выше */
  if (room.length) out.push(['ok', `В реверб: ${room.map(p => `${lower(p.t)} ${amount(s[p.id])}`).join(', ')}. Все в одной «комнате»: микс цельнее (урок).`]);
  out.push(decaySay(s.decay));
  if (!s.predelay) out.push(['low', `Predelay 0: хвост начинается вместе с ударом и размывает его. Гид: клэпу 10–20${NB}ms, плаку 20–30${NB}ms.`]);
  return out;
}

D.sendLab = function (host) {
  if (current) current.stop();
  const s = { ...START };
  host.innerHTML = `<div class="d-glab d-slab">
    <div class="d-vis" style="margin:0"><div class="d-ab-row"><button class="d-play" aria-label="Слушать">${D.icon.play}</button>
      <span class="d-muted d-small d-slab-hint">Мини-трек, 8 партий. В реверб уходят только партии, у которых поднят Send.</span></div>
      <canvas class="d-slab-cv" height="150" aria-label="Что звучит в хвосте реверба по этажам"></canvas>
      <div class="d-vis-cap"><span>Return A: что звучит в хвосте реверба</span><span class="d-slab-cut"></span></div></div>
    <div class="d-glab-ctl">
      ${PARTS.map(p => `<label class="d-glab-k" data-k="${p.id}"><span><b>Send: ${e(p.t)}</b><em></em></span>
        <input type="range" min="${OFF_DB}" max="0" step="1" aria-label="Send ${e(p.t)}"><small></small></label>`).join('')}
      <label class="d-glab-k" data-k="decay"><span><b>Decay</b><em></em></span><input type="range" min="0.5" max="8" step="0.1" aria-label="Decay"><small>Длина хвоста: за сколько он затихает на 60 dB</small></label>
      <label class="d-glab-k" data-k="predelay"><span><b>Predelay</b><em></em></span><input type="range" min="0" max="60" step="1" aria-label="Predelay"><small>Пауза перед хвостом: удар остаётся чётким</small></label>
      <div class="d-glab-pat"><label class="d-glab-roll"><input type="checkbox" data-t="lc"> Low Cut на Return (${LOW_CUT}${NB}Hz)</label>
        <label class="d-glab-roll"><input type="checkbox" data-t="hc"> High Cut на Return (${HIGH_CUT / 1000}${NB}kHz)</label></div>
      <div class="d-glab-pre"><span class="d-eyebrow">Готовые варианты</span><div class="d-presets">
        <button class="d-preset" data-pre="start">Пэд, клэп и плак в одной комнате</button>
        <button class="d-preset" data-pre="dry">Сухо: все Send на −∞</button>
        <button class="d-preset bad" data-pre="mud">Перебор: кик в реверб, без Low Cut</button></div></div>
      <p class="d-note d-slab-note">Громкость Send гид числом почти не задаёт: клэпу «около −15${NB}dB, на слух». У пэда и плака здесь стартовая точка лаборатории, доводи на слух.</p>
    </div>
    <div class="d-glab-say"></div></div>`;
  const $ = q => host.querySelector(q), cv = $('.d-slab-cv');
  let g = null, raf = 0, irTimer = 0;

  function build() {
    const ctx = audio();
    if (!ctx || !D.lab) return null;
    const base = D.lab.baseRender(), SR = D.lab.SR;
    const master = ctx.createGain(); master.gain.value = MASTER; master.connect(ctx.destination);
    const ret = ctx.createGain(), pre = ctx.createDelay(0.2), conv = ctx.createConvolver();
    const lc = ctx.createBiquadFilter(), hc = ctx.createBiquadFilter(), an = ctx.createAnalyser();
    lc.type = 'highpass'; hc.type = 'lowpass'; lc.Q.value = hc.Q.value = Math.SQRT1_2; an.fftSize = 4096;   /* ровный срез без горба */
    ret.connect(pre); pre.connect(conv); conv.connect(lc); lc.connect(hc); hc.connect(master); hc.connect(an);
    const t0 = ctx.currentTime + 0.05, sends = {}, srcs = [];
    D.lab.L.IDS.forEach(id => {
      const y = base.stems[id], buf = ctx.createBuffer(1, y.length, SR);
      buf.copyToChannel(y, 0);
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      src.connect(master);
      if (PARTS.some(p => p.id === id)) { const sg = ctx.createGain(); sg.gain.value = 0; src.connect(sg); sg.connect(ret); sends[id] = sg; }
      src.start(t0); srcs.push(src);
    });
    conv.buffer = impulse(ctx, s.decay);
    return { ctx, master, pre, conv, lc, hc, an, sends, srcs, decay: s.decay };
  }
  /* громкости и фильтры — сразу; новый хвост — через 150 ms после последнего движения Decay (без щелчков при перетаскивании) */
  function apply() {
    if (!g) return;
    const t = g.ctx.currentTime;
    PARTS.forEach(p => g.sends[p.id].gain.setTargetAtTime(gainOf(s[p.id]), t, 0.02));
    g.pre.delayTime.setTargetAtTime(s.predelay / 1000, t, 0.02);
    g.lc.frequency.setTargetAtTime(s.lc ? LOW_CUT : 10, t, 0.02);
    g.hc.frequency.setTargetAtTime(s.hc ? HIGH_CUT : 20000, t, 0.02);
    if (g.decay === s.decay) return;
    clearTimeout(irTimer);
    irTimer = setTimeout(() => { if (g) { g.conv.buffer = impulse(g.ctx, s.decay); g.decay = s.decay; } }, 150);
  }
  function levels() {
    if (!g || g.ctx.state !== 'running') return BANDS.map(() => -100);
    const f = new Float32Array(g.an.frequencyBinCount), hz = g.ctx.sampleRate / g.an.fftSize;
    g.an.getFloatFrequencyData(f);
    return BANDS.map(([, a, b]) => {
      let m = -100;
      for (let i = Math.ceil(a / hz); i <= Math.min(f.length - 1, Math.floor(b / hz)); i++) m = Math.max(m, f[i]);
      return m;
    });
  }
  function draw() {
    const w = Math.max(260, cv.clientWidth), h = 150, c = cv.getContext('2d'), bw = w / BANDS.length;
    if (cv.width !== w) cv.width = w;
    c.clearRect(0, 0, w, h);
    levels().forEach((db, i) => {
      const v = Math.max(0, Math.min(1, (db + 100) / 70)), bh = v * (h - 30);
      c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(i * bw + 6, 8, bw - 12, h - 30);
      c.fillStyle = i < 2 && v > 0.15 && !s.lc ? '#dc3c3d' : '#ffc93c'; c.fillRect(i * bw + 6, h - 22 - bh, bw - 12, bh);
      c.fillStyle = '#9290a2'; c.font = '12px Manrope, sans-serif'; c.textAlign = 'center'; c.fillText(BANDS[i][0], i * bw + bw / 2, h - 6);
    });
    if (g) raf = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(raf); clearTimeout(irTimer);
    if (g) {
      g.srcs.forEach(x => { try { x.stop(); } catch { /* источник уже остановлен */ } });
      g.master.disconnect(); g = null;
    }
    if (host.isConnected) { $('.d-play').innerHTML = D.icon.play; $('.d-play').setAttribute('aria-label', 'Слушать'); draw(); }
  }
  function start() {
    g = build();
    if (!g) { $('.d-slab-hint').textContent = 'Звук в этом браузере не поддерживается.'; return; }
    apply();
    $('.d-play').innerHTML = D.icon.stop; $('.d-play').setAttribute('aria-label', 'Стоп');
    draw();
  }
  function paint() {
    PARTS.forEach(p => {
      const box = host.querySelector(`[data-k="${p.id}"]`);
      box.querySelector('input').value = String(s[p.id]);
      box.querySelector('em').textContent = dbTxt(s[p.id]);
      box.querySelector('small').textContent = `В реверб: ${amount(s[p.id])}`;
    });
    host.querySelector('[data-k="decay"] input').value = String(s.decay);
    host.querySelector('[data-k="decay"] em').textContent = `${s.decay}${NB}s`;
    host.querySelector('[data-k="predelay"] input').value = String(s.predelay);
    host.querySelector('[data-k="predelay"] em').textContent = `${s.predelay}${NB}ms`;
    host.querySelectorAll('[data-t]').forEach(x => { x.checked = !!s[x.dataset.t]; });
    $('.d-slab-cut').textContent = `Low Cut ${s.lc ? `${LOW_CUT}${NB}Hz` : 'выкл'} · High Cut ${s.hc ? `${HIGH_CUT / 1000}${NB}kHz` : 'выкл'}`;
    $('.d-glab-say').innerHTML = verdicts(s).map(([k, t]) => `<p class="d-verdict"><i class="${k}">${k === 'ok' ? 'в самый раз' : k === 'over' ? 'перебор' : 'смотри'}</i><span>${e(t)}</span></p>`).join('');
    apply();
    if (!g) draw();
  }
  host.addEventListener('input', ev => {
    const k = ev.target.closest('[data-k]');
    if (k) { s[k.dataset.k] = +ev.target.value; paint(); return; }
    if (ev.target.dataset.t) { s[ev.target.dataset.t] = ev.target.checked; paint(); }
  });
  host.addEventListener('click', ev => {
    if (ev.target.closest('.d-play')) { if (g) stop(); else start(); return; }
    const pre = ev.target.closest('[data-pre]');
    if (!pre) return;
    if (pre.dataset.pre === 'start') Object.assign(s, START);
    if (pre.dataset.pre === 'dry') PARTS.forEach(p => { s[p.id] = OFF_DB; });
    if (pre.dataset.pre === 'mud') Object.assign(s, { kick: -10, lc: false, hc: false });
    paint();
  });
  current = { stop };
  paint();
  return current;
};
D.sendLab.has = id => id === 'sends';
/* оболочка урока при смене шага глушит звук */
D.sendLab.stop = () => { if (current) current.stop(); };
})();
