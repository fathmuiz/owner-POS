# GepukPOS

Aplikasi kasir sederhana untuk membantu mengelola penjualan Ayam Gepuk Portal.

## Fitur

- Pilih produk dan atur keranjang belanja.
- Proses pembayaran tunai atau QRIS.
- Lihat riwayat transaksi dan laporan penjualan.
- Buat dan bagikan struk PDF, serta ekspor ringkasan penjualan ke CSV.
- Tersedia layar masuk, pendaftaran, dan pemulihan kata sandi.

## Tech stack

- React Native dan Expo
- TypeScript
- Expo Router untuk navigasi
- SQLite untuk penyimpanan transaksi lokal

## Menjalankan aplikasi

Pastikan Node.js sudah terpasang, lalu jalankan:

```bash
npm install
npx expo start
```

Ikuti petunjuk di terminal untuk membuka aplikasi di perangkat atau emulator.

## Catatan

Data transaksi disimpan secara lokal di SQLite. Pembayaran QRIS menggunakan QR fisik dan dikonfirmasi manual melalui aplikasi merchant; aplikasi ini tidak memproses pembayaran secara otomatis.
