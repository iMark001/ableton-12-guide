/* Новый дизайн (макет): шаблон урока. Один шаг на экране: Зачем · Послушай · Сделай в Live · Как у профи · Проверь себя.
   Слева «Где я» (модуль, уроки, шаги, слова урока), сверху полоска шагов, на телефоне снизу «Назад / Дальше».
   cfg: { key, chapter, crumb:[{t,href}], title, promise, meta:[html], steps:[{label,title,render(el,api)}], rail:{module,lessons,words,ref}, next:{t,href} } */
(function () {
'use strict';
const D = window.D = window.D || {};

D.shell = function (host, cfg) {
  const e = D.esc;
  const st = D.store.get(cfg.key, { cur: 0, done: [] });
  const fromHash = /#s(\d)/.exec(location.hash);
  let cur = fromHash ? Math.min(cfg.steps.length - 1, +fromHash[1] - 1) : Math.min(st.cur || 0, cfg.steps.length - 1);
  const done = new Set(st.done || []);
  const save = () => D.store.set(cfg.key, { cur, done: [...done] });

  const crumb = cfg.crumb.map(c => c.href ? `<a href="${e(c.href)}">${e(c.t)}</a>` : `<span>${e(c.t)}</span>`).join('<span aria-hidden="true">›</span>');
  host.innerHTML = `<div class="d-wrap d-lesson">
    <aside class="d-rail" aria-label="Где я"></aside>
    <main>
      <div class="d-lhead">
        <div class="d-crumb">${crumb}</div>
        <h1>${e(cfg.title)}</h1>
        <p class="d-promise">${e(cfg.promise)}</p>
        <div class="d-meta">${(cfg.meta || []).join('')}</div>
      </div>
      <nav class="d-steps" aria-label="Шаги урока"></nav>
      <section class="d-step" aria-live="polite">
        <div class="d-step-h"><span class="d-step-n"></span><h2></h2></div>
        <div class="d-step-body"></div>
        <div class="d-step-nav"></div>
      </section>
      <div class="d-mobile-nav"></div>
    </main></div>`;
  const $ = s => host.querySelector(s);
  const body = $('.d-step-body');

  function rail() {
    const r = cfg.rail;
    const les = r.lessons.map((l, i) => {
      const now = !!l.now;
      const sub = now ? `<div class="d-substeps">${cfg.steps.map((s, k) => `<button data-go="${k}" class="${k === cur ? 'on' : ''} ${done.has(k) ? 'done' : ''}"><i></i>${e(s.label)}</button>`).join('')}</div>` : '';
      return `<a class="d-les ${now ? 'now' : ''}" href="${e(l.href || '#')}"><span class="d-tick">${l.done ? '✓' : i + 1}</span><span>${e(l.t)}</span></a>${sub}`;
    }).join('');
    const words = r.words.map(id => { const w = D.WORDS[id]; return w ? `<div><b>${e(w[0])}</b><span>${e(w[1])}</span></div>` : ''; }).join('');
    $('.d-rail').innerHTML = `<div class="d-rail-box"><div class="d-eyebrow">${e(cfg.chapter)}</div><h4>${e(r.module)}</h4>${les}</div>
      ${words ? `<details class="d-rail-box"><summary class="d-small" style="cursor:pointer;font-weight:700">Слова этого урока</summary><div class="d-words" style="margin-top:10px">${words}</div></details>` : ''}
      ${r.ref ? `<a class="d-rail-box d-small" style="text-decoration:none;display:block" href="${e(r.ref.href)}"><span class="d-eyebrow">Справочник</span><br><b>${e(r.ref.t)}</b> →</a>` : ''}`;
  }
  function bar() {
    $('.d-steps').innerHTML = cfg.steps.map((s, k) => `<button data-go="${k}" class="${k === cur ? 'on' : ''} ${done.has(k) ? 'done' : ''}" aria-current="${k === cur ? 'step' : 'false'}"><i></i><span>${k + 1}<span class="lbl">. ${e(s.label)}</span></span></button>`).join('');
  }
  function navs() {
    const prev = cur > 0 ? `<button class="d-btn d-btn--ghost" data-go="${cur - 1}">← ${e(cfg.steps[cur - 1].label)}</button>` : '<span></span>';
    const last = cur === cfg.steps.length - 1;
    const next = last ? `<a class="d-btn d-btn--main" href="${e(cfg.next.href)}">${e(cfg.next.t)} →</a>` : `<button class="d-btn d-btn--main" data-go="${cur + 1}" data-done="1">Дальше: ${e(cfg.steps[cur + 1].label)} →</button>`;
    $('.d-step-nav').innerHTML = prev + next;
    $('.d-mobile-nav').innerHTML = `${cur > 0 ? `<button class="d-btn d-btn--ghost d-btn--sm" data-go="${cur - 1}">← Назад</button>` : '<span></span>'}
      <span>Шаг ${cur + 1} из ${cfg.steps.length}</span>
      ${last ? `<a class="d-btn d-btn--main d-btn--sm" href="${e(cfg.next.href)}">Следующий урок →</a>` : `<button class="d-btn d-btn--main d-btn--sm" data-go="${cur + 1}" data-done="1">Дальше →</button>`}`;
  }
  const api = {
    markDone(k = cur) { done.add(k); save(); bar(); rail(); },
    doneCount: () => done.size,
    total: cfg.steps.length,
    go,
  };
  function go(k, scroll = true) {
    if (D.snd) D.snd.stop();
    cur = Math.max(0, Math.min(cfg.steps.length - 1, k));
    const s = cfg.steps[cur];
    $('.d-step-n').textContent = String(cur + 1);
    $('.d-step-h h2').textContent = s.title;
    const el = document.createElement('div');        /* новый контейнер: старые обработчики шага видят, что он отключён */
    body.replaceChildren(el);
    s.render(el, api);
    if (D.glue) D.glue(el);
    bar(); rail(); navs(); save();
    history.replaceState(null, '', '#s' + (cur + 1));
    if (scroll) { const t = host.querySelector('.d-steps').getBoundingClientRect().top + scrollY - 70; if (scrollY > t) scrollTo({ top: t }); }
  }
  host.addEventListener('click', ev => {
    const b = ev.target.closest('[data-go]');
    if (!b) return;
    if (b.dataset.done) { done.add(cur); }
    go(+b.dataset.go);
  });
  go(cur, false);
  return api;
};

/* общие куски шагов */
D.ui = {
  one: html => `<p class="d-one">${html}</p>`,
  call(kind, title, text) {
    const ico = { live: 'L', pro: 'P', bad: '!' }[kind];
    return `<div class="d-call d-call--${kind}"><span class="d-ico">${ico}</span><b>${D.esc(title)}</b><p>${text}</p></div>`;
  },
  more(summary, html) { return `<details class="d-more"><summary>${D.esc(summary)}</summary><div>${html}</div></details>`; },
  /* шаги «Сделай в Live»: [{do, see}] , key — где хранить галочки */
  doList(items, key) {
    const ticks = new Set(D.store.get(key, []));
    return `<ol class="d-do" data-key="${D.esc(key)}">${items.map((it, i) => `<li class="${ticks.has(i) ? 'done' : ''}" data-i="${i}">
      <button class="d-check" aria-label="Отметить: сделал" aria-pressed="${ticks.has(i)}">✓</button>
      <div><div class="d-do-act">${it.do}</div><div class="d-see">${D.esc(it.see)}</div>${it.extra || ''}</div></li>`).join('')}</ol>`;
  },
  bindDo(root) {
    root.querySelectorAll('.d-do').forEach(ol => ol.addEventListener('click', ev => {
      const b = ev.target.closest('.d-check'); if (!b) return;
      const li = b.closest('li'); const on = !li.classList.contains('done');
      li.classList.toggle('done', on); b.setAttribute('aria-pressed', String(on));
      const key = ol.dataset.key;
      D.store.set(key, [...ol.querySelectorAll('li.done')].map(x => +x.dataset.i));
    }));
  },
  /* вопрос с мгновенным ответом: {q, opts:[...], right, why} */
  quiz(list) {
    return `<div class="d-quiz">${list.map((q, i) => `<div class="d-q" data-q="${i}" data-right="${q.right}"><p>${D.esc(q.q)}</p>
      <div class="d-opts">${q.opts.map((o, k) => `<button data-k="${k}">${D.esc(o)}</button>`).join('')}</div>
      <div class="d-ans" hidden>${D.esc(q.why)}</div></div>`).join('')}</div>`;
  },
  bindQuiz(root) {
    root.querySelectorAll('.d-q').forEach(q => q.addEventListener('click', ev => {
      const b = ev.target.closest('button[data-k]'); if (!b) return;
      const right = +q.dataset.right;
      q.querySelectorAll('button[data-k]').forEach(x => x.classList.remove('right', 'wrong'));
      b.classList.add(+b.dataset.k === right ? 'right' : 'wrong');
      if (+b.dataset.k !== right) q.querySelector(`button[data-k="${right}"]`).classList.add('right');
      const a = q.querySelector('.d-ans'); a.hidden = false;
      a.textContent = (+b.dataset.k === right ? 'Верно. ' : 'Не совсем. ') + a.textContent.replace(/^(Верно\. |Не совсем\. )/, '');
    }));
  },
  doneBox(api, nextT, nextHref) {
    return `<div class="d-done-box"><span class="d-small d-muted">Сделано шагов: <b style="color:var(--c-text)">${api.doneCount()} из ${api.total}</b></span>
      <a class="d-btn d-btn--main" href="${D.esc(nextHref)}">Урок пройден. ${D.esc(nextT)} →</a></div>`;
  },
};
})();
