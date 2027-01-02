import type { Metadata, Viewport } from 'next'
import './globals.css'
import { buildSiteMetadata } from '@/lib/site-metadata'

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#07080b' },
    { media: '(prefers-color-scheme: light)', color: '#f5f2eb' },
  ],
  colorScheme: 'dark light',
}

export const metadata: Metadata = buildSiteMetadata(process.env.NEXT_PUBLIC_SURFACE)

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
