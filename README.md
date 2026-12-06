# GepukPOS

Aplikasi kasir sederhana untuk membantu mengelola penjualan Ayam Gepuk Portal.

## Fitur

- Pilih produk dan atur keranjang belanja.
- Proses pembayaran tunai atau QRIS.
- Lihat riwayat transaksi dan laporan penjualan.
- Buat dan bagikan struk PDF, serta ekspor ringkasan penjualan ke CSV.
- Tersedia layar masuk, pendaftaran, dan pemulihan kata sandi.

## Tech stack

![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB) ![Expo](https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white) ![Expo Router](https://img.shields.io/badge/Expo_Router-000020?style=for-the-badge&logo=expo&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

## Menjalankan aplikasi

Pastikan Node.js sudah terpasang, lalu jalankan:

```bash
npm install
npx expo start
```

Ikuti petunjuk di terminal untuk membuka aplikasi di perangkat atau emulator.

## Catatan

Data transaksi disimpan secara lokal di SQLite. Pembayaran QRIS menggunakan QR fisik dan dikonfirmasi manual melalui aplikasi merchant; aplikasi ini tidak memproses pembayaran secara otomatis.
