// src/core/auth.js — Login/logout del único usuario administrador (por ahora).

import { apiCall } from './api.js';
import { setSession, clearSession } from './state.js';

const STORAGE_KEY = 'inv_mant_session';

export async function login(email, password) {
  const res = await apiCall('fn_login', { p_email: email, p_password: password });
  if (!res.ok) return res;
  setSession(res);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(res));
  return res;
}

export function logout() {
  clearSession();
  localStorage.removeItem(STORAGE_KEY);
  window.location.reload();
}

// Restaura la sesión guardada al recargar la página (el token expira a los
// 7 días en el servidor — si ya venció, la primera llamada a apiCall() lo
// detecta con un 401 y fuerza un logout limpio).
export function restoreSession() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    setSession(s);
    return s;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return null;
  }
}
