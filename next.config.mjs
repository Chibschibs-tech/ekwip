import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants.js'

// Les fichiers binaires de la vitrine sont versionnés en base64 et restaurés une fois,
// au démarrage ou à la compilation. Les visiteurs reçoivent les fichiers binaires.
function prepareAssets() {
  const source = join(process.cwd(), 'vitrine/assets')
  for (const name of readdirSync(source)) {
    if (!/^[a-z]+\.(webp|woff)\.b64$/.test(name)) continue
    const path = join(process.cwd(), 'public/vitrine', name.slice(0, -4))
    const bytes = Buffer.from(readFileSync(join(source, name), 'ascii'), 'base64')
    if (!existsSync(path) || !readFileSync(path).equals(bytes)) writeFileSync(path, bytes)
  }
}

// La feuille de style est gardée un an par les navigateurs : son adresse change avec son contenu.
const styleVersion = createHash('sha256').update(readFileSync(join(process.cwd(), 'public/vitrine/site.css'))).digest('hex').slice(0, 10)

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  agentRules: false, // pas de fichier AGENTS.md généré par next dev
  images: { unoptimized: true },
  env: { VITRINE_VERSION: styleVersion },
  async headers() {
    return [
      { source: '/((?!media/).*)', headers: securityHeaders },
      { source: '/(admin|portail-client)/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ]
  },
  async redirects() {
    // shop.ekwip.ma est une adresse courte vers la boutique. Redirection temporaire : elle pourra devenir un vrai site.
    const shop = { has: [{ type: 'host', value: 'shop.ekwip.ma' }], permanent: false }
    return [
      { source: '/boutique/:path*', destination: 'https://ekwip.ma/boutique/:path*', ...shop },
      { source: '/:path*', destination: 'https://ekwip.ma/boutique/:path*', ...shop },
      { source: '/rento', destination: '/location', permanent: true },
      { source: '/tech', destination: '/expertises', permanent: true },
      { source: '/connect', destination: '/contact?sujet=connect', permanent: false },
      { source: '/catalogue', destination: '/boutique', permanent: true },
      { source: '/catalogue/product/:slug', destination: '/boutique/produit/:slug', permanent: true },
      { source: '/catalogue/:category', destination: '/boutique/:category', permanent: true },
      { source: '/conditions-generales', destination: '/conditions-de-commande', permanent: false },
      { source: '/blog/:path*', destination: '/expertises', permanent: false },
      // Écrans de démonstration de l’ancien portail
      { source: '/portail-client/:screen(dashboard|equipment|orders|billing|tickets|users|profile|settings|logout|reset-password|notifications)/:path*', destination: '/portail-client', permanent: false },
    ]
  },
}

export default function config(phase) {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_BUILD) prepareAssets()
  return nextConfig
}
