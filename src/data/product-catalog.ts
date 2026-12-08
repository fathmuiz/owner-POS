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
  const [rows, stockRows] = await Promise.all([
    database.getAllAsync<ProductRow>(`
      SELECT id, name, category, price, cost_price, sku, stock, image_uri
      FROM products
      ORDER BY id DESC
    `),
    database.getAllAsync<{ product_id: string; stock: number }>(`
      SELECT product_id, stock
      FROM builtin_product_stock
    `),
  ]);
  const stockByProductId = new Map(stockRows.map((row) => [row.product_id, row.stock]));
  const builtInProducts = allProducts.map((product) => ({
    ...product,
    stock: stockByProductId.get(product.id) ?? product.stock,
  }));

  return [...builtInProducts, ...rows.map(toPosProduct)];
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
