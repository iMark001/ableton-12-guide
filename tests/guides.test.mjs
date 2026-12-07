/* Полные инструкции устройств (data/guides): формат, который утвердил Артём 07.12.2026.
   Каждая инструкция: как устроен, виды обработки или схема, каждая ручка, ошибки «не делай / будет / как услышать / исправь»,
   порядок настройки, место в цепочке, источники. Без длинных тире, устройство есть в каталоге. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIR = join(ROOT, 'data/guides');
const read = f => readFileSync(join(ROOT, f), 'utf8');

function loadReady() {
  const ctx = { window: {} };
  vm.runInNewContext(read('data/guides/ready.js'), ctx);
  return ctx.window.GUIDES_READY;
}
function loadGuide(file) {
  let g = null;
  vm.runInNewContext(readFileSync(join(DIR, file), 'utf8'), { registerGuide: x => { g = x; } });
  return g;
}
const strings = (o, out = []) => {
  if (typeof o === 'string') out.push(o);
  else if (o && typeof o === 'object') Object.values(o).forEach(v => strings(v, out));
  return out;
};
const files = readdirSync(DIR).filter(f => f.endsWith('.js') && f !== 'ready.js');

test('список готовых инструкций совпадает с файлами, у каждой есть устройство', () => {
  const ready = loadReady();
  assert.deepEqual([...ready].sort(), files.map(f => f.replace(/\.js$/, '')).sort());
  for (const id of ready) assert.ok(existsSync(join(ROOT, `data/devices/${id}.js`)), `нет data/devices/${id}.js`);
});

for (const file of files) {
  test(`инструкция ${file}: все разделы заполнены`, () => {
    const g = loadGuide(file);
    assert.equal(g.id + '.js', file);
    assert.ok(g.idea && g.idea.length > 40, 'idea');
    assert.ok(Array.isArray(g.flow) && g.flow.length >= 3, 'flow');
    assert.ok(g.controls.length >= 5, 'controls');
    for (const c of g.controls) assert.ok(c.n && c.does, `ручка без имени или «за что отвечает»: ${c.n}`);
    assert.ok(g.controls.filter(c => c.less || c.more).length >= g.controls.length / 2, 'у большинства ручек «что будет, если крутить»');
    assert.ok(g.mistakes.length >= 5, 'mistakes');
    for (const m of g.mistakes) assert.ok(m.dont && m.then && m.hear && m.fix, `ошибка без «не делай / будет / как услышать / исправь»: ${m.dont}`);
    assert.ok(g.order.length >= 4 && g.order.every(s => s.do && s.see), 'order: шаг = действие + что увидишь');
    assert.ok(g.chain.length >= 1 && g.chain.every(c => c.line.includes(' → ') && c.why), 'chain');
    assert.ok(g.src && g.src.length && g.src.every(([t, u]) => t && /^https:\/\/www\.ableton\.com\//.test(u)), 'src: мануал Live 12');
  });
  test(`инструкция ${file}: без длинных тире и служебных слов`, () => {
    const bad = strings(loadGuide(file)).filter(s => /—|undefined|NaN|_staging|test_/.test(s));
    assert.deepEqual(bad, []);
  });
}

test('страница устройств подключает инструкции, модуль экранирует строки', () => {
  const html = read('devices.html');
  for (const s of ['guide.css', 'data/guides/ready.js', 'js/device-guide.js']) assert.ok(html.includes(s), s);
  assert.ok(html.indexOf('js/device.js') < html.indexOf('js/device-guide.js'), 'device-guide.js после device.js');
  const js = read('js/device-guide.js');
  /* каждая подстановка g./c./m./s./f. в разметку идёт через esc( */
  const raw = [...js.matchAll(/\$\{(?!esc\()(?:g|c|m|s|f|x|t|row)\.[a-z]+[^}]*\}/g)].map(m => m[0]).filter(x => !/\.length|\?|\.map\(/.test(x));
  assert.deepEqual(raw, []);
});
