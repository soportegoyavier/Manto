// src/utils/modal.utils.js — Modales, toast y pantalla de carga.
// Mismo patrón que Zaiko (src/utils/modal.utils.js).

import { setText } from './dom.utils.js';

export function openModal(id) { document.getElementById(id).classList.add('on'); }
export function CM(id) { document.getElementById(id).classList.remove('on'); }

let _toastTimer;
export function toast(msg, type) {
  const el = document.getElementById('TST');
  if (!el) return;
  el.textContent = msg;
  el.className = 'on ' + (type || 'ok');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('on'), 3800);
}

export function screenLoad(on, msg) {
  const el = document.getElementById('LDSCR');
  if (!el) return;
  el.classList.toggle('on', on);
  if (msg) setText('LDTXT', msg);
}
