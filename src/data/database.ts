import type { SQLiteDatabase } from 'expo-sqlite';

export async function initializeDatabase(database: SQLiteDatabase) {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY NOT NULL,
      created_at TEXT NOT NULL,
      total INTEGER NOT NULL CHECK (total >= 0),
      payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'qris')),
      payment_status TEXT NOT NULL CHECK (payment_status IN ('pending', 'paid', 'cancelled')),
      cash_received INTEGER,
      change_due INTEGER
    );

    CREATE TABLE IF NOT EXISTS transaction_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
      subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
      FOREIGN KEY (transaction_id) REFERENCES transactions (id) ON DELETE CASCADE,
      UNIQUE (transaction_id, product_id)
    );

    CREATE INDEX IF NOT EXISTS transactions_status_created_at_idx
      ON transactions (payment_status, created_at);
    CREATE INDEX IF NOT EXISTS transactions_created_at_idx
      ON transactions (created_at);
    CREATE INDEX IF NOT EXISTS transaction_items_transaction_id_idx
      ON transaction_items (transaction_id);
  `);
}
