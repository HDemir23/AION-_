import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const backendUrl = process.env.NEXT_PUBLIC_API_URL || "";

// Build connect-src based on environment
const connectSrc = [
  "'self'",
  "https://rpc.monad.xyz",
  "https://testnet-rpc.monad.xyz",
  "https://openrouter.ai",
  "https://*.nadapp.net",
  ...(isDev
    ? ["http://localhost:3001", "ws://localhost:3001"]
    : []),
  ...(backendUrl ? [backendUrl, backendUrl.replace("http", "ws")] : []),
].join(" ");

const nextConfig: NextConfig = {
  reactCompiler: true,
  output: 'standalone',
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-XSS-Protection', value: '1; mode=block' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        {
          key: 'Content-Security-Policy',
          value: [
            "default-src 'self'",
            "script-src 'self' 'unsafe-inline'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: https://storage.nadapp.net https://*.monad.xyz",
            "font-src 'self'",
            `connect-src ${connectSrc}`,
            "frame-ancestors 'none'",
          ].join('; '),
        },
      ],
    },
  ],
};

export default nextConfig;
