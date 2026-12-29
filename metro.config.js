const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// expo-sqlite di web memakai wa-sqlite.wasm; Metro harus mengenal .wasm sebagai asset.
config.resolver.assetExts.push('wasm');

// Header COEP/COOP supaya browser mengizinkan SharedArrayBuffer untuk SQLite web.
config.server.enhanceMiddleware = (middleware) => {
  return (req, res, next) => {
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    middleware(req, res, next);
  };
};

module.exports = config;
