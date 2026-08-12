// src/core/config.js — Conexión a Supabase (proyecto propio, separado de Zaiko)
//
// TODO: reemplazar con las credenciales del proyecto Supabase nuevo una vez
// creado (ver checklist en Arquitectura Técnica v1, §15). Hasta entonces el
// subproyecto no puede llamar al backend real.
export const SUPABASE_URL = 'https://dpegqkqathyutijhhupc.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRwZWdxa3FhdGh5dXRpamhodXBjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODU0MzQwNTQsImV4cCI6MjEwMTAxMDA1NH0.aojSEt1tpmygoNuFpuH8rx_0ZRovM4rpmFQPEi50NYI';

export const EDGE_FUNCTION = 'inventario-mantenimiento-api';

export const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
