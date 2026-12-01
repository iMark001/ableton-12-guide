/* Данные страницы «Жанры» (data/genres/*.js): схема, числа, сетки, аранжировка, русский текст, без имён артистов */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const files = readdirSync(new URL('data/genres/', root)).filter(f => /^[a-z]+\.js$/.test(f) && f !== 'index.js').sort();
const ctx = vm.createContext({});
for (const f of ['data/core.js', 'data/catalog.js', 'data/genres/index.js', ...files.map(f => `data/genres/${f}`)]) vm.runInContext(read(f), ctx);
const json = v => JSON.parse(JSON.stringify(v));
const { STYLES, CATALOG, GENRES, GENRE_SOUNDS, GENRE_EXTRA_DEVICES } = json(vm.runInContext('({ STYLES, CATALOG, GENRES, GENRE_SOUNDS, GENRE_EXTRA_DEVICES })', ctx));
const DEVICES = new Set([...CATALOG.map(d => d.name.toLowerCase()), ...GENRE_EXTRA_DEVICES.map(d => d.toLowerCase())]);
const BANNED = [/bonobo/i, /burial/i, /\beno\b/i, /ostgut/i, /semantica/i, /delsin/i, /dozzy/i, /rrose/i, /mj cole/i, /todd edwards/i,
  /\bel-b\b/i, /nightmares on wax/i, /thievery/i, /stars of the lid/i, /\b12k\b/i, /basic channel/i, /maurizio/i, /villalobos/i,
  /kerri chandler/i, /larry heard/i, /moodymann/i, /black coffee/i, /kabza/i, /massive attack/i, /portishead/i, /tricky/i, /aphex/i,
  /youtube/i, /instagram/i, /fred again/i];
const SIG = ['Темп', 'Свинг', 'Тональность', 'Главное в звуке', 'Динамика', 'Стерео'];
const allStrings = (v, out = []) => {
  if (typeof v === 'string') out.push(v);
  else if (v && typeof v === 'object') Object.values(v).forEach(x => allStrings(x, out));
  return out;
};
const subs = Object.entries(GENRES).flatMap(([g, { subs: list }]) => list.map(s => ({ g, s })));

test('файлы жанров: id жанра из STYLES, файл = жанр', () => {
  for (const f of files) assert.ok(GENRES[f.replace('.js', '')], `${f}: нет genreAdd('${f.replace('.js', '')}')`);
  for (const g of Object.keys(GENRES)) assert.ok(STYLES[g], `неизвестный жанр ${g}`);
});

test('оттенки: поля, темп, звучание из 6 строк', () => {
  for (const { g, s } of subs) {
    const id = `${g}/${s.id}`;
    assert.match(s.id, /^[a-z0-9-]+$/, id);
    assert.ok(s.name && s.summary && s.summary.length <= 260, `${id}: name/summary`);
    assert.ok(Array.isArray(s.bpm) && s.bpm[0] < s.bpm[1] && s.bpmMain >= s.bpm[0] && s.bpmMain <= s.bpm[1], `${id}: bpm`);
    assert.ok(Number.isFinite(s.swing) && (s.swing === 0 || (s.swing >= 50 && s.swing <= 75)), `${id}: swing в % MPC`);
    assert.deepEqual(s.sig.map(r => r[0]), SIG, `${id}: строки звучания`);
    if (s.assembled) assert.ok(Array.isArray(s.from) && s.from.length, `${id}: собранный жанр — откуда`);
    else assert.match(s.src, /^[a-z0-9-]+$/, `${id}: src`);
  }
  for (const [g, { subs: list }] of Object.entries(GENRES)) assert.equal(list.filter(s => s.default).length, 1, `${g}: ровно один оттенок по умолчанию`);
});

test('элементы: Загрузи (устройства Live 12) / Поставь / Должен услышать', () => {
  for (const { g, s } of subs) {
    assert.ok(s.elements.length >= 5, `${g}/${s.id}: элементов меньше 5`);
    for (const e of s.elements) {
      const id = `${g}/${s.id}: ${e.title}`;
      assert.ok(e.title && e.hear && e.set.length >= 2 && e.load.length >= 1, id);
      for (const d of e.load) assert.ok(DEVICES.has(d.toLowerCase()), `${id}: «${d}» нет среди устройств Live 12`);
    }
  }
});

test('барабаны: сетки X/x/g/r/., длина = шаги, звуки плеера', () => {
  for (const { g, s } of subs) {
    assert.ok(s.drums.length >= 1, `${g}/${s.id}: нет сеток`);
    for (const d of s.drums) {
      assert.ok([16, 32].includes(d.steps), `${g}/${s.id}: steps`);
      for (const r of d.rows) {
        assert.match(r.pattern, /^[Xxgr.]+$/, `${g}/${s.id}: ${r.name}`);
        assert.equal(r.pattern.length, d.steps, `${g}/${s.id}: ${r.name} длина`);
        assert.ok(GENRE_SOUNDS.includes(r.sound), `${g}/${s.id}: звук ${r.sound}`);
      }
    }
  }
});

test('аранжировка: разделы подряд от 0 до конца, блоки внутри трека', () => {
  for (const { g, s } of subs) {
    const a = s.arrange, id = `${g}/${s.id}`;
    assert.ok(a.bars >= 32 && a.bars % 8 === 0, `${id}: bars`);
    let at = 0;
    for (const [name, from, to] of a.sections) { assert.ok(name && from === at && to > from, `${id}: раздел ${name}`); at = to; }
    assert.equal(at, a.bars, `${id}: разделы не доходят до конца`);
    assert.ok(a.lanes.length >= 3, `${id}: дорожек меньше 3`);
    for (const [name, blocks] of a.lanes) for (const [from, to] of blocks) assert.ok(from >= 0 && to <= a.bars && from < to, `${id}: ${name} ${from}–${to}`);
  }
});

test('сведение и ошибки на месте', () => {
  for (const { g, s } of subs) {
    assert.ok(s.mix.length >= 4 && s.mix.every(r => r[0] && r[1]), `${g}/${s.id}: mix`);
    assert.ok(s.mistakes.length >= 4 && s.mistakes.every(r => r[0] && r[1]), `${g}/${s.id}: mistakes`);
  }
});

test('тексты по-русски, без HTML и имён артистов', () => {
  for (const { g, s } of subs) {
    const texts = [s.summary, ...s.sig.map(r => r[1]), ...s.elements.flatMap(e => [e.title, e.hear]), ...s.mix.map(r => r[1]), ...s.mistakes.flat()];
    for (const t of texts) assert.match(t, /[а-яё]/i, `${g}/${s.id}: не по-русски: ${t}`);
    for (const t of allStrings(s)) {
      assert.ok(!/[<>]/.test(t), `${g}/${s.id}: HTML в «${t}»`);
      for (const re of BANNED) assert.ok(!re.test(t), `${g}/${s.id}: ${re} в «${t}»`);
    }
  }
});

test('все 9 жанров готовы', { skip: Object.keys(GENRES).length < 9 ? `пока ${Object.keys(GENRES).length} из 9` : false }, () => {
  assert.deepEqual(Object.keys(GENRES).sort(), Object.keys(STYLES).sort());
});
