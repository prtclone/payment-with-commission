const path = require("path");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      net: false,
      tls: false,
    };
    // Add alias to resolve typechain-types from parent directory
    config.resolve.alias = {
      ...config.resolve.alias,
      "@/typechain-types": path.resolve(__dirname, "../typechain-types"),
    };
    // Allow resolving modules from parent directory
    config.resolve.modules = [
      ...(config.resolve.modules || []),
      path.resolve(__dirname, ".."),
    ];
    // Ignore optional dependencies
    config.resolve.alias = {
      ...config.resolve.alias,
      "pino-pretty": false,
    };
    return config;
  },
};

module.exports = nextConfig;

