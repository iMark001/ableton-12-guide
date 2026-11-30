/* «Меняю тональность» (шаг 3): куда перейти внутри трека → ответ одной строкой, «как» и «когда»,
   одна клавиатура новой тональности (жёлтые = жми, «нов» — клавиша, которая поменялась). */
(function () {
'use strict';
const MP = window.MidiPage, U = MP.ui, M = window.MusicCore, K = window.KeyCore;
const STORE = 'abl-change';
let el = null, unsub = null;
const B = () => MP.keybar;
const st = { id: (() => { try { return sessionStorage.getItem(STORE) || 'up5'; } catch (_) { return 'up5'; } })() };

function render() {
  if (!el) return;
  const key = U.state.key, list = K.keyChangeTargets(key), T = KEY_RULES.change;
  const t = list.find(x => x.id === st.id) || list[0];
  const target = { root: t.root, scale: t.scale }, nn = B().names(target);
  const chips = list.map(x => `<button class="chip ${x.id === t.id ? 'on' : ''}" data-target="${x.id}">${U.esc(B().keyLong(x))} <small>${U.esc(T.targets[x.id].say)}</small></button>`).join('');
  const how = t.pitch ? B().fill(T.how, { n: B().shiftText(t.pitch) }) : B().fill(T.howSame, { root: nn.root });
  const badges = Object.fromEntries(t.in.map(pc => [pc, 'нов']));
  el.innerHTML = `<section class="step s3">
    <h2><span class="stepn">3</span>Куда перейти?</h2>
    <div class="chips ch-targets">${chips}</div>
    ${B().answer({
      icon: '🔀', say: `Перейди в ${B().keyLong(target)}: ${T.targets[t.id].say}`,
      sub: `${U.esc(how)}<br>${U.esc(T.when)}`,
      keys: `${B().twoColor({ from: B().LOW, pcs: M.scalePcs(target.root, target.scale), star: M.mod12(target.root), badges })}
        <p class="muted small">Жёлтые — клавиши новой тональности, ★ — её главная нота (${U.esc(nn.root)})${t.in.length ? ', «нов» — клавиша, которой раньше не было' : ''}.</p>`,
      more: `<ul class="pp-rule">${T.more.map(x => `<li>${U.esc(x)}</li>`).join('')}</ul>`,
    })}
  </section>`;
}
function onClick(e) {
  const t = e.target.closest('[data-target]'), k = e.target.closest('[data-m]');
  if (k) { B().playNote(k.dataset.m); return; }
  if (!t) return;
  st.id = t.dataset.target;
  try { sessionStorage.setItem(STORE, st.id); } catch (_) { /* без памяти */ }
  render();
}

MP.tabs.change = {
  title: 'Меняю тональность',
  render(host) { el = host; host.addEventListener('click', onClick); unsub = U.onKey(render); render(); },
  destroy() { if (unsub) unsub(); unsub = null; el = null; },
};
})();
