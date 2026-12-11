import type { SQLiteDatabase } from 'expo-sqlite';

export const LOCAL_PROFILE_ID = 1;

export type AccountProfile = {
  id: typeof LOCAL_PROFILE_ID;
  username: string;
  email: string;
  storeName: string;
  phone: string;
  photoUri: string | null;
};

export type AccountProfileDraft = Omit<AccountProfile, 'id' | 'photoUri'>;
export type AccountProfileField = keyof AccountProfileDraft;
export type AccountProfileErrors = Partial<Record<AccountProfileField, string>>;

type AccountProfileInput = AccountProfileDraft & { photoUri: string | null };

export function validateAccountProfile(draft: AccountProfileDraft) {
  const value: AccountProfileDraft = {
    username: draft.username.trim(),
    email: draft.email.trim().toLowerCase(),
    storeName: draft.storeName.trim(),
    phone: draft.phone.trim(),
  };
  const errors: AccountProfileErrors = {};

  if (!value.username) {
    errors.username = 'Nama pengguna tidak boleh kosong.';
  }

  if (!value.email) {
    errors.email = 'Email tidak boleh kosong.';
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) {
    errors.email = 'Masukkan alamat email dengan format yang benar.';
  }

  if (!value.storeName) {
    errors.storeName = 'Nama toko tidak boleh kosong.';
  }

  const phoneDigits = value.phone.replace(/\D/g, '');
  if (!value.phone) {
    errors.phone = 'Nomor telepon tidak boleh kosong.';
  } else if (!/^\+?[0-9][0-9\s().-]*[0-9]$/.test(value.phone)
    || phoneDigits.length < 8
    || phoneDigits.length > 15) {
    errors.phone = 'Masukkan nomor telepon yang valid (8–15 digit).';
  }

  return { errors, value };
}

export async function getAccountProfile(
  database: SQLiteDatabase,
): Promise<AccountProfile | null> {
  return database.getFirstAsync<AccountProfile>(
    `SELECT
      id,
      username,
      email,
      store_name AS storeName,
      phone,
      photo_uri AS photoUri
    FROM account_profile
    WHERE id = ?`,
    LOCAL_PROFILE_ID,
  );
}

export async function saveAccountProfile(
  database: SQLiteDatabase,
  profile: AccountProfileInput,
): Promise<AccountProfile> {
  const result = await database.runAsync(
    `INSERT INTO account_profile (id, username, email, store_name, phone, photo_uri)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      email = excluded.email,
      store_name = excluded.store_name,
      phone = excluded.phone,
      photo_uri = excluded.photo_uri`,
    LOCAL_PROFILE_ID,
    profile.username,
    profile.email,
    profile.storeName,
    profile.phone,
    profile.photoUri,
  );

  if (result.changes !== 1) {
    throw new Error('ACCOUNT_PROFILE_NOT_SAVED');
  }

  return { id: LOCAL_PROFILE_ID, ...profile };
}
