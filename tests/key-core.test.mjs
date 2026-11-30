import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const M = require('../js/music-core.js');
const K = require('../js/key-core.js');

const A_MINOR = { root: 9, scale: 'minor' };
const E_MINOR = { root: 4, scale: 'minor' };
const C_MAJOR = { root: 0, scale: 'major' };
const near = (a, b, eps = 0.05) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

/* ---------- частоты и саб ---------- */
test('hz: A0 = 55 Гц, C3 (MIDI 60) ≈ 261,6 Гц', () => {
  near(K.hz(33), 55);
  near(K.hz(60), 261.63);
});
test('subNote: нота саба в 0-й октаве Ableton (E0 41,2 … A0 55 … D♯1)', () => {
  const t = { 4: ['E0', 41.2], 5: ['F0', 43.65], 6: ['F#0', 46.25], 7: ['G0', 49], 9: ['A0', 55], 0: ['C1', 65.41], 3: ['D#1', 77.78] };
  for (const [pc, [name, hz]] of Object.entries(t)) {
    const s = K.subNote(+pc);
    assert.equal(s.name, name);
    near(s.hz, hz);
    assert.ok(s.midi >= 28 && s.midi <= 39);
  }
});
test('beatHz: кик 47 Гц и саб F0 «плывут» с частотой ≈ 3,3 Гц', () => {
  near(K.beatHz(47, K.hz(29)), 3.35, 0.1);
});

/* ---------- клавиши тональности ---------- */
test('keyNotes: A Minor — 7 клавиш, главная A, +7 = E', () => {
  const k = K.keyNotes(A_MINOR);
  assert.equal(k.pcs.length, 7);
  assert.equal(k.root, 9);
  assert.equal(k.fifth, 4);
  assert.deepEqual(k.names, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);
});
test('foreignNotes: луп в E Minor к проекту A Minor — чужая F♯, не хватает F', () => {
  const f = K.foreignNotes(A_MINOR, E_MINOR);
  assert.deepEqual(f.foreign, [6]);
  assert.deepEqual(f.missing, [5]);
  assert.equal(f.shared.length, 6);
});
test('foreignNotes: C Major к A Minor — те же 7 клавиш', () => {
  const f = K.foreignNotes(A_MINOR, C_MAJOR);
  assert.deepEqual(f.foreign, []);
  assert.deepEqual(f.missing, []);
});

/* ---------- сдвиг и вердикты ---------- */
test('shiftQuality: музыка до ±4 чисто, вокал до ±3, MIDI всегда чисто', () => {
  assert.equal(K.shiftQuality(4, 'music'), 'clean');
  assert.equal(K.shiftQuality(-5, 'music'), 'audible');
  assert.equal(K.shiftQuality(8, 'music'), 'avoid');
  assert.equal(K.shiftQuality(3, 'vocal'), 'clean');
  assert.equal(K.shiftQuality(4, 'vocal'), 'avoid');
  assert.equal(K.shiftQuality(6, 'midi'), 'clean');
});
test('partFit: барабаны без нот подходят к любой тональности', () => {
  assert.equal(K.partFit('drums', { root: 1, scale: 'major' }, A_MINOR).verdict, 'ok');
});
test('partFit: тональный удар — подстроить на ★ или +7', () => {
  const r = K.partFit('hit', { root: 7, scale: 'minor' }, A_MINOR);
  assert.equal(r.verdict, 'tune');
  assert.equal(r.shift, 2); /* G → A */
  const onFifth = K.partFit('hit', { root: 4, scale: 'minor' }, A_MINOR);
  assert.equal(onFifth.verdict, 'ok'); /* E — уже +7 от A */
});
test('partFit: аккорды из C Major в A Minor — бери как есть', () => {
  const r = K.partFit('chords', C_MAJOR, A_MINOR);
  assert.equal(r.verdict, 'ok');
  assert.equal(r.shift, 0);
});
test('partFit: аккорды из E Minor в A Minor — 6 общих, послушай (или сдвинь на −7 / +5)', () => {
  const r = K.partFit('chords', E_MINOR, A_MINOR);
  assert.equal(r.verdict, 'listen');
  assert.equal(r.shared, 6);
  assert.equal(r.shift, 5);
});
test('partFit: аккорды из C♯ Minor в C Minor — сдвинь на −1', () => {
  const r = K.partFit('chords', { root: 1, scale: 'minor' }, { root: 0, scale: 'minor' });
  assert.equal(r.verdict, 'shift');
  assert.equal(r.shift, -1);
  assert.equal(r.after, 7);
});
test('partFit: бас из D Minor в A Minor — сдвинь, чтобы его главная нота стала A', () => {
  const r = K.partFit('bass', { root: 2, scale: 'minor' }, A_MINOR);
  assert.equal(r.verdict, 'shift');
  assert.equal(r.shift, -5);
});
test('partFit: бас из C Major в A Minor — ноты те же, но главная C ≠ A → послушай', () => {
  const r = K.partFit('bass', C_MAJOR, A_MINOR);
  assert.equal(r.verdict, 'listen');
  assert.equal(r.homeDiff, true);
});
test('partFit: вокал со сдвигом больше ±3 — лучше не надо', () => {
  const r = K.partFit('vocal', { root: 3, scale: 'minor' }, A_MINOR); /* D♯m → Am: 6 полутонов */
  assert.equal(r.verdict, 'avoid');
  const ok = K.partFit('vocal', { root: 7, scale: 'minor' }, A_MINOR); /* Gm → Am: +2 */
  assert.equal(ok.verdict, 'shift');
});
test('partFit: дорийский проект, минорный луп — после сдвига видна 1 нота оттенка', () => {
  const r = K.partFit('chords', { root: 4, scale: 'minor' }, { root: 9, scale: 'dorian' });
  assert.equal(r.verdict, 'ok'); /* E Minor = A Dorian по нотам */
  const r2 = K.partFit('chords', { root: 9, scale: 'minor' }, { root: 9, scale: 'dorian' });
  assert.equal(r2.shared, 6);
});

