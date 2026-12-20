import type { NextConfig } from 'next'
import { nextHeaderRules } from './src/lib/security/headers'

const nextConfig: NextConfig = {
  // Hanya untuk e2e mode landing (build kedua tanpa menimpa .next).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return nextHeaderRules(process.env.NODE_ENV === 'development')
  },
}

export default nextConfig
