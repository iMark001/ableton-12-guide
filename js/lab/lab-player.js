/* Лаборатория: проигрыватель петли (WebAudio). Звук считает LabCore, здесь только играем и подменяем на ходу:
   новая версия звука стартует с того же места петли, старая затухает за 15 ms — изменение ручки слышно сразу и без щелчка.
   Звук включается только по нажатию (так требуют браузеры). API: window.LabPlayer = { play, set, stop, playing, pos }. */
(function () {
'use strict';
const FADE = 0.015, SR = 44100;
let ctx = null, out = null, cur = null, t0 = 0, last = null;

function ensure() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) { ctx = new AC(); out = ctx.createGain(); out.gain.value = 0.9; out.connect(ctx.destination); }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function toBuffer(y) {
  const b = ctx.createBuffer(1, y.length, SR);
  b.copyToChannel(y, 0);
  return b;
}
function startVoice(buffer, offset) {
  const now = ctx.currentTime, s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buffer; s.loop = true;
  g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(1, now + FADE);
  s.connect(g); g.connect(out);
  s.start(now, offset);
  return { s, g, dur: buffer.duration };
}
function fadeOut(v) {
  if (!v) return;
  const now = ctx.currentTime;
  v.g.gain.cancelScheduledValues(now); v.g.gain.setValueAtTime(v.g.gain.value, now); v.g.gain.linearRampToValueAtTime(0, now + FADE);
  v.s.stop(now + FADE + 0.01);
}
const offsetNow = () => (cur ? ((ctx.currentTime - t0) % cur.dur + cur.dur) % cur.dur : 0);

/* y — Float32Array петли (частота 44.1 kHz) */
function play(y) {
  if (!ensure()) return false;
  last = y || last;
  if (!last) return false;
  fadeOut(cur);
  cur = startVoice(toBuffer(last), 0);
  t0 = ctx.currentTime;
  return true;
}
function set(y) {
  last = y;
  if (!cur) return;
  const off = offsetNow(), next = startVoice(toBuffer(y), off);
  fadeOut(cur);
  cur = next; t0 = ctx.currentTime - off;
}
function stop() { if (cur) { fadeOut(cur); cur = null; } }

window.LabPlayer = { play, set, stop, playing: () => !!cur, pos: () => (cur ? offsetNow() / cur.dur : 0) };
})();
