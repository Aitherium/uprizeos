import type { NextConfig } from 'next'

const isStaticExport =
  process.env.STATIC_EXPORT === 'true' || process.env.GITHUB_PAGES === 'true'
const rawBasePath = isStaticExport ? (process.env.NEXT_PUBLIC_BASE_PATH || '').trim() : ''
const basePath = rawBasePath && rawBasePath !== '/' ? (rawBasePath.startsWith('/') ? rawBasePath.replace(/\/+$/, '') : `/${rawBasePath.replace(/\/+$/, '')}`) : ''

const nextConfig: NextConfig = {
  output: isStaticExport ? 'export' : 'standalone',
  reactStrictMode: true,
  ...(isStaticExport
    ? {
        basePath,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
}

export default nextConfig
