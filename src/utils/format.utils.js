// src/utils/format.utils.js — Formato de números y moneda.

export function fmtNum(n, decimales = 2) {
  const v = Number(n) || 0;
  const esEntero = Number.isInteger(v);
  return v.toLocaleString('es-CO', {
    minimumFractionDigits: esEntero ? 0 : decimales,
    maximumFractionDigits: decimales,
  });
}

export function fmtMoneda(n) {
  return '$' + Math.round(Number(n) || 0).toLocaleString('es-CO');
}

export function sortByNorm(arr, key) {
  const norm = (s) => String(s || '').toLowerCase()
    .replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i')
    .replace(/[óòö]/g, 'o').replace(/[úùü]/g, 'u');
  return [...arr].sort((a, b) => norm(a[key]).localeCompare(norm(b[key])));
}