/* ---------- безопасные 5 клавиш ---------- */
test('safePentatonic: у минора — минорная пентатоника от главной ноты', () => {
  const p = K.safePentatonic(A_MINOR);
  assert.equal(p.scale, 'minorPent');
  assert.equal(p.root, 9);
  assert.deepEqual([...p.pcs].sort((a, b) => a - b), [0, 2, 4, 7, 9]);
});
test('safePentatonic: для всех семинотных ладов — 5 клавиш внутри лада с главной нотой, или null', () => {
  for (const [id, sc] of Object.entries(M.SCALES)) {
    if (sc.iv.length !== 7) continue;
    for (let r = 0; r < 12; r++) {
      const p = K.safePentatonic({ root: r, scale: id });
      if (!p) { assert.ok(['harmonicMinor', 'phrygianDominant'].includes(id), `${id} без пентатоники`); continue; }
      const set = new Set(M.scalePcs(r, id));
      assert.equal(p.pcs.length, 5);
      assert.ok(p.pcs.every(pc => set.has(pc)), `${id} ${r}: пентатоника внутри лада`);
      assert.ok(p.pcs.includes(r), `${id} ${r}: есть главная нота`);
    }
  }
});

/* ---------- клавиши для партий ---------- */
test('partKeys: саб и кик — только ★ и +7, мелодия — безопасные 5 клавиш', () => {
  assert.deepEqual(K.partKeys('sub', A_MINOR).pcs, [9, 4]);
  assert.deepEqual(K.partKeys('kick', A_MINOR).pcs, [9, 4]);
  const mel = K.partKeys('melody', A_MINOR);
  assert.equal(mel.pcs.length, 7);
  assert.equal(Object.values(mel.roles).filter(r => r === 'safe' || r === 'root').length, 5);
});

/* ---------- смена тональности и два трека ---------- */
test('keyChangeTargets: A Minor → +2 (2 клавиши меняются), +5 (1), C Major (0)', () => {
  const t = K.keyChangeTargets(A_MINOR);
  const byId = Object.fromEntries(t.map(x => [x.id, x]));
  assert.equal(byId.up2.root, 11);
  assert.equal(byId.up2.out.length, 2);
  assert.equal(byId.up5.root, 2);
  assert.equal(byId.up5.out.length, 1);
  assert.equal(byId.relative.root, 0);
  assert.equal(byId.relative.scale, 'major');
  assert.equal(byId.relative.out.length, 0);
});
test('mixFit: та же / подходит / рядом / далеко', () => {
  assert.equal(K.mixFit(A_MINOR, A_MINOR).level, 'same');
  assert.equal(K.mixFit(A_MINOR, C_MAJOR).level, 'fit');
  assert.equal(K.mixFit(A_MINOR, E_MINOR).level, 'fit');
  const far = K.mixFit(A_MINOR, { root: 3, scale: 'minor' });
  assert.equal(far.level, 'far');
  assert.equal(Math.abs(far.shift), 6);
});

/* ---------- MiniLab 3: окно 25 клавиш ---------- */
test('minilabWindow и minilabOctFor: 25 клавиш, сдвиг октавами', () => {
  assert.deepEqual(K.minilabWindow(0, 48), { from: 48, to: 72 });
  assert.deepEqual(K.minilabWindow(-2, 48), { from: 24, to: 48 });
  assert.equal(K.minilabOctFor(28, 40, 48), -2); /* саб E0–E1 */
  assert.equal(K.minilabOctFor(60, 76, 48), 1);  /* мелодия C3–E4 */
  assert.equal(K.minilabOctFor(50, 70, 48), 0);
});

