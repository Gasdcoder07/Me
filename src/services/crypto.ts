import { gcm } from '@noble/ciphers/aes.js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

// One 256-bit key protects the database (SQLCipher) and every stored document file.
// It lives in the Keychain, never leaves this device, and is only loaded after a biometric unlock.
const MASTER_KEY_NAME = 'mi.masterKey';
const MASTER_KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
};

// Fallback for devices without a screen lock. The master key is either kept inside a small SQLCipher
// database unlocked by the app password, or, when SQLCipher is not available (Expo Go), kept in
// SecureStore behind a verifier derived with the native SHA-256 implementation.
const PASSWORD_MODE_KEY = 'mi.masterKey.mode';
const PASSWORD_VERIFIER_KEY = 'mi.masterKey.verifier';
const PASSWORD_DB_NAME = 'mi.password.db';
const PASSWORD_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
const PASSWORD_SALT_BYTES = 16;
// Prefix the passphrase so a password can never be read as a raw hexadecimal key by SQLCipher.
const PASSWORD_PASSPHRASE_PREFIX = 'mi:v1:';
// Record written by the previous PBKDF2 implementation. It is no longer readable here and is removed
// on the next launch; the user creates the app password again.
const LEGACY_PASSWORD_KEY_NAME = 'mi.masterKey.password';

export const MIN_PASSWORD_LENGTH = 8;

const KEY_BYTES = 32;
const NONCE_BYTES = 12;
// Leading byte of every sealed blob, so the format can change later without guessing.
const FORMAT_VERSION = 1;
const VERIFIER_VERSION = 1;

type PasswordUnlockMode = 'sqlcipher' | 'verifier';

type VerifierRecord = {
  version: number;
  salt: string;
  verifier: string;
};

// Held in memory only while the vault is unlocked. clearMasterKey() wipes it on lock.
let masterKey: Uint8Array | null = null;
// undefined: not checked yet. null: this install has no app password.
let passwordUnlockMode: PasswordUnlockMode | null | undefined;

// Loads the key from the Keychain, creating it on first launch. Called by AppLock after Face ID / Touch ID.
// Throws if the device has no passcode, because the Keychain refuses the write.
export async function unlockMasterKey(): Promise<void> {
  if (masterKey) return;

  // Never create a second master key behind the back of an app password: the encrypted data would be lost.
  if (await hasPasswordUnlock()) {
    throw new Error('The vault is protected by an app password');
  }

  const stored = await SecureStore.getItemAsync(MASTER_KEY_NAME, MASTER_KEY_OPTIONS);
  if (stored) {
    masterKey = hexToBytes(stored);
    return;
  }

  const created = Crypto.getRandomBytes(KEY_BYTES);
  await SecureStore.setItemAsync(MASTER_KEY_NAME, bytesToHex(created), MASTER_KEY_OPTIONS);
  masterKey = created;
}

export function clearMasterKey(): void {
  masterKey?.fill(0);
  masterKey = null;
}

// True when this install is protected by an app password instead of the device screen lock.
export async function hasPasswordUnlock(): Promise<boolean> {
  return (await getPasswordUnlockMode()) !== null;
}

// First-launch setup on a device with no passcode, PIN or biometrics. Reuses an existing master key when it
// is still readable, so a vault created before the password was added stays accessible.
export async function createMasterKeyWithPassword(password: string): Promise<void> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password needs at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (await hasPasswordUnlock()) {
    throw new Error('The app password is already configured');
  }

  const existingKey = await readStoredMasterKey();
  const key = existingKey ?? Crypto.getRandomBytes(KEY_BYTES);
  const mode: PasswordUnlockMode = (await supportsSqlCipher()) ? 'sqlcipher' : 'verifier';

  if (mode === 'sqlcipher') {
    await createPasswordDatabase(password, key);
    // Do not leave the plain Keychain copy behind: it would bypass the password.
    await SecureStore.deleteItemAsync(MASTER_KEY_NAME).catch(() => undefined);
  } else {
    await createPasswordVerifier(password, key);
  }

  await SecureStore.deleteItemAsync(LEGACY_PASSWORD_KEY_NAME, PASSWORD_OPTIONS).catch(() => undefined);
  await SecureStore.setItemAsync(PASSWORD_MODE_KEY, mode, PASSWORD_OPTIONS);

  passwordUnlockMode = mode;
  masterKey = key;
}

