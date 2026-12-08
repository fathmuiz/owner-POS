import type { SQLiteDatabase } from 'expo-sqlite';
import { allProducts } from '@/data/pos-products';

const PRODUCTS_TABLE_SCHEMA = `CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  category TEXT NOT NULL CHECK (category IN ('Makanan', 'Minuman', 'Paket Portal')),
  price INTEGER NOT NULL CHECK (price > 0),
  cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  sku TEXT CHECK (sku IS NULL OR length(trim(sku)) > 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  image_uri TEXT
);`;

async function migrateProductCategories(database: SQLiteDatabase) {
  const table = await database.getFirstAsync<{ sql: string | null }>(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'products'`,
  );
  if (!table?.sql || table.sql.includes('Paket Portal')) return;

  await database.withTransactionAsync(async () => {
    await database.execAsync(`
      ALTER TABLE products RENAME TO products_legacy;
      ${PRODUCTS_TABLE_SCHEMA}
      INSERT INTO products (id, name, category, price, cost_price, sku, stock, image_uri)
      SELECT id, name, category, price, cost_price, sku, stock, image_uri
      FROM products_legacy;
      DROP TABLE products_legacy;
    `);
  });
}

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

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL CHECK (length(trim(name)) > 0),
      category TEXT NOT NULL CHECK (category IN ('Makanan', 'Minuman', 'Paket Portal')),
      price INTEGER NOT NULL CHECK (price > 0),
      cost_price INTEGER NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
      sku TEXT CHECK (sku IS NULL OR length(trim(sku)) > 0),
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
      image_uri TEXT
    );

    CREATE TABLE IF NOT EXISTS builtin_product_stock (
      product_id TEXT PRIMARY KEY NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0)
    );
  `);

  await migrateProductCategories(database);

  await database.execAsync(`
    CREATE UNIQUE INDEX IF NOT EXISTS products_sku_unique_idx
      ON products (sku COLLATE NOCASE)
      WHERE sku IS NOT NULL;

    CREATE INDEX IF NOT EXISTS transactions_status_created_at_idx
      ON transactions (payment_status, created_at);
    CREATE INDEX IF NOT EXISTS transactions_created_at_idx
      ON transactions (created_at);
    CREATE INDEX IF NOT EXISTS transaction_items_transaction_id_idx
      ON transaction_items (transaction_id);
  `);

  for (const product of allProducts) {
    await database.runAsync(
      `INSERT OR IGNORE INTO builtin_product_stock (product_id, stock) VALUES (?, ?)`,
      product.id,
      product.stock,
    );
  }
}
