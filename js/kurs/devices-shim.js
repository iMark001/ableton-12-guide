/* Новый дизайн (макет): принимает data/devices/<id>.js как есть (названия ручек, диапазоны и пресеты из мануала Live 12).
   Подключать до файлов устройств. */
(function () {
'use strict';
const D = window.D = window.D || {};
D.DEV = {};
window.registerDevice = d => { D.DEV[d.id] = d; };
/* текст из данных без длинных тире: «А — Б» → «А: Б», диапазон «2–4» → «2…4» */
D.plain = s => String(s ?? '').replace(/\s—\s/g, ': ').replace(/(\d)–(\d)/g, '$1…$2');
})();
