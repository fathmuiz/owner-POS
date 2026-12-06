
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import { formatReceiptDate, formatRupiah } from '@/data/receipt-format';
import type { SaleTransaction } from '@/data/transactions';

const RECEIPT_WIDTH = 226;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character] ?? character;
  });
}

function estimateReceiptHeight(transaction: SaleTransaction) {
  const estimatedItemHeight = transaction.items.reduce((height, item) => {
    const wrappedNameLines = Math.max(1, Math.ceil(item.productName.length / 28));
    return height + 48 + wrappedNameLines * 14;
  }, 0);
  const transactionIdLines = Math.max(1, Math.ceil(transaction.id.length / 30));
  const cashDetailsHeight = transaction.paymentMethod === 'cash' ? 40 : 0;

  return 360 + estimatedItemHeight + (transactionIdLines - 1) * 14 + cashDetailsHeight;
}

function createReceiptHtml(transaction: SaleTransaction) {
  const paymentMethod = transaction.paymentMethod === 'cash' ? 'Tunai' : 'QRIS';
  const itemsHtml = transaction.items
    .map((item) => `
      <section class="item">
        <div class="item-name">${escapeHtml(item.productName)}</div>
        <div class="row detail-row">
          <span>${item.quantity} x ${formatRupiah(item.unitPrice)}</span>
          <span class="amount">${formatRupiah(item.subtotal)}</span>
        </div>
      </section>
    `)
    .join('');

  const paymentDetails = transaction.paymentMethod === 'cash'
    ? `
      ${transaction.cashReceived !== null ? `<div class="row"><span>Tunai</span><span class="amount">${formatRupiah(transaction.cashReceived)}</span></div>` : ''}
      ${transaction.changeDue !== null ? `<div class="row"><span>Kembalian</span><span class="amount">${formatRupiah(transaction.changeDue)}</span></div>` : ''}
    `
    : '';

  return `<!DOCTYPE html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      @page { margin: 0; }
      * { box-sizing: border-box; }
      html, body { width: 100%; margin: 0; padding: 0; background: #fff; color: #262626; }
      body { padding: 18px; font-family: Arial, Helvetica, sans-serif; font-size: 10px; }
      .receipt { width: 100%; }
      .business { margin: 0; text-align: center; font-size: 15px; font-weight: 700; }
      .subtitle { margin: 5px 0 12px; text-align: center; color: #666; font-size: 10px; }
      .divider { margin: 10px 0; border-top: 1px dashed #aaa; }
      .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; line-height: 1.45; }
      .meta-label { flex: 0 0 42%; color: #555; }
      .meta-value { flex: 1; text-align: right; overflow-wrap: anywhere; }
      .item { margin: 0 0 10px; page-break-inside: avoid; }
      .item-name { margin-bottom: 2px; font-size: 10px; font-weight: 700; overflow-wrap: anywhere; }
      .detail-row { color: #555; }
      .amount { flex-shrink: 0; text-align: right; white-space: nowrap; }
      .total { align-items: center; font-size: 13px; font-weight: 700; }
      .thanks { margin: 14px 0 0; text-align: center; font-size: 11px; font-weight: 700; }
      .farewell { margin: 4px 0 0; text-align: center; color: #666; font-size: 9px; }
    </style>
  </head>
  <body>
    <main class="receipt">
      <h1 class="business">AYAM GEPUK PORTAL</h1>
      <p class="subtitle">Struk Pembayaran</p>
      <div class="divider"></div>
      <div class="row"><span class="meta-label">Tanggal</span><span class="meta-value">${escapeHtml(formatReceiptDate(transaction.createdAt))}</span></div>
      <div class="row"><span class="meta-label">No. transaksi</span><span class="meta-value">${escapeHtml(transaction.id)}</span></div>
      <div class="row"><span class="meta-label">Metode</span><span class="meta-value">${paymentMethod}</span></div>
      <div class="divider"></div>
      ${itemsHtml}
      <div class="divider"></div>
      <div class="row total"><span>Total</span><span class="amount">${formatRupiah(transaction.total)}</span></div>
      ${paymentDetails}
      <div class="divider"></div>
      <p class="thanks">Terima kasih!</p>
      <p class="farewell">Selamat menikmati</p>
    </main>
  </body>
</html>`;
}

export async function createReceiptPdf(transaction: SaleTransaction) {
  const { base64 } = await Print.printToFileAsync({
    html: createReceiptHtml(transaction),
    width: RECEIPT_WIDTH,
    height: estimateReceiptHeight(transaction),
    base64: true,
  });

  if (!base64) {
    throw new Error('expo-print tidak mengembalikan isi dokumen PDF.');
  }

  const safeTransactionId = transaction.id.replace(/[^a-zA-Z0-9-]/g, '-').toUpperCase();
  const shareFile = new File(Paths.cache, `Struk-${safeTransactionId}.pdf`);
  shareFile.create({ overwrite: true });
  await shareFile.write(base64, { encoding: 'base64' });

  if (!shareFile.exists || shareFile.size === 0) {
    throw new Error('File PDF struk kosong setelah disimpan.');
  }

  return shareFile.uri;
}
