// src/utils/pinSecurity.ts
import { localPrefs } from './storage';

const PIN_VERIFIER_KEY = 'zar_pin_verifier';
const PBKDF2_ITERATIONS = 100_000;

interface StoredPinVerifier {
  saltHex: string;
  hashHex: string;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

async function derivePinHash(pin: string, salt: Uint8Array): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return bytesToHex(new Uint8Array(bits));
}

/** Strips any non-ASCII digits and caps length at 8 digits. */
export function sanitizePinInput(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, 8);
}

export function hasPinCode(): boolean {
  return (
    localPrefs.getBoolean('HAS_SECURITY_CODE') &&
    localStorage.getItem(PIN_VERIFIER_KEY) !== null
  );
}

export async function setPinCode(pin: string): Promise<void> {
  if (!/^[0-9]{4,8}$/.test(pin)) {
    throw new Error('PIN must be 4 to 8 English digits (0–9).');
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hashHex = await derivePinHash(pin, salt);
  const payload: StoredPinVerifier = {
    saltHex: bytesToHex(salt),
    hashHex,
  };

  localStorage.setItem(PIN_VERIFIER_KEY, JSON.stringify(payload));
  localPrefs.setBoolean('HAS_SECURITY_CODE', true);
}

export async function verifyPinCode(pin: string): Promise<boolean> {
  const raw = localStorage.getItem(PIN_VERIFIER_KEY);
  if (!raw) return false;

  try {
    const parsed = JSON.parse(raw) as StoredPinVerifier;
    const derived = await derivePinHash(pin, hexToBytes(parsed.saltHex));
    return derived === parsed.hashHex;
  } catch {
    return false;
  }
}

export function clearPinCode(): void {
  localStorage.removeItem(PIN_VERIFIER_KEY);
  localPrefs.setBoolean('HAS_SECURITY_CODE', false);
}