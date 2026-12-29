import type { SQLiteDatabase } from 'expo-sqlite';
import { allProducts, type PosProduct, type ProductCategory } from '@/data/pos-products';

export type NewCatalogProduct = {
  name: string;
  category: ProductCategory;
  price: number;
  costPrice: number;
  sku: string | null;
  stock: number;
  imageUri: string | null;
};

type ProductRow = {
  id: number;
  name: string;
  category: ProductCategory;
  price: number;
  cost_price: number;
  sku: string | null;
  stock: number;
  image_uri: string | null;
};

type BuiltinProductOverrideRow = {
  product_id: string;
  name: string;
  category: ProductCategory;
  price: number;
  cost_price: number;
  sku: string | null;
  image_uri: string | null;
  is_active: number;
};

export type DeleteCatalogProductResult = {
  archived: boolean;
  imageUri: string | null;
};

function toPosProduct(row: ProductRow): PosProduct {
  return {
    id: String(row.id),
    name: row.name,
    group: row.category,
    price: row.price,
    costPrice: row.cost_price,
    sku: row.sku,
    stock: row.stock,
    image: row.image_uri ? { uri: row.image_uri } : null,
  };
}

export async function getCatalogProducts(database: SQLiteDatabase): Promise<PosProduct[]> {
  const [rows, stockRows, overrideRows] = await Promise.all([
    database.getAllAsync<ProductRow>(`
      SELECT id, name, category, price, cost_price, sku, stock, image_uri
      FROM products
      WHERE is_active = 1
      ORDER BY id DESC
    `),
    database.getAllAsync<{ product_id: string; stock: number }>(`
      SELECT product_id, stock
      FROM builtin_product_stock
    `),
    database.getAllAsync<BuiltinProductOverrideRow>(`
      SELECT product_id, name, category, price, cost_price, sku, image_uri, is_active
      FROM builtin_product_overrides
    `),
  ]);

  const stockByProductId = new Map(stockRows.map((row) => [row.product_id, row.stock]));
  const overrideByProductId = new Map(overrideRows.map((row) => [row.product_id, row]));
  const builtInProducts = allProducts.flatMap((product) => {
    const override = overrideByProductId.get(product.id);
    if (override?.is_active === 0) return [];

    return [{
      ...product,
      name: override?.name ?? product.name,
      group: override?.category ?? product.group,
      price: override?.price ?? product.price,
      costPrice: override?.cost_price ?? product.costPrice ?? 0,
      sku: override?.sku ?? product.sku ?? null,
      stock: stockByProductId.get(product.id) ?? product.stock,
      image: override?.image_uri ? { uri: override.image_uri } : product.image,
    }];
  });

  return [...builtInProducts, ...rows.map(toPosProduct)];
}

export async function getCatalogProductById(database: SQLiteDatabase, productId: string) {
  // Ambil satu produk langsung, bukan memuat seluruh katalog (termasuk
  // foto base64 semua produk di web) hanya untuk mencari satu baris.
  const builtInProduct = allProducts.find((product) => product.id === productId);
  if (builtInProduct) {
    const [override, stockRow] = await Promise.all([
      database.getFirstAsync<BuiltinProductOverrideRow>(
        `SELECT product_id, name, category, price, cost_price, sku, image_uri, is_active
        FROM builtin_product_overrides
        WHERE product_id = ?`,
        productId,
      ),
      database.getFirstAsync<{ stock: number }>(
        'SELECT stock FROM builtin_product_stock WHERE product_id = ?',
        productId,
      ),
    ]);
    if (override?.is_active === 0) return null;

    return {
      ...builtInProduct,
      name: override?.name ?? builtInProduct.name,
      group: override?.category ?? builtInProduct.group,
      price: override?.price ?? builtInProduct.price,
      costPrice: override?.cost_price ?? builtInProduct.costPrice ?? 0,
      sku: override?.sku ?? builtInProduct.sku ?? null,
      stock: stockRow?.stock ?? builtInProduct.stock,
      image: override?.image_uri ? { uri: override.image_uri } : builtInProduct.image,
    };
  }

  if (!/^\d+$/.test(productId)) return null;

  const row = await database.getFirstAsync<ProductRow>(
    `SELECT id, name, category, price, cost_price, sku, stock, image_uri
    FROM products
    WHERE id = ? AND is_active = 1`,
    Number(productId),
  );
  return row ? toPosProduct(row) : null;
}

export async function createSavedProduct(
  database: SQLiteDatabase,
  product: NewCatalogProduct,
): Promise<PosProduct> {
  const result = await database.runAsync(
    `INSERT INTO products (name, category, price, cost_price, sku, stock, image_uri)
    VALUES (?, ?, ?, ?, ?, ?, ?)`,
    product.name,
    product.category,
    product.price,
    product.costPrice,
    product.sku,
    product.stock,
    product.imageUri,
  );

  return {
    id: String(result.lastInsertRowId),
    name: product.name,
    group: product.category,
    price: product.price,
    costPrice: product.costPrice,
    sku: product.sku,
    stock: product.stock,
    image: product.imageUri ? { uri: product.imageUri } : null,
  };
}