// Returns false for a wrong password: SQLCipher rejects the read and the verifier does not match.
export async function unlockMasterKeyWithPassword(password: string): Promise<boolean> {
  const mode = await getPasswordUnlockMode();
  if (mode === 'sqlcipher') return unlockWithPasswordDatabase(password);
  if (mode === 'verifier') return unlockWithPasswordVerifier(password);
  return false;
}

// The statement SQLCipher needs right after the database opens. Uses the raw-key form, so no passphrase
// derivation runs at each open.
export function sqlCipherKeyStatement(): string {
  return `PRAGMA key = "x'${bytesToHex(requireMasterKey())}'"`;
}

// Output layout: version (1 byte) | nonce (12 bytes) | ciphertext + authentication tag.
export function sealBytes(plain: Uint8Array): Uint8Array {
  return sealWithKey(requireMasterKey(), plain);
}

function sealWithKey(key: Uint8Array, plain: Uint8Array): Uint8Array {
  const nonce = Crypto.getRandomBytes(NONCE_BYTES);
  const cipherText = gcm(key, nonce).encrypt(plain);

  const sealed = new Uint8Array(1 + NONCE_BYTES + cipherText.length);
  sealed[0] = FORMAT_VERSION;
  sealed.set(nonce, 1);
  sealed.set(cipherText, 1 + NONCE_BYTES);
  return sealed;
}

// Throws if the blob was altered or the key is wrong: GCM authenticates the data before returning it.
export function openBytes(sealed: Uint8Array): Uint8Array {
  return openWithKey(requireMasterKey(), sealed);
}

function openWithKey(key: Uint8Array, sealed: Uint8Array): Uint8Array {
  if (sealed.length <= 1 + NONCE_BYTES || sealed[0] !== FORMAT_VERSION) {
    throw new Error('Unknown encrypted format');
  }

  const nonce = sealed.subarray(1, 1 + NONCE_BYTES);
  return gcm(key, nonce).decrypt(sealed.subarray(1 + NONCE_BYTES));
}

function requireMasterKey(): Uint8Array {
  if (!masterKey) throw new Error('The vault is locked');
  return masterKey;
}

async function getPasswordUnlockMode(): Promise<PasswordUnlockMode | null> {
  if (passwordUnlockMode !== undefined) return passwordUnlockMode;

  try {
    const stored = await SecureStore.getItemAsync(PASSWORD_MODE_KEY, PASSWORD_OPTIONS);
    passwordUnlockMode = stored === 'sqlcipher' || stored === 'verifier' ? stored : null;
  } catch {
    passwordUnlockMode = null;
  }

  // The old slow-KDF record cannot be used anymore. Drop it so the setup starts from a clean state.
  if (passwordUnlockMode === null) {
    await SecureStore.deleteItemAsync(LEGACY_PASSWORD_KEY_NAME, PASSWORD_OPTIONS).catch(() => undefined);
  }

  return passwordUnlockMode;
}

// SQLCipher is part of the development and production builds, but not of Expo Go. The in-memory database
// touches no files, so probing it is safe on every launch.
async function supportsSqlCipher(): Promise<boolean> {
  let db: SQLite.SQLiteDatabase | null = null;

  try {
    db = await SQLite.openDatabaseAsync(':memory:');
    const row = await db.getFirstAsync<{ cipher_version?: string | null }>('PRAGMA cipher_version');
    return typeof row?.cipher_version === 'string' && row.cipher_version.length > 0;
  } catch {
    return false;
  } finally {
    if (db) await db.closeAsync().catch(() => undefined);
  }
}

