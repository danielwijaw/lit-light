import type { NextConfig } from 'next'
import { nextHeaderRules } from './src/lib/security/headers'

const nextConfig: NextConfig = {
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
