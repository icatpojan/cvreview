import { idbGet, idbSet } from './idb.js';

export async function sha256Hex(str) {
  const buf = new TextEncoder().encode(String(str || ''));
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash for non-HTTPS/test environments
  let h = 2166136261;
  for (let i = 0; i < buf.length; i++) {
    h ^= buf[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export async function getCached(namespace, keyInput) {
  const hash = await sha256Hex(keyInput);
  return idbGet(`cache:${namespace}:${hash}`);
}

export async function setCached(namespace, keyInput, value) {
  const hash = await sha256Hex(keyInput);
  return idbSet(`cache:${namespace}:${hash}`, value);
}
