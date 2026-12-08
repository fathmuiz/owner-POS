import type { SQLiteDatabase } from 'expo-sqlite';

export type PaymentMethod = 'cash' | 'qris';
export type PaymentStatus = 'pending' | 'paid' | 'cancelled';

export type SaleItem = {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
};

export type SaleTransaction = {
  id: string;
  createdAt: string;
  items: SaleItem[];
  total: number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  cashReceived: number | null;
  changeDue: number | null;
};

type StoredTransaction = Omit<SaleTransaction, 'items'>;

type StoredSaleItem = SaleItem;

async function decreaseStockForItems(database: SQLiteDatabase, items: SaleItem[]) {
  for (const item of items) {
    const builtInStockResult = await database.runAsync(
      `UPDATE builtin_product_stock
        SET stock = stock - ?
        WHERE product_id = ? AND stock >= ?`,
      item.quantity,
      item.productId,
      item.quantity,
    );

    if (builtInStockResult.changes === 1) continue;

    const savedProductStockResult = await database.runAsync(
      `UPDATE products
        SET stock = stock - ?
        WHERE CAST(id AS TEXT) = ? AND stock >= ?`,
      item.quantity,
      item.productId,
      item.quantity,
    );

    if (savedProductStockResult.changes !== 1) {
      throw new Error(`Stok ${item.productName} tidak cukup. Muat ulang katalog dan periksa jumlah stoknya.`);
    }
  }
}

export async function saveTransaction(database: SQLiteDatabase, transaction: SaleTransaction) {
  await database.withTransactionAsync(async () => {
    await database.runAsync(
      `INSERT INTO transactions (
        id, created_at, total, payment_method, payment_status, cash_received, change_due
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      transaction.id,
      transaction.createdAt,
      transaction.total,
      transaction.paymentMethod,
      transaction.status,
      transaction.cashReceived,
      transaction.changeDue,
    );

    for (const item of transaction.items) {
      await database.runAsync(
        `INSERT INTO transaction_items (
          transaction_id, product_id, product_name, quantity, unit_price, subtotal
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        transaction.id,
        item.productId,
        item.productName,
        item.quantity,
        item.unitPrice,
        item.subtotal,
      );
    }

    if (transaction.status === 'paid') {
      await decreaseStockForItems(database, transaction.items);
    }
  });
}

export async function markTransactionPaid(
  database: SQLiteDatabase,
  transactionId: string,
  paidAt: string,
) {
  await database.withTransactionAsync(async () => {
    const result = await database.runAsync(
      `UPDATE transactions
        SET payment_status = 'paid', created_at = ?
        WHERE id = ? AND payment_status = 'pending'`,
      paidAt,
      transactionId,
    );

    if (result.changes !== 1) {
      throw new Error('Transaksi tidak ditemukan atau tidak lagi menunggu pembayaran.');
    }

    const items = await database.getAllAsync<StoredSaleItem>(
      `SELECT
        product_id AS productId,
        product_name AS productName,
        quantity,
        unit_price AS unitPrice,
        subtotal
      FROM transaction_items
      WHERE transaction_id = ?`,
      transactionId,
    );
    await decreaseStockForItems(database, items);
  });
}

export async function markTransactionCancelled(database: SQLiteDatabase, transactionId: string) {
  const result = await database.runAsync(
    `UPDATE transactions
      SET payment_status = 'cancelled'
      WHERE id = ? AND payment_status = 'pending'`,
    transactionId,
  );

  if (result.changes !== 1) {
    throw new Error('Transaksi tidak ditemukan atau tidak lagi menunggu pembayaran.');
  }
}

export async function getTransactionById(database: SQLiteDatabase, transactionId: string) {
  const transaction = await database.getFirstAsync<StoredTransaction>(
    `SELECT
      id,
      created_at AS createdAt,
      total,
      payment_method AS paymentMethod,
      payment_status AS status,
      cash_received AS cashReceived,
      change_due AS changeDue
    FROM transactions
    WHERE id = ?`,
    transactionId,
  );

  if (!transaction) return null;

  const items = await database.getAllAsync<StoredSaleItem>(
    `SELECT
      product_id AS productId,
      product_name AS productName,
      quantity,
      unit_price AS unitPrice,
      subtotal
    FROM transaction_items
    WHERE transaction_id = ?
    ORDER BY id`,
    transactionId,
  );

  return { ...transaction, items } as SaleTransaction;
}

export type TransactionHistoryFilter = {
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
};

export type TransactionHistoryEntry = Omit<SaleTransaction, 'items'> & {
  itemCount: number;
  productTypeCount: number;
};


function getLocalDateStart(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);

  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function isValidTimeKey(timeKey: string) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(timeKey);
}

