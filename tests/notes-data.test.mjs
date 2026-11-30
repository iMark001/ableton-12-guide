/* Данные страницы «Ноты и тональность»: примеры нот (data/notes-lib.js) и тексты правил (data/key-rules.js) */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
const M = require('../js/music-core.js');
const K = require('../js/key-core.js');
const root = new URL('../', import.meta.url);
const read = f => readFileSync(new URL(f, root), 'utf8');
const ctx = vm.createContext({});
for (const f of ['data/core.js', 'data/key-rules.js', 'data/notes-lib.js']) vm.runInContext(read(f), ctx);
const json = v => JSON.parse(JSON.stringify(v));
const { STYLES, NOTES_LIB, KEY_RULES } = json(vm.runInContext('({ STYLES, NOTES_LIB, KEY_RULES })', ctx));

const PARTS = ['sub', 'bass', 'chords', 'melody', 'rare'];
/* имена артистов, лейблов и паков из исходников — на сайт не попадают (как BANNED в туториалах) */
const BANNED = [/bonobo/i, /burial/i, /\beno\b/i, /ostgut/i, /semantica/i, /delsin/i, /dozzy/i, /rrose/i, /mj cole/i, /todd edwards/i,
  /\bel-b\b/i, /nightmares on wax/i, /thievery/i, /stars of the lid/i, /\b12k\b/i, /onefootstep/i, /youtube/i, /instagram/i];
const allStrings = (v, out = []) => {
  if (typeof v === 'string') out.push(v);
  else if (v && typeof v === 'object') Object.values(v).forEach(x => allStrings(x, out));
  return out;
};

test('примеры нот: поля, жанры, партии, тональности', () => {
  const ids = new Set();
  for (const e of NOTES_LIB) {
    assert.match(e.id, /^[a-z0-9-]+$/);
    assert.ok(!ids.has(e.id), `повтор id ${e.id}`); ids.add(e.id);
    assert.ok(PARTS.includes(e.part), `${e.id}: партия ${e.part}`);
    assert.ok(e.styles.length && e.styles.every(s => STYLES[s]), `${e.id}: жанры`);
    assert.ok(M.SCALES[e.key.scale] && e.key.root >= 0 && e.key.root < 12, `${e.id}: тональность`);
    assert.ok(e.bpm >= 60 && e.bpm <= 180, `${e.id}: темп`);
    assert.ok(e.name.length <= 60 && e.why.length >= 20 && e.why.length <= 160, `${e.id}: подписи`);
  }
});

test('примеры нот: всё разбирается и не выходит за такты', () => {
  for (const e of NOTES_LIB) {
    const notes = K.parseNotes(e.seq);
    assert.ok(notes.length > 0, e.id);
    for (const [midi, start, len] of notes) {
      assert.ok(midi >= 12 && midi <= 108, `${e.id}: нота ${midi}`);
      assert.ok(start >= 0 && start + len <= e.bars * 16 + 0.01, `${e.id}: нота за пределами ${e.bars} тактов`);
    }
  }
});

test('примеры нот: в своей тональности ноты не «чужие», кроме партии «редкое» и нот оттенка', () => {
  for (const e of NOTES_LIB) {
    const r = K.fitExample(e, e.key, e.part === 'rare' ? 'bass' : e.part);
    if (e.part === 'rare') assert.ok(r.foreign.length > 0, `${e.id}: в «редком» должна быть чужая нота`);
    else assert.ok(r.foreign.length <= 1, `${e.id}: чужие ${r.foreign}`);
  }
});

test('у каждой партии и каждого жанра есть пример', () => {
  for (const p of PARTS) assert.ok(NOTES_LIB.some(e => e.part === p), p);
  for (const s of Object.keys(STYLES)) assert.ok(NOTES_LIB.some(e => e.styles.includes(s)), s);
});

test('правила: партии, типы лупов, вердикты и шаги на месте', () => {
  assert.deepEqual(KEY_RULES.parts.map(p => p.id), ['sub', 'kick', 'bass', 'chords', 'melody', 'rare']);
  for (const p of KEY_RULES.parts) {
    assert.equal(p.rule.length, 2, `${p.id}: правило — 2 строки`);
    assert.ok(p.reg[0] < p.reg[1] && p.reg[1] - p.reg[0] <= 24, `${p.id}: регистр помещается в 25 клавиш`);
  }
  assert.deepEqual(KEY_RULES.loopTypes.map(t => t.id), ['drums', 'hit', 'bass', 'chords', 'melody', 'vocal', 'full']);
  for (const v of ['ok', 'okDrums', 'listen', 'listenHome', 'shift', 'shiftHalf', 'tune', 'avoid']) assert.ok(KEY_RULES.verdicts[v], v);
  assert.equal(KEY_RULES.steps.audio.length, 3);
  assert.equal(KEY_RULES.steps.midi.length, 3);
});

