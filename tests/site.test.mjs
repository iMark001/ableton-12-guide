/* Общие проверки сайта: размер файлов, подключённые скрипты, одно меню на всех страницах */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MAX_LINES = 800;
/* Меню сайта: подписи по порядку (одинаковые на всех страницах) */
const MENU = ['Устройства', 'MIDI и ноты', 'MiniLab 3', 'Автоматизация', 'Туториалы'];
/* Новое меню (этап E): сначала на тестовых страницах, после «ОК» — на живых */
const MENU_NEW = ['Жанры', 'Ноты и тональность', 'Устройства', 'Уроки', 'MiniLab 3'];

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

test('меню одинаковое на всех страницах', () => {
  for (const p of pages) {
    const menu = menuOf(read(p));
    assert.ok(menu, `${p}: нет меню`);
    assert.deepEqual(menu.map(a => a.label), p.startsWith('test_') ? MENU_NEW : MENU, p);
  }
});

test('тестовые страницы ведут только на тестовые, живые — только на живые', () => {
  for (const p of pages) {
    const isTest = p.startsWith('test_');
    for (const { href } of menuOf(read(p))) {
      if (href === '#') continue;
      assert.equal(href.startsWith('test_'), isTest, `${p} → ${href}`);
    }
  }
});

/* Имена артистов, лейблов и школ из исходников не выводим на сайт (кроме адресов ссылок-источников). */
const ARTISTS = [/fred again/i, /anyma/i, /stussy/i, /afterlife/i, /tale of us/i, /bodzin/i, /bonobo/i, /burial/i, /portishead/i, /massive attack/i,
  /black coffee/i, /kerri chandler/i, /villalobos/i, /basic channel/i, /production music live/i];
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