async function createPasswordDatabase(password: string, key: Uint8Array): Promise<void> {
  // Any file left by an interrupted setup belongs to no configured password, so start over.
  await SQLite.deleteDatabaseAsync(PASSWORD_DB_NAME).catch(() => undefined);

  const db = await SQLite.openDatabaseAsync(PASSWORD_DB_NAME);
  try {
    await db.execAsync(`PRAGMA key = '${escapeSqlLiteral(PASSWORD_PASSPHRASE_PREFIX + password)}'`);
    await db.execAsync('CREATE TABLE vault (id INTEGER PRIMARY KEY CHECK (id = 1), key TEXT NOT NULL)');
    await db.runAsync('INSERT INTO vault (id, key) VALUES (1, ?)', bytesToHex(key));
  } finally {
    await db.closeAsync().catch(() => undefined);
  }
}

async function unlockWithPasswordDatabase(password: string): Promise<boolean> {
  let db: SQLite.SQLiteDatabase | null = null;

  try {
    db = await SQLite.openDatabaseAsync(PASSWORD_DB_NAME);
    await db.execAsync(`PRAGMA key = '${escapeSqlLiteral(PASSWORD_PASSPHRASE_PREFIX + password)}'`);

    const row = await db.getFirstAsync<{ key: string }>('SELECT key FROM vault WHERE id = 1');
    const storedKey = row?.key;
    if (typeof storedKey !== 'string' || storedKey.length !== KEY_BYTES * 2) return false;

    masterKey = hexToBytes(storedKey);
    return true;
  } catch {
    // A wrong password makes SQLCipher reject the first read.
    return false;
  } finally {
    if (db) await db.closeAsync().catch(() => undefined);
  }
}

// Expo Go has no SQLCipher. Keep the master key in SecureStore and store a salted native-SHA-256
// verifier, so the app password still gates the vault while the device has no screen lock.
async function createPasswordVerifier(password: string, key: Uint8Array): Promise<void> {
  const salt = bytesToHex(Crypto.getRandomBytes(PASSWORD_SALT_BYTES));
  const verifier = await digestPassword(salt, password);
  const record: VerifierRecord = { version: VERIFIER_VERSION, salt, verifier };

  await SecureStore.setItemAsync(MASTER_KEY_NAME, bytesToHex(key), PASSWORD_OPTIONS);
  await SecureStore.setItemAsync(PASSWORD_VERIFIER_KEY, JSON.stringify(record), PASSWORD_OPTIONS);
}

async function unlockWithPasswordVerifier(password: string): Promise<boolean> {
  const serialized = await SecureStore.getItemAsync(PASSWORD_VERIFIER_KEY, PASSWORD_OPTIONS);
  const record = parseVerifierRecord(serialized);
  if (!record) return false;

  const verifier = await digestPassword(record.salt, password);
  if (!constantTimeEqual(verifier, record.verifier)) return false;

  const storedKey = await SecureStore.getItemAsync(MASTER_KEY_NAME, PASSWORD_OPTIONS);
  if (!storedKey || storedKey.length !== KEY_BYTES * 2) return false;

  masterKey = hexToBytes(storedKey);
  return true;
}

function digestPassword(salt: string, password: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${password}`, {
    encoding: Crypto.CryptoEncoding.HEX,
  }).then((digest) => digest.toLowerCase());
}

function parseVerifierRecord(serialized: string | null): VerifierRecord | null {
  if (!serialized) return null;

  try {
    const value: unknown = JSON.parse(serialized);
    if (typeof value !== 'object' || value === null) return null;

    const record = value as Partial<VerifierRecord>;
    if (
      record.version !== VERIFIER_VERSION ||
      typeof record.salt !== 'string' ||
      record.salt.length % 2 !== 0 ||
      typeof record.verifier !== 'string' ||
      record.verifier.length % 2 !== 0
    ) {
      return null;
    }

    return { version: record.version, salt: record.salt, verifier: record.verifier.toLowerCase() };
  } catch {
    return null;
  }
}

async function readStoredMasterKey(): Promise<Uint8Array | null> {
  try {
    const stored = await SecureStore.getItemAsync(MASTER_KEY_NAME);
    return stored && stored.length === KEY_BYTES * 2 ? hexToBytes(stored) : null;
  } catch {
    return null;
  }
}

function escapeSqlLiteral(value: string): string {
  return value.replace(/'/g, "''");
}

function constantTimeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;

  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}
