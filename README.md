# GepukPOS

A simple point-of-sale app for managing sales at Ayam Gepuk Portal.

## Features

- Browse products and manage the cart.
- Handle cash and QRIS payments.
- View transaction history and sales reports.
- Generate and share PDF receipts, and export sales summaries as CSV.
- Sign-in, sign-up, and password recovery screens.

## Tech stack

![React Native](https://img.shields.io/badge/React_Native-20232A?style=for-the-badge&logo=react&logoColor=61DAFB) ![Expo](https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white) ![Expo Router](https://img.shields.io/badge/Expo_Router-000020?style=for-the-badge&logo=expo&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)

## Getting started

Make sure [Node.js](https://nodejs.org/) is installed, then run:

```bash
npm install
npx expo start
```

Follow the terminal instructions to open the app on a device or emulator.

## Notes

Transaction data is stored locally in SQLite. QRIS payments use a physical QR code and must be confirmed manually in the merchant app; this app does not process payments automatically.