/* ---------- запись нот ---------- */
test('parseNotes: ноты, аккорды, повтор, триоли, флаги и второй голос', () => {
  const n = K.parseNotes('F0@1.1.1/6 F0@1.2.3/1g C2+Eb2@1.3.1/2a @1.4.1/2 F1@2.1.3.67/2.5s | v2: A1@1.1.1/16');
  assert.deepEqual(n[0], [29, 0, 6, '', 1]);
  assert.deepEqual(n[1], [29, 6, 1, 'g', 1]);
  assert.deepEqual(n.slice(2, 4), [[48, 8, 2, 'a', 1], [51, 8, 2, 'a', 1]]);
  assert.deepEqual(n.slice(4, 6), [[48, 12, 2, '', 1], [51, 12, 2, '', 1]]);
  assert.equal(n[6][0], 41);
  near(n[6][1], 18.67, 0.001);
  assert.equal(n[6][3], 's');
  assert.deepEqual(n[7], [45, 0, 16, '', 2]);
});
test('parseNotes: отрицательная октава и ошибка на мусоре', () => {
  assert.equal(K.parseNotes('A-1@1.1.1/4')[0][0], 21);
  assert.throws(() => K.parseNotes('H2@1.1.1/4'));
});
test('fitExample: пример из F Minor переезжает в A Minor и в регистр баса', () => {
  const ex = { key: { root: 5, scale: 'minor' }, seq: 'F1@1.1.1/4 Ab1@1.2.1/4 C2@1.3.1/4' };
  const r = K.fitExample(ex, A_MINOR, 'bass');
  assert.equal(r.shift, 4);
  assert.deepEqual(r.notes.map(n => n[0] % 12), [9, 0, 4]);
  assert.ok(r.notes.every(n => n[0] >= 28 && n[0] <= 59));
  assert.deepEqual(r.foreign, []);
});
test('fitExample: ноты оттенка (Dorian) видны как чужие для минора', () => {
  const ex = { key: { root: 9, scale: 'dorian' }, seq: 'A2@1.1.1/4 F#2@1.2.1/4' };
  const r = K.fitExample(ex, A_MINOR, 'chords');
  assert.deepEqual(r.foreign, [6]);
});
test('notesToMidi: .mid туда и обратно через parseMidi', () => {
  const notes = K.parseNotes('A1@1.1.1/4a C2@1.2.1/2g E2@1.3.1.33/1');
  const bytes = K.notesToMidi(notes, { bpm: 124, name: 'test' });
  const back = M.parseMidi(bytes);
  assert.equal(back.bpm, 124);
  assert.deepEqual(back.notes.map(n => n.pitch), [45, 48, 52]); /* A1 = 45, как в Ableton */
  assert.ok(back.notes[0].vel > back.notes[1].vel);
});

/* ---------- уроки аккордов ---------- */
const G_MINOR = { root: 7, scale: 'minor' };
test('degreeChord: в G Minor от строки 1 — Gm (G, B♭, D), от строки 4 — Cm, с 4-й нотой — Gm7', () => {
  const gm = K.degreeChord(G_MINOR, 0);
  assert.equal(gm.name, 'Gm');
  assert.deepEqual(gm.notes, ['G', 'Bb', 'D']);
  assert.equal(K.degreeChord(G_MINOR, 3).name, 'Cm');
  assert.equal(K.degreeChord(G_MINOR, 0, 4).name, 'Gm7');
  assert.equal(K.degreeChord(G_MINOR, 5).name, 'Eb');
});
test('chordBase и voiceUp: Gm от G2 вверх — G2, B♭2, D3', () => {
  assert.equal(K.chordBase(G_MINOR), 55);
  assert.deepEqual(K.voiceUp(K.degreeChord(G_MINOR, 0).pcs, 55), [55, 58, 62]);
});
test('checkChord: любой порядок и октава — тот же аккорд; лишние и недостающие ноты видны', () => {
  const gm = K.degreeChord(G_MINOR, 0).pcs;
  assert.equal(K.checkChord([58, 62, 67], gm).ok, true);      /* B♭2 D3 G3 — другой вид, тот же Gm */
  assert.equal(K.checkChord([43, 62, 70], gm).ok, true);      /* G1 D3 B♭3 */
  const r = K.checkChord([55, 58, 61], gm);                   /* G B♭ C♯ */
  assert.equal(r.ok, false);
  assert.deepEqual(r.extra, [1]);
  assert.deepEqual(r.missing, [2]);
  assert.equal(K.checkChord([], gm).ok, false);
});