test('каждый вердикт partFit имеет текст', () => {
  const keys = [];
  for (let r = 0; r < 12; r++) for (const scale of ['minor', 'major']) keys.push({ root: r, scale });
  const verdicts = new Set();
  for (const t of KEY_RULES.loopTypes) for (const loop of keys) verdicts.add(K.partFit(t.id, loop, { root: 9, scale: 'minor' }).verdict);
  for (const v of verdicts) assert.ok(KEY_RULES.verdicts[v], `нет текста для ${v}`);
});

test('без HTML и без имён артистов', () => {
  const strings = allStrings({ NOTES_LIB, KEY_RULES });
  for (const s of strings) {
    assert.ok(!/[<>]/.test(s), `HTML в тексте: ${s}`);
    for (const re of BANNED) assert.ok(!re.test(s), `запрещённое имя ${re} в «${s}»`);
  }
});

test('аккорды в любой тональности не ниже C2, мелодия не ниже C3 (основной голос)', () => {
  for (const e of NOTES_LIB.filter(x => x.part === 'chords' || x.part === 'melody')) {
    for (let r = 0; r < 12; r++) for (const scale of ['minor', 'major']) {
      const low = Math.min(...K.fitExample(e, { root: r, scale }, e.part).notes.filter(n => n[4] === 1).map(n => n[0]));
      assert.ok(low >= (e.part === 'chords' ? 48 : 60), `${e.id} в ${r} ${scale}: нижняя нота ${low}`);
    }
  }
});

test('подписи примеров без названий нот: после переноса в другую тональность они бы врали', () => {
  for (const e of NOTES_LIB) assert.ok(!/(^|[^A-Za-z])[A-G][♯#♭b]?(\d|[^A-Za-z]|$)/.test(e.why + ' ' + e.name), `${e.id}: ${e.why}`);
});

test('обучалка: главы и уроки на месте, у каждого урока текст, задание, ответ и строка про Live, без HTML', () => {
  const c = vm.createContext({});
  vm.runInContext(read('data/course.js'), c);
  const { COURSE, COURSE_CHAPTERS } = json(vm.runInContext('({ COURSE, COURSE_CHAPTERS })', c));
  const ids = COURSE.map(l => l.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...new Set(COURSE.map(l => l.ch))], COURSE_CHAPTERS.map(ch => ch.id));
  for (const l of COURSE) {
    assert.ok(l.text.length >= 1 && l.text.length <= 2 && l.try && l.done && l.live && l.title.length <= 40, l.id);
    for (const s of allStrings(l)) { assert.ok(!/[<>]/.test(s), `${l.id}: HTML`); for (const re of BANNED) assert.ok(!re.test(s), `${l.id}: ${re}`); }
  }
});

test('ноты по жанрам: жанры, поля, ноты разбираются и не выходят за такты, без HTML', () => {
  const c = vm.createContext({});
  vm.runInContext(read('data/notes-lib.js'), c);
  vm.runInContext(read('data/note-examples.js'), c);
  const { NOTE_GENRES, NOTE_EXAMPLES, NOTES_LIB: LIB } = json(vm.runInContext('({ NOTE_GENRES, NOTE_EXAMPLES, NOTES_LIB })', c));
  const ids = new Set();
  for (const e of NOTE_EXAMPLES) {
    assert.ok(!ids.has(e.id), e.id); ids.add(e.id);
    assert.ok(NOTE_GENRES.some(g => g.id === e.genre), `${e.id}: жанр`);
    assert.ok(M.SCALES[e.key.scale], `${e.id}: лад`);
    assert.ok(e.title && e.load && e.why.length >= 30 && e.variation.length >= 15, `${e.id}: тексты`);
    const seq = e.seq || (LIB.find(n => n.id === e.from) || {}).seq;
    assert.ok(seq, `${e.id}: нет нот`);
    for (const [m, s, l] of K.parseNotes(seq)) assert.ok(m >= 12 && m <= 108 && s + l <= e.bars * 16 + 0.01, `${e.id}: нота ${m}@${s}`);
    for (const s of allStrings(e)) { assert.ok(!/[<>]/.test(s), `${e.id}: HTML`); for (const re of BANNED) assert.ok(!re.test(s), `${e.id}: ${re}`); }
  }
  for (const g of NOTE_GENRES) assert.ok(NOTE_EXAMPLES.filter(e => e.genre === g.id).length >= 3, g.id);
  assert.equal(NOTE_GENRES.length, 9);
});
