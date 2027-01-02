import type { Metadata } from 'next'

export const UPRIZE_ORIGIN = 'https://uprize.aitherium.com'
export const FAIRIES_ORIGIN = 'https://fairies.space'

export const UPRIZE_TITLE = 'UprizeOS — Sovereign Business OS & 10-Headed OccupySaaS Hydra'
export const UPRIZE_DESCRIPTION =
  'Tier 3 sovereign business operating system pairing AitherOS with the 10-Headed OccupySaaS Hydra suite, 4 Sovereign Foundation Roles, ZeroAuthy DC, and Autonomous AI Ops — unlimited seats per node.'

export const FAIRIES_TITLE = 'FAIRIES — Sovereign AI Cluster & Spatial OS'
export const FAIRIES_DESCRIPTION =
  'FAIRIES (fairies.space) — Frontier Artificial Intelligence Research in Ethical Sciences. Sovereign Tier 4 Spatial AI Cluster OS uniting 1M-particle WebGL2 swarm canvas, Planet Earth OSINT, awzeal CUDA/3FS GPU clusters, 62 Forge agents, and OccupySaaS Hydra business suite.'

export function buildSiteMetadata(surface?: string): Metadata {
  const isFairies = surface?.trim().toLowerCase() === 'fairies'
  const origin = isFairies ? FAIRIES_ORIGIN : UPRIZE_ORIGIN
  const siteName = isFairies ? 'FAIRIES' : 'UprizeOS'
  const title = isFairies ? FAIRIES_TITLE : UPRIZE_TITLE
  const description = isFairies ? FAIRIES_DESCRIPTION : UPRIZE_DESCRIPTION
  const ogImagePath = isFairies ? '/og-logo.png' : '/uprize-og.png'

  return {
    metadataBase: new URL(origin),
    title,
    description,
    icons: isFairies
      ? {
          icon: [
            { url: '/favicon.ico?v=2', sizes: 'any' },
            { url: '/logo-mark.png?v=2', type: 'image/png' },
            { url: '/logo.svg?v=2', type: 'image/svg+xml' },
          ],
          shortcut: '/favicon.ico?v=2',
          apple: '/apple-touch-icon.png?v=2',
        }
      : {
          icon:
            'data:image/svg+xml,' +
            encodeURIComponent(
              '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#05080F"/><path d="M32 14 L52 48 L12 48 Z" fill="none" stroke="#10B981" stroke-width="5" stroke-linejoin="round"/></svg>',
            ),
          apple: '/apple-touch-icon.png?v=2',
        },
    openGraph: {
      type: 'website',
      url: `${origin}/`,
      siteName,
      title,
      description,
      images: [
        {
          url: ogImagePath,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImagePath],
    },
  }
}
