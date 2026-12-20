import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants.js'

// The Ekwip source connector transports UTF-8 files. Restore binary assets
// once at build time; no base64 data or decoding is shipped to visitors.
function prepareAssets() {
  const source = join(process.cwd(), 'vitrine/assets')
  for (const name of readdirSync(source)) {
    if (!/^[a-z]+\.(webp|woff)\.b64$/.test(name)) continue
    const path = join(process.cwd(), 'public/vitrine', name.slice(0, -4))
    const bytes = Buffer.from(readFileSync(join(source, name), 'ascii'), 'base64')
    if (!existsSync(path) || !readFileSync(path).equals(bytes)) writeFileSync(path, bytes)
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: '/tech', destination: '/expertises', permanent: true },
      { source: '/connect', destination: '/contact?sujet=connect', permanent: false },
      { source: '/catalogue', destination: '/boutique', permanent: true },
      { source: '/catalogue/product/:slug', destination: '/boutique/produit/:slug', permanent: true },
      { source: '/catalogue/:category', destination: '/boutique/:category', permanent: true },
    ]
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    domains: ['via.placeholder.com', 'picsum.photos', 'images.unsplash.com'],
    unoptimized: true,
  },
}

export default function config(phase) {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) prepareAssets()
  return nextConfig
}
