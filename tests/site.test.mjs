/* Общие проверки сайта: размер файлов, подключённые скрипты, одно меню на всех страницах */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MAX_LINES = 800;
/* Меню сайта: подписи по порядку (одинаковые на всех страницах) */
const MENU = ['Устройства', 'MIDI и ноты', 'MiniLab 3', 'Автоматизация', 'Туториалы'];
/* Новое меню (этап E): сначала на тестовых страницах, после «ОК» — на живых */
/* + «Курс (новый)» первым пунктом: новый вид курса выложен рядом со старым (решение Артёма 07.12.2026) */
const MENU_NEW = ['Курс (новый)', 'Жанры', 'Ноты и тональность', 'Устройства', 'Уроки', 'MiniLab 3'];
/* меню курса (вариант Б, решение Артёма 06.12.2026): пока только на тестовых страницах, после «ОК» — и на живых */
const MENU_COURSE = ['Трек', 'Ноты', 'Звук и сведение', 'Плагины', 'MiniLab 3 и автоматизация'];

function walk(dir, exts, out = []) {
  for (const name of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, name);
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, exts, out);
    else if (exts.includes(extname(name))) out.push(rel);
  }
  return out;
}
const pages = readdirSync(ROOT).filter(f => f.endsWith('.html'));
const read = f => readFileSync(join(ROOT, f), 'utf8');
function menuOf(html) {
  const head = /<header class="top">[\s\S]*?<nav>([\s\S]*?)<\/nav>/.exec(html);
  if (!head) return null;
  return [...head[1].matchAll(/<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map(m => ({ href: m[1], label: m[2].trim() }));
}

test(`исходники сайта не длиннее ${MAX_LINES} строк`, () => {
  const files = [...walk('js', ['.js']), ...walk('data', ['.js']), ...readdirSync(ROOT).filter(f => /\.(css|html)$/.test(f))];
  const long = files.filter(f => read(f).split('\n').length > MAX_LINES);
  assert.deepEqual(long, []);
});

test('все подключённые скрипты и стили существуют', () => {
  const missing = [];
  for (const p of pages) {
    for (const m of read(p).matchAll(/<(?:script[^>]*src|link[^>]*href)="([^"#?]+)"/g)) {
      if (/^(https?|data):/.test(m[1])) continue;
      if (!existsSync(join(ROOT, m[1]))) missing.push(`${p} → ${m[1]}`);
    }
  }
  assert.deepEqual(missing, []);
});

/* Страницы нового дизайна (одобрен Артёмом 06.12.2026, пока макет в _staging) рисуют шапку скриптом _staging/design/ui.js:
   меню проверяем по его списку глав D.CHAPTERS, остальные страницы — по HTML. */
const DESIGN_UI = '_staging/design/ui.js', KURS_UI = 'js/kurs/ui.js';
const isDesign = p => read(p).includes(`src="${DESIGN_UI}"`) || read(p).includes(`src="${KURS_UI}"`);
const staticPages = pages.filter(p => !isDesign(p));
const designPages = pages.filter(isDesign);

test('меню одинаковое на всех страницах', () => {
  for (const p of staticPages) {
    const menu = menuOf(read(p));
    assert.ok(menu, `${p}: нет меню`);
    assert.deepEqual(menu.map(a => a.label), p.startsWith('test_') ? MENU_COURSE : MENU_NEW, p);
  }
});

test('с любой тестовой страницы можно вернуться в курс: логотип и «Трек» ведут на главу 1', () => {
  for (const p of staticPages.filter(f => f.startsWith('test_'))) {
    const html = read(p);
    assert.match(html, /<a class="logo" href="test_track\.html"/, `${p}: логотип`);
    assert.equal(menuOf(html)[0].href, 'test_track.html', `${p}: «Трек»`);
  }
});

test('тестовые страницы ведут только на тестовые, живые — только на живые', () => {
  for (const p of staticPages) {
    const isTest = p.startsWith('test_');
    for (const { href } of menuOf(read(p))) {
      if (href === '#') continue;
      assert.equal(href.startsWith('test_'), isTest, `${p} → ${href}`);
    }
  }
});

(designPages.some(f => f.startsWith('test_')) ? test : test.skip)('новый дизайн: в шапке 5 глав курса, логотип и все главы ведут на тестовые страницы', () => {
  const ui = read(DESIGN_UI);
  const ch = [...ui.matchAll(/\{ id: '(\w+)', n: (\d), title: '([^']+)', href: '([^']+)' \}/g)].map(m => ({ n: +m[2], title: m[3], href: m[4] }));
  assert.deepEqual(ch.map(c => c.title), MENU_COURSE);
  assert.deepEqual(ch.map(c => c.n), [1, 2, 3, 4, 5]);
  for (const c of ch) assert.ok(c.href.startsWith('test_') && existsSync(join(ROOT, c.href.split('#')[0])), c.href);
  const logo = /class="d-logo" href="([^"]+)"/.exec(ui);
  assert.ok(logo && logo[1].startsWith('test_') && existsSync(join(ROOT, logo[1])), 'логотип');
  /* шапку рисует вызов D.header(…) в самой странице или в одном из её скриптов _staging/design */
  for (const p of designPages.filter(f => f.startsWith('test_'))) {
    const html = read(p), own = [...html.matchAll(/src="(_staging\/design\/[^"]+\.js)"/g)].map(m => m[1]).filter(f => existsSync(join(ROOT, f)));
    assert.ok(/D\.header\(/.test(html) || own.some(f => /D\.header\(/.test(read(f))), `${p}: шапка не рисуется`);
  }
});

test('курс на сайте: в шапке 5 глав, логотип и главы ведут на страницы курса, у каждой страницы курса есть шапка', () => {
  const ui = read(KURS_UI);
  const ch = [...ui.matchAll(/\{ id: '(\w+)', n: (\d), title: '([^']+)', href: '([^']+)' \}/g)].map(m => ({ title: m[3], href: m[4] }));
  assert.deepEqual(ch.map(c => c.title), MENU_COURSE);
  for (const c of ch) assert.ok(c.href.startsWith('kurs') && existsSync(join(ROOT, c.href.split('#')[0])), c.href);
  const logo = /class="d-logo" href="([^"]+)"/.exec(ui);
  assert.ok(logo && logo[1] === 'kurs.html' && existsSync(join(ROOT, logo[1])), 'логотип');
  const kurs = pages.filter(f => f.startsWith('kurs'));
  assert.equal(kurs.length, 13);
  for (const p of kurs) {
    const html = read(p), own = [...html.matchAll(/src="(js\/kurs\/[^"]+\.js)"/g)].map(m => m[1]);
    assert.ok(own.some(f => /D\.header\(/.test(read(f))) || /D\.header\(/.test(html), `${p}: шапка не рисуется`);
    assert.doesNotMatch(html, /_staging|test_/, `${p}: рабочие адреса`);
  }
  for (const f of walk('js/kurs', ['.js']).concat(walk('js/lab', ['.js']))) assert.doesNotMatch(read(f), /_staging|test_/, `${f}: рабочие адреса`);
});

/* Имена артистов, лейблов и школ из исходников не выводим на сайт (кроме адресов ссылок-источников). */
const ARTISTS = [/fred again/i, /anyma/i, /stussy/i, /afterlife/i, /tale of us/i, /bodzin/i, /bonobo/i, /burial/i, /portishead/i, /massive attack/i,
  /black coffee/i, /kerri chandler/i, /villalobos/i, /basic channel/i, /production music live/i, /fisher/i, /john summit/i, /mau p\b/i];
test('в данных и скриптах сайта нет имён артистов', () => {
  const files = [...walk('data', ['.js']), ...walk('js', ['.js'])];
  const hits = [];
  for (const f of files) {
    /* без комментариев и адресов: там источники, на экран не выводятся */
    const text = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/https?:\/\/\S+/g, '').replace(/'bass-stussy'/g, '');
    for (const re of ARTISTS) if (re.test(text)) hits.push(`${f}: ${re}`);
  }
  assert.deepEqual(hits, []);
});

/* Служебные пометки исследований («research A», «(research B)») не выводим на экран: только в комментариях. */
test('в данных сайта нет служебных пометок research', () => {
  const files = [...walk('data', ['.js']), ...walk('js', ['.js'])];
  const hits = [];
  for (const f of files) {
    const text = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/https?:\/\/\S+/g, '');
    if (/research\s*[AB]\b|исследовани[ея]\s*[AB]\b/i.test(text)) hits.push(f);
  }
  assert.deepEqual(hits, []);
});

/* Громкость жанра в «По партиям» и в Limiter совпадает: одни и те же числа LUFS. */
test('цифры LUFS по стилям одинаковые в По партиям и в Limiter', () => {
  const lufs = t => (String(t).match(/−\d+(?:…−\d+)?\s*LUFS/g) || [])[0] || '';
  const ctx = { window: {} };
  ctx.window.window = ctx.window;
  vm.createContext(ctx);
  for (const f of ['data/core.js', 'data/parts.js', 'data/parts-mix.js']) vm.runInContext(read(f), ctx);
  const master = vm.runInContext('PART_GUIDE.master', ctx);
  ctx.registerDevice = d => { ctx.__lim = d; };
  vm.runInContext(read('data/devices/limiter.js'), ctx);
  const lim = ctx.__lim;
  const diff = [];
  for (const [sid, txt] of Object.entries(master.styles)) {
    const a = lufs(typeof txt === 'string' ? txt : txt.note), b = lufs(lim.styles[sid] && lim.styles[sid].note);
    if (a.replace(/\s+/g, ' ') !== b.replace(/\s+/g, ' ')) diff.push(`${sid}: «${a}» / «${b}»`);
  }
  assert.deepEqual(diff, []);
});