export function getTransactionHistoryFilterError(filter: TransactionHistoryFilter) {
  if (filter.startDate && !getLocalDateStart(filter.startDate)) {
    return 'Tanggal mulai tidak valid. Gunakan tanggal yang benar.';
  }
  if (filter.endDate && !getLocalDateStart(filter.endDate)) {
    return 'Tanggal akhir tidak valid. Gunakan tanggal yang benar.';
  }
  if (filter.startDate && filter.endDate && filter.startDate > filter.endDate) {
    return 'Tanggal mulai tidak boleh melebihi tanggal akhir.';
  }
  if (filter.startTime && !isValidTimeKey(filter.startTime)) {
    return 'Waktu mulai tidak valid. Gunakan format HH:mm.';
  }
  if (filter.endTime && !isValidTimeKey(filter.endTime)) {
    return 'Waktu akhir tidak valid. Gunakan format HH:mm.';
  }
  if (filter.startTime && filter.endTime && filter.startTime > filter.endTime) {
    return 'Waktu mulai tidak boleh melebihi waktu akhir.';
  }

  return null;
}

export async function getTransactionHistory(
  database: SQLiteDatabase,
  filter: TransactionHistoryFilter,
) {
  const filterError = getTransactionHistoryFilterError(filter);
  if (filterError) throw new Error(filterError);

  const conditions: string[] = [];
  const params: string[] = [];

  if (filter.startDate) {
    const start = getLocalDateStart(filter.startDate);
    if (start) {
      conditions.push('t.created_at >= ?');
      params.push(start.toISOString());
    }
  }

  if (filter.endDate) {
    const endExclusive = getLocalDateStart(filter.endDate);
    if (endExclusive) {
      endExclusive.setDate(endExclusive.getDate() + 1);
      conditions.push('t.created_at < ?');
      params.push(endExclusive.toISOString());
    }
  }

  if (filter.startTime) {
    conditions.push("strftime('%H:%M', t.created_at, 'localtime') >= ?");
    params.push(filter.startTime);
  }

  if (filter.endTime) {
    conditions.push("strftime('%H:%M', t.created_at, 'localtime') <= ?");
    params.push(filter.endTime);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return database.getAllAsync<TransactionHistoryEntry>(
    `SELECT
      t.id,
      t.created_at AS createdAt,
      t.total,
      t.payment_method AS paymentMethod,
      t.payment_status AS status,
      t.cash_received AS cashReceived,
      t.change_due AS changeDue,
      COALESCE(SUM(item.quantity), 0) AS itemCount,
      COUNT(DISTINCT item.product_id) AS productTypeCount
    FROM transactions AS t
    LEFT JOIN transaction_items AS item ON item.transaction_id = t.id
    ${whereClause}
    GROUP BY t.id
    ORDER BY t.created_at DESC, t.id DESC`,
    params,
  );
}

export async function getTransactions(database: SQLiteDatabase) {
  const transactions = await database.getAllAsync<StoredTransaction>(
    `SELECT
      id,
      created_at AS createdAt,
      total,
      payment_method AS paymentMethod,
      payment_status AS status,
      cash_received AS cashReceived,
      change_due AS changeDue
    FROM transactions
    ORDER BY created_at DESC`,
  );

  const hydratedTransactions: SaleTransaction[] = [];
  for (const transaction of transactions) {
    const fullTransaction = await getTransactionById(database, transaction.id);
    if (fullTransaction) hydratedTransactions.push(fullTransaction);
  }
  return hydratedTransactions;
}

export async function getPaidTransactions(database: SQLiteDatabase) {
  const transactions = await database.getAllAsync<StoredTransaction>(
    `SELECT
      id,
      created_at AS createdAt,
      total,
      payment_method AS paymentMethod,
      payment_status AS status,
      cash_received AS cashReceived,
      change_due AS changeDue
    FROM transactions
    WHERE payment_status = 'paid'
    ORDER BY created_at DESC`,
  );

  const paidTransactions: SaleTransaction[] = [];
  for (const transaction of transactions) {
    const fullTransaction = await getTransactionById(database, transaction.id);
    if (fullTransaction) paidTransactions.push(fullTransaction);
  }
  return paidTransactions;
}

export async function getPaidSalesTotal(database: SQLiteDatabase) {
  const result = await database.getFirstAsync<{ total: number | null }>(
    `SELECT COALESCE(SUM(total), 0) AS total
    FROM transactions
    WHERE payment_status = 'paid'`,
  );
  return result?.total ?? 0;
}

export type SalesReportFilter = TransactionHistoryFilter;

export type SalesReportDailyTotal = {
  dateKey: string;
  total: number;
  transactionCount: number;
};

export type SalesReportProduct = {
  productId: string;
  productName: string;
  quantity: number;
  revenue: number;
};

export type SalesReportPaymentMethod = {
  paymentMethod: PaymentMethod;
  total: number;
  transactionCount: number;
  percentage: number;
};

export type SalesReport = {
  totalSales: number;
  transactionCount: number;
  soldQuantity: number;
  averageTransaction: number;
  dailySales: SalesReportDailyTotal[];
  topProducts: SalesReportProduct[];
  paymentMethods: SalesReportPaymentMethod[];
};

type SalesReportRow = {
  id: string;
  createdAt: string;
  total: number;
  paymentMethod: PaymentMethod;
  productId: string | null;
  productName: string | null;
  quantity: number | null;
  subtotal: number | null;
};

export function getSalesReportFilterError(filter: SalesReportFilter) {
  return getTransactionHistoryFilterError(filter);
}

function getLocalDateKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export async function getSalesReport(
  database: SQLiteDatabase,
  filter: SalesReportFilter,
): Promise<SalesReport> {
  const filterError = getSalesReportFilterError(filter);
  if (filterError) throw new Error(filterError);

  const conditions = ['t.payment_status = ?'];
  const params = ['paid'];

  if (filter.startDate) {
    const start = getLocalDateStart(filter.startDate);
    if (start) {
      conditions.push('t.created_at >= ?');
      params.push(start.toISOString());
    }
  }

  if (filter.endDate) {
    const endExclusive = getLocalDateStart(filter.endDate);
    if (endExclusive) {
      endExclusive.setDate(endExclusive.getDate() + 1);
      conditions.push('t.created_at < ?');
      params.push(endExclusive.toISOString());
    }
  }

  if (filter.startTime) {
    conditions.push("strftime('%H:%M', t.created_at, 'localtime') >= ?");
    params.push(filter.startTime);
  }

  if (filter.endTime) {
    conditions.push("strftime('%H:%M', t.created_at, 'localtime') <= ?");
    params.push(filter.endTime);
  }

  const rows = await database.getAllAsync<SalesReportRow>(
    `SELECT
      t.id,
      t.created_at AS createdAt,
      t.total,
      t.payment_method AS paymentMethod,
      item.product_id AS productId,
      item.product_name AS productName,
      item.quantity,
      item.subtotal
    FROM transactions AS t
    LEFT JOIN transaction_items AS item ON item.transaction_id = t.id
    WHERE ${conditions.join(' AND ')}
    ORDER BY t.created_at ASC, t.id ASC, item.id ASC`,
    params,
  );

  const transactions = new Map<string, SalesReportRow>();
  const dailySales = new Map<string, SalesReportDailyTotal>();
  const products = new Map<string, SalesReportProduct>();
  const paymentMethods = new Map<PaymentMethod, { total: number; transactionCount: number }>([
    ['cash', { total: 0, transactionCount: 0 }],
    ['qris', { total: 0, transactionCount: 0 }],
  ]);
  let totalSales = 0;
  let soldQuantity = 0;

  for (const row of rows) {
    if (!transactions.has(row.id)) {
      transactions.set(row.id, row);
      totalSales += row.total;

      const paymentSummary = paymentMethods.get(row.paymentMethod);
      if (paymentSummary) {
        paymentSummary.total += row.total;
        paymentSummary.transactionCount += 1;
      }

      const dateKey = getLocalDateKey(row.createdAt);
      if (dateKey) {
        const day = dailySales.get(dateKey) ?? { dateKey, total: 0, transactionCount: 0 };
        day.total += row.total;
        day.transactionCount += 1;
        dailySales.set(dateKey, day);
      }
    }

    if (row.productId && row.productName && row.quantity !== null) {
      const product = products.get(row.productId) ?? {
        productId: row.productId,
        productName: row.productName,
        quantity: 0,
        revenue: 0,
      };
      product.productName = row.productName;
      product.quantity += row.quantity;
      product.revenue += row.subtotal ?? 0;
      soldQuantity += row.quantity;
      products.set(row.productId, product);
    }
  }

  const transactionCount = transactions.size;
  return {
    totalSales,
    transactionCount,
    soldQuantity,
    averageTransaction: transactionCount > 0 ? totalSales / transactionCount : 0,
    dailySales: Array.from(dailySales.values()).sort((left, right) => left.dateKey.localeCompare(right.dateKey)),
    topProducts: Array.from(products.values()).sort((left, right) => (
      right.quantity - left.quantity
      || right.revenue - left.revenue
      || left.productName.localeCompare(right.productName, 'id-ID')
    )),
    paymentMethods: Array.from(paymentMethods.entries()).map(([paymentMethod, summary]) => ({
      paymentMethod,
      total: summary.total,
      transactionCount: summary.transactionCount,
      percentage: totalSales > 0 ? Math.round((summary.total / totalSales) * 100) : 0,
    })),
  };
}
