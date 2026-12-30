import type { Metadata } from 'next'
import './globals.css'

const UPRIZE_FAVICON_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="14" fill="#05080D"/>' +
      '<path d="M32 10 L54 48 H10 Z" fill="none" stroke="#38BDF8" stroke-width="5" stroke-linejoin="round"/>' +
      '<circle cx="32" cy="36" r="5" fill="#38BDF8"/>' +
    '</svg>',
  )

export const metadata: Metadata = {
  title: 'UprizeOS — Business & Organization Server OS',
  description:
    'Tier 3 Sovereign Business & Organization Server OS (Server Core + Desktop Experience) — Unified Server Manager, pure Apache-2.0 ZeroAuthy Domain Controller, 6-app OccupySaaS Suite, Caddy split-horizon Ingress, 1-Code Workstation Domain Join & optional FAIRIES GPU Cluster uplink.',
  icons: {
    icon: UPRIZE_FAVICON_SVG,
    shortcut: UPRIZE_FAVICON_SVG,
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#030508] text-white antialiased selection:bg-emerald-500/30 selection:text-emerald-100">
        {children}
      </body>
    </html>
  )
}
