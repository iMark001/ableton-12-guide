/* Тональность для не-музыканта: какие клавиши твои, что делать с чужим лупом,
   куда сменить тональность, сходятся ли два трека. Правила — по разбору
   ableton.onefootstep.us: одна тональность на трек, тональность выбирает низ,
   у каждой партии своё простое правило.
   Чистые функции без DOM поверх MusicCore: браузер (window.KeyCore) и node (require). */
(function (root, factory) {
  const M = typeof module === 'object' && module.exports ? require('./music-core.js') : root.MusicCore;
  const api = factory(M);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KeyCore = api;
})(typeof self !== 'undefined' ? self : this, function (M) {
'use strict';

const { mod12, scalePcs, spellScale, sharedNotes, shortestShift, transposePlan, midiName, SCALES } = M;
const SUB_LOW = 28;                    /* E0 = 41,2 Гц: ниже саб уже не слышен на большинстве систем */
const VEL = { a: 120, g: 45, '': 96 }; /* акцент / призрак / обычная нота */
const TICKS_16 = 120;                  /* 480 тиков на четверть → 120 на шестнадцатую */
/* Регистры партий в нотах Ableton (MIDI 60 = C3) */
const REG = { sub: [24, 47], kick: [24, 47], bass: [28, 59], chords: [48, 84], melody: [60, 96], pitched: [36, 84] };

/* ---------- частоты ---------- */
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
const beatHz = (a, b) => Math.abs(a - b);
function subNote(rootPc) {
  const midi = SUB_LOW + mod12(rootPc - 4);
  return { midi, name: midiName(midi), hz: hz(midi) };
}

/* ---------- клавиши тональности ---------- */
const sortNum = arr => [...arr].sort((a, b) => a - b);
const family = scale => (SCALES[scale].iv.includes(3) ? 'minor' : 'major');
function keyNotes(key) {
  const sp = spellScale(key.root, key.scale);
  return { pcs: sp.pcs, names: sp.notes, root: mod12(key.root), fifth: mod12(key.root + 7) };
}
function foreignNotes(project, other) {
  const mine = new Set(scalePcs(project.root, project.scale));
  const theirs = new Set(scalePcs(other.root, other.scale));
  return {
    shared: sortNum([...theirs].filter(pc => mine.has(pc))),
    foreign: sortNum([...theirs].filter(pc => !mine.has(pc))),
    missing: sortNum([...mine].filter(pc => !theirs.has(pc))),
  };
}

/* ---------- сдвиг и вердикт для лупа ---------- */
/* Сколько полутонов выдерживает звук: Complex Pro ≈ ±4, вокал ±3, дальше −7 — артефакты */
const SHIFT_LIMIT = { music: [4, 7], vocal: [3, 3] };
function shiftQuality(n, kind) {
  if (kind === 'midi') return 'clean';
  const [clean, audible] = SHIFT_LIMIT[kind] || SHIFT_LIMIT.music;
  const a = Math.abs(n);
  return a <= clean ? 'clean' : a <= audible ? 'audible' : 'avoid';
}
const shifted = (key, n) => ({ root: mod12(key.root + n), scale: key.scale });
function nearestTune(fromPc, project) {
  const toRoot = shortestShift(fromPc, project.root), toFifth = shortestShift(fromPc, project.root + 7);
  return Math.abs(toFifth) < Math.abs(toRoot) ? toFifth : toRoot;
}
/* part: drums | hit | bass | chords | melody | vocal | full; opts.midi — MIDI-клип (сдвиг без потерь) */
function partFit(part, loop, project, opts = {}) {
  const shared = sharedNotes(loop, project);
  const base = { part, shared, shift: 0, foreign: foreignNotes(project, loop).foreign };
  if (part === 'drums') return { ...base, verdict: 'ok' };
  if (part === 'hit') {
    const shift = nearestTune(loop.root, project);
    return { ...base, verdict: shift === 0 ? 'ok' : 'tune', shift };
  }
  const plan = transposePlan(loop, { root: project.root, scale: family(project.scale) });
  const after = sharedNotes(shifted(loop, plan.shift), project);
  const kind = opts.midi ? 'midi' : part === 'vocal' ? 'vocal' : 'music';
  const res = { ...base, shift: plan.shift, after, quality: shiftQuality(plan.shift, kind) };
  if (part === 'bass' || part === 'full') {
    /* низ выбирает тональность: главная нота баса должна совпасть с ★ проекта */
    if (family(loop.scale) !== family(project.scale)) return { ...res, verdict: 'listen', homeDiff: true };
    if (plan.shift === 0) return { ...res, verdict: shared === 7 ? 'ok' : 'listen' };
    return { ...res, verdict: res.quality === 'avoid' ? 'avoid' : 'shift' };
  }
  if (shared === 7) return { ...res, verdict: 'ok', shift: 0 };
  if (shared === 6) return { ...res, verdict: 'listen' };
  return { ...res, verdict: res.quality === 'avoid' ? 'avoid' : 'shift' };
}

/* ---------- безопасные 5 клавиш (пентатоника внутри лада) ---------- */
function safePentatonic(key) {
  const set = new Set(scalePcs(key.root, key.scale));
  const tries = [[key.root, 'minorPent'], [key.root, 'majorPent']];
  for (let r = 0; r < 12; r++) tries.push([r, 'minorPent'], [r, 'majorPent']);
  for (const [r, scale] of tries) {
    const pcs = scalePcs(r, scale);
    if (pcs.includes(mod12(key.root)) && pcs.every(pc => set.has(pc))) return { root: mod12(r), scale, pcs };
  }
  return null;
}

/* ---------- клавиши для каждой партии ---------- */
function partKeys(part, key) {
  const k = keyNotes(key);
  if (part === 'sub' || part === 'kick' || part === 'pitched') return { pcs: [k.root, k.fifth], roles: { [k.root]: 'root', [k.fifth]: 'fifth' } };
  const safe = part === 'melody' ? safePentatonic(key) : null;
  const roles = {};
  for (const pc of k.pcs) {
    if (pc === k.root) roles[pc] = 'root';
    else if (part === 'bass' && pc === k.fifth) roles[pc] = 'fifth';
    else if (safe && safe.pcs.includes(pc)) roles[pc] = 'safe';
    else roles[pc] = 'scale';
  }
  return { pcs: k.pcs, roles, safe };
}

/* ---------- смена тональности внутри трека ---------- */
function changeTarget(id, key, root, scale, pitch) {
  const f = foreignNotes(key, { root, scale });
  return { id, root: mod12(root), scale, pitch, out: f.missing, in: f.foreign };
}
function keyChangeTargets(key) {
  const list = [changeTarget('up2', key, key.root + 2, key.scale, 2), changeTarget('up5', key, key.root + 5, key.scale, 5)];
  if (key.scale === 'minor') list.push(changeTarget('relative', key, key.root + 3, 'major', 0));
  else if (key.scale === 'major') list.push(changeTarget('relative', key, key.root - 3, 'minor', 0));
  else list.push(changeTarget('up7', key, key.root + 7, key.scale, 7));
  return list;
}

/* ---------- два трека вместе ---------- */
function mixFit(a, b) {
  const shared = sharedNotes(a, b);
  const shift = transposePlan(b, a).shift;
  if (a.root === b.root && a.scale === b.scale) return { level: 'same', shared, shift: 0 };
  if (shared >= 6) return { level: 'fit', shared, shift: 0 };
  return { level: shared === 5 ? 'near' : 'far', shared, shift };
}

/* ---------- MiniLab 3: окно из 25 клавиш ---------- */
const ML_SPAN = 24, ML_OCT = 4;
const minilabWindow = (oct, low) => ({ from: low + 12 * oct, to: low + 12 * oct + ML_SPAN });
function minilabOctFor(lo, hi, low) {
  const fits = [];
  for (let o = -ML_OCT; o <= ML_OCT; o++) {
    const w = minilabWindow(o, low);
    if (w.from <= lo && hi <= w.to) fits.push(o);
  }
  if (fits.length) return fits.sort((a, b) => Math.abs(a) - Math.abs(b))[0];
  return Math.max(-ML_OCT, Math.min(ML_OCT, Math.floor((lo - low) / 12)));
}

/* ---------- запись нот: «нота@такт.доля.шестнадцатая/длина» ---------- */
/* F0@1.1.1/6 · C2+Eb2@1.3.1/2a (аккорд, акцент) · @1.4.1/2 (повтор) · 2.1.3.67 (триоль) · | v2: (второй голос)
   Флаги: a — акцент, g — призрак, s — слайд. Ответ: [midi, начало в 16-х, длина в 16-х, флаги, голос]. */
const NOTE_RE = /^([A-G])([#b]?)(-?\d+)$/;
const TOKEN_RE = /^([^@]*)@(\d+)\.(\d+)\.(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)([ags]*)$/;
const round2 = x => Math.round(x * 100) / 100;
function noteMidi(name) {
  const m = NOTE_RE.exec(name);
  if (!m) throw new Error(`Неизвестная нота: ${name}`);
  return (Number(m[3]) + 2) * 12 + M.pcOf(m[1] + m[2]);
}
function parseNotes(str) {
  const out = [];
  let voice = 1, last = [];
  for (const tok of String(str).trim().split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const v = /^v(\d):$/.exec(tok);
    if (v) { voice = Number(v[1]); continue; }
    const m = TOKEN_RE.exec(tok);
    if (!m) throw new Error(`Не понял запись: ${tok}`);
    const notes = m[1] ? m[1].split('+').map(noteMidi) : last;
    if (!notes.length) throw new Error(`Повтор без ноты: ${tok}`);
    const start = round2((m[2] - 1) * 16 + (m[3] - 1) * 4 + (Number(m[4]) - 1));
    for (const n of notes) out.push([n, start, Number(m[5]), m[6], voice]);
    last = notes;
  }
  return out;
}

/* ---------- пример нот → в тональность и регистр Артёма ---------- */
function fitExample(ex, key, part) {
  const plan = transposePlan({ root: ex.key.root, scale: family(ex.key.scale) }, { root: key.root, scale: family(key.scale) });
  let notes = parseNotes(ex.seq).map(n => [n[0] + plan.shift, ...n.slice(1)]);
  const [lo, hi] = REG[part] || REG.pitched;
  /* Регистр — по основному голосу (бас под аккордами, v2, не сдвигает аккорды).
     Аккорды и мелодия — по самой нижней ноте (аккорды не ниже C2), бас и саб — по средней. */
  const byLowest = part === 'chords' || part === 'melody';
  const pivot = () => {
    const main = notes.filter(n => n[4] === 1).map(n => n[0]);
    const list = sortNum(main.length ? main : notes.map(n => n[0]));
    return byLowest ? list[0] : list[Math.floor(list.length / 2)];
  };
  while (notes.length && pivot() > hi) notes = notes.map(n => [n[0] - 12, ...n.slice(1)]);
  while (notes.length && pivot() < lo) notes = notes.map(n => [n[0] + 12, ...n.slice(1)]);
  const mine = new Set(scalePcs(key.root, key.scale));
  const foreign = sortNum([...new Set(notes.map(n => mod12(n[0])).filter(pc => !mine.has(pc)))]);
  return { notes, shift: plan.shift, key, foreign };
}

/* ---------- аккорды для уроков: фигура «через одну строку» ---------- */
/* deg 0–6 — от какой строки тональности; size 3 — аккорд из 3 нот, 4 — с 4-й нотой (септаккорд) */
function degreeChord(key, deg, size = 3) {
  const c = M.diatonicChords(key.root, key.scale, size)[deg];
  return { name: c.name, notes: c.notes, pcs: c.pcs, rootPc: c.rootPc };
}
/* нижняя нота аккордов в уроках — главная нота не ниже C2 (MIDI 48), как советуют для аккордов */
const chordBase = key => 48 + mod12(key.root);
/* ноты аккорда вверх от base: первая — его нижняя строка */
function voiceUp(pcs, base) {
  const out = [];
  let m = base;
  for (const pc of pcs) {
    while (mod12(m) !== mod12(pc)) m += 1;
    out.push(m);
    m += 1;
  }
  return out;
}
/* что поставлено против того, что нужно: лишние и недостающие ноты (по названиям, без октав) */
function checkChord(midis, targetPcs) {
  const have = new Set(midis.map(mod12)), want = new Set(targetPcs.map(mod12));
  const extra = sortNum([...have].filter(pc => !want.has(pc)));
  const missing = sortNum([...want].filter(pc => !have.has(pc)));
  return { ok: midis.length > 0 && !extra.length && !missing.length, extra, missing };
}

/* ---------- ноты → .mid ---------- */
function notesToMidi(notes, { bpm = 120, name = 'Ableton guide' } = {}) {
  return M.writeMidi({
    bpm, name, ppq: TICKS_16 * 4,
    notes: notes.map(([pitch, start, len, flags]) => ({
      pitch, start: Math.round(start * TICKS_16), dur: Math.max(1, Math.round(len * TICKS_16)),
      vel: VEL[(flags || '').replace('s', '')] || VEL[''],
    })),
  });
}

return {
  REG, VEL, hz, beatHz, subNote, family, keyNotes, foreignNotes, shiftQuality, partFit,
  safePentatonic, partKeys, keyChangeTargets, mixFit, minilabWindow, minilabOctFor,
  noteMidi, parseNotes, fitExample, notesToMidi, degreeChord, chordBase, voiceUp, checkChord,
};
});
