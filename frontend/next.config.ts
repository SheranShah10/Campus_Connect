import type { NextConfig } from 'next';
import path from 'path';

const apiOrigin = process.env.BACKEND_ORIGIN || 'http://127.0.0.1:5000';

const securityHeaders = [
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  experimental: {
    externalDir: true,
  },
  outputFileTracingRoot: path.join(__dirname, '../'),
  serverExternalPackages: [
    'mongoose',
    'bcryptjs',
    'multer',
    'nodemailer',
    'cloudinary',
    'helmet',
    'express-rate-limit',
    'express',
  ],
  webpack: (config, { isServer }) => {
    config.resolve.modules = [
      path.join(__dirname, 'node_modules'),
      'node_modules',
    ];
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias || {}),
      '.js': ['.ts', '.tsx', '.js'],
    };
    if (isServer) {
      const serverDeps = [
        'mongoose',
        'mongodb',
        'bcryptjs',
        'multer',
        'nodemailer',
        'cloudinary',
        'helmet',
        'express-rate-limit',
        'express',
        'jsonwebtoken',
        'cookie-parser',
        'cors',
        'dotenv',
        'zod',
      ];
      config.externals = [
        ...(Array.isArray(config.externals) ? config.externals : [config.externals].filter(Boolean)),
        ({ request }: { request?: string }, callback: (err?: Error | null, result?: string) => void) => {
          if (request && serverDeps.some((d) => request === d || request.startsWith(`${d}/`))) {
            return callback(null, `commonjs ${request}`);
          }
          callback();
        },
      ];
    }
    return config;
  },
  async rewrites() {
    if (process.env.VERCEL && !process.env.BACKEND_ORIGIN) {
      return [
        {
          source: '/uploads/:path*',
          destination: '/api/uploads-file/:path*',
        },
      ];
    }
    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: `${apiOrigin}/api/:path*`,
        },
        {
          source: '/uploads/:path*',
          destination: `${apiOrigin}/uploads/:path*`,
        },
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