export async function updateCatalogProduct(
  database: SQLiteDatabase,
  productId: string,
  product: NewCatalogProduct,
): Promise<PosProduct> {
  const builtInProduct = allProducts.find((item) => item.id === productId);
  let updated = false;

  await database.withTransactionAsync(async () => {
    if (product.sku) {
      const duplicate = await database.getFirstAsync<{ found: number }>(
        `SELECT 1 AS found
        FROM products
        WHERE sku = ? COLLATE NOCASE AND CAST(id AS TEXT) != ? AND is_active = 1
        UNION ALL
        SELECT 1 AS found
        FROM builtin_product_overrides
        WHERE sku = ? COLLATE NOCASE AND product_id != ? AND is_active = 1
        LIMIT 1`,
        product.sku,
        productId,
        product.sku,
        productId,
      );
      if (duplicate) throw new Error('PRODUCT_SKU_DUPLICATE');
    }

    if (builtInProduct) {
      await database.runAsync(
        `INSERT INTO builtin_product_overrides (
          product_id, name, category, price, cost_price, sku, image_uri, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        ON CONFLICT(product_id) DO UPDATE SET
          name = excluded.name,
          category = excluded.category,
          price = excluded.price,
          cost_price = excluded.cost_price,
          sku = excluded.sku,
          image_uri = excluded.image_uri,
          is_active = 1`,
        productId,
        product.name,
        product.category,
        product.price,
        product.costPrice,
        product.sku,
        product.imageUri,
      );
      await database.runAsync(
        `INSERT INTO builtin_product_stock (product_id, stock) VALUES (?, ?)
        ON CONFLICT(product_id) DO UPDATE SET stock = excluded.stock`,
        productId,
        product.stock,
      );
    } else {
      const savedProductId = Number(productId);
      if (!Number.isSafeInteger(savedProductId) || savedProductId <= 0) {
        throw new Error('PRODUCT_NOT_FOUND');
      }

      const result = await database.runAsync(
        `UPDATE products
        SET name = ?, category = ?, price = ?, cost_price = ?, sku = ?, stock = ?, image_uri = ?
        WHERE id = ? AND is_active = 1`,
        product.name,
        product.category,
        product.price,
        product.costPrice,
        product.sku,
        product.stock,
        product.imageUri,
        savedProductId,
      );
      if (result.changes !== 1) throw new Error('PRODUCT_NOT_FOUND');
    }

    updated = true;
  });

  if (!updated) throw new Error('PRODUCT_NOT_FOUND');

  return {
    id: productId,
    name: product.name,
    group: product.category,
    price: product.price,
    costPrice: product.costPrice,
    sku: product.sku,
    stock: product.stock,
    image: product.imageUri
      ? { uri: product.imageUri }
      : builtInProduct?.image ?? null,
  };
}

export async function deleteCatalogProduct(
  database: SQLiteDatabase,
  product: PosProduct,
): Promise<DeleteCatalogProductResult> {
  const builtInProduct = allProducts.find((item) => item.id === product.id);
  let result: DeleteCatalogProductResult | null = null;

  await database.withTransactionAsync(async () => {
    const hasTransactionHistory = await database.getFirstAsync<{ found: number }>(
      'SELECT 1 AS found FROM transaction_items WHERE product_id = ? LIMIT 1',
      product.id,
    );

    if (builtInProduct) {
      const imageUri = product.image && typeof product.image === 'object'
        ? product.image.uri
        : null;
      await database.runAsync(
        `INSERT INTO builtin_product_overrides (
          product_id, name, category, price, cost_price, sku, image_uri, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0)
        ON CONFLICT(product_id) DO UPDATE SET is_active = 0`,
        product.id,
        product.name,
        product.group,
        product.price,
        product.costPrice ?? 0,
        product.sku ?? null,
        imageUri,
      );
      result = { archived: true, imageUri: null };
      return;
    }

    const savedProductId = Number(product.id);
    if (!Number.isSafeInteger(savedProductId) || savedProductId <= 0) {
      throw new Error('PRODUCT_NOT_FOUND');
    }

    const storedProduct = await database.getFirstAsync<{ image_uri: string | null }>(
      `SELECT image_uri FROM products WHERE id = ? AND is_active = 1`,
      savedProductId,
    );
    if (!storedProduct) throw new Error('PRODUCT_NOT_FOUND');

    if (hasTransactionHistory) {
      const archived = await database.runAsync(
        `UPDATE products SET is_active = 0 WHERE id = ? AND is_active = 1`,
        savedProductId,
      );
      if (archived.changes !== 1) throw new Error('PRODUCT_NOT_FOUND');
      result = { archived: true, imageUri: null };
      return;
    }

    const deleted = await database.runAsync(
      'DELETE FROM products WHERE id = ? AND is_active = 1',
      savedProductId,
    );
    if (deleted.changes !== 1) throw new Error('PRODUCT_NOT_FOUND');
    result = { archived: false, imageUri: storedProduct.image_uri };
  });

  if (!result) throw new Error('PRODUCT_NOT_FOUND');
  return result;
}
