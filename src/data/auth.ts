import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

// Akun GepukPOS saat ini lokal di perangkat: pendaftaran dan login
// diverifikasi terhadap database SQLite aplikasi sendiri, tanpa server.
// Password tidak pernah disimpan apa adanya; yang disimpan hash SHA-256
// dengan salt acak per pengguna, diulang beberapa putaran supaya tebakan
// massal lebih lambat. Ini cukup untuk kunci kasir satu perangkat, tetapi
// bukan pengganti backend bila nanti akun harus dipakai lintas perangkat.
const HASH_ROUNDS = 1000;

export type AuthUser = {
  id: number;
  email: string;
};

type AuthUserRow = AuthUser & {
  passwordHash: string;
  passwordSalt: string;
};

export class AuthError extends Error {}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password: string, salt: string) {
  let hash = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${salt}:${password}`,
  );
  for (let round = 1; round < HASH_ROUNDS; round += 1) {
    hash = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${salt}:${hash}`,
    );
  }
  return hash;
}

async function startSession(database: SQLiteDatabase, userId: number) {
  await database.runAsync(
    `INSERT INTO auth_session (id, user_id, created_at)
    VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      user_id = excluded.user_id,
      created_at = excluded.created_at`,
    userId,
    new Date().toISOString(),
  );
}

export async function registerUser(
  database: SQLiteDatabase,
  emailInput: string,
  password: string,
): Promise<AuthUser> {
  const email = normalizeEmail(emailInput);
  const existing = await database.getFirstAsync<{ id: number }>(
    'SELECT id FROM auth_users WHERE email = ? COLLATE NOCASE',
    email,
  );
  if (existing) {
    throw new AuthError('Email ini sudah terdaftar. Silakan login.');
  }

  const salt = bytesToHex(await Crypto.getRandomBytesAsync(16));
  const passwordHash = await hashPassword(password, salt);
  const result = await database.runAsync(
    `INSERT INTO auth_users (email, password_hash, password_salt, created_at)
    VALUES (?, ?, ?, ?)`,
    email,
    passwordHash,
    salt,
    new Date().toISOString(),
  );

  const user = { id: result.lastInsertRowId, email };
  await startSession(database, user.id);
  return user;
}

export async function loginUser(
  database: SQLiteDatabase,
  emailInput: string,
  password: string,
): Promise<AuthUser> {
  const email = normalizeEmail(emailInput);
  const row = await database.getFirstAsync<AuthUserRow>(
    `SELECT
      id,
      email,
      password_hash AS passwordHash,
      password_salt AS passwordSalt
    FROM auth_users
    WHERE email = ? COLLATE NOCASE`,
    email,
  );

  // Pesan yang sama untuk email tidak terdaftar dan password salah,
  // supaya tidak membocorkan email mana yang punya akun.
  const invalid = new AuthError('Email atau password salah. Periksa lagi ya.');
  if (!row) throw invalid;

  const passwordHash = await hashPassword(password, row.passwordSalt);
  if (passwordHash !== row.passwordHash) throw invalid;

  await startSession(database, row.id);
  return { id: row.id, email: row.email };
}

export async function getCurrentUser(
  database: SQLiteDatabase,
): Promise<AuthUser | null> {
  return database.getFirstAsync<AuthUser>(
    `SELECT auth_users.id, auth_users.email
    FROM auth_session
    JOIN auth_users ON auth_users.id = auth_session.user_id
    WHERE auth_session.id = 1`,
  );
}

export async function logoutUser(database: SQLiteDatabase) {
  await database.runAsync('DELETE FROM auth_session WHERE id = 1');
}
