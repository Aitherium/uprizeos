import type { Metadata, Viewport } from 'next'
import './globals.css'

const IS_UPRIZE_SURFACE = process.env.NEXT_PUBLIC_SURFACE === 'uprizeos'

const FAIRIES_TITLE = 'FAIRIES — Sovereign AI Cluster & Spatial OS'
const FAIRIES_DESCRIPTION =
  'FAIRIES (fairies.space) — Frontier Artificial Intelligence Research in Ethical Sciences. Sovereign Tier 4 Spatial AI Cluster OS uniting 1M-particle WebGL2 swarm canvas, Planet Earth OSINT, awzeal CUDA/3FS GPU clusters, 62 Forge agents, and OccupySaaS Hydra business suite.'

const UPRIZE_TITLE = 'UprizeOS — Business & Organization Server OS'
const UPRIZE_DESCRIPTION =
  'Tier 3 Sovereign Business & Organization Server OS (Server Core + Desktop Experience) — Unified Server Manager, pure Apache-2.0 ZeroAuthy Domain Controller, 10-Headed OccupySaaS Suite, Caddy split-horizon Ingress, 1-Code Workstation Domain Join & FAIRIES Spatial GPU Cluster.'

const ACTIVE_TITLE = IS_UPRIZE_SURFACE ? UPRIZE_TITLE : FAIRIES_TITLE
const ACTIVE_DESCRIPTION = IS_UPRIZE_SURFACE ? UPRIZE_DESCRIPTION : FAIRIES_DESCRIPTION

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#07080b' },
    { media: '(prefers-color-scheme: light)', color: '#f5f2eb' },
  ],
  colorScheme: 'dark light',
}

export const metadata: Metadata = {
  metadataBase: new URL('https://fairies.space'),
  title: ACTIVE_TITLE,
  description: ACTIVE_DESCRIPTION,
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: 'any' },
      { url: '/logo-mark.png?v=2', type: 'image/png' },
      { url: '/logo.svg?v=2', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: '/apple-touch-icon.png?v=2',
  },
  openGraph: {
    type: 'website',
    url: 'https://fairies.space',
    siteName: IS_UPRIZE_SURFACE ? 'UprizeOS' : 'FAIRIES',
    title: ACTIVE_TITLE,
    description: ACTIVE_DESCRIPTION,
    images: [
      {
        url: '/og-logo.png',
        width: 1200,
        height: 630,
        alt: ACTIVE_TITLE,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: ACTIVE_TITLE,
    description: ACTIVE_DESCRIPTION,
    images: ['/og-logo.png'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" data-darkglass-theme="aitherium-obsidian">
      <head>
        <link
          rel="preload"
          href="/fonts/inter-var.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/jetbrains-mono-var.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className="bg-[var(--dg-bg-deep,#07080b)] font-sans text-[var(--dg-fg,#f1f5f9)] antialiased selection:bg-[color-mix(in_srgb,var(--dg-accent,#38bdf8)_30%,transparent)] selection:text-[var(--dg-fg,#f1f5f9)]">
        {children}
      </body>
    </html>
  )
}
