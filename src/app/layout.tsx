import type { Metadata } from 'next'
import './globals.css'

const UPRIZE_FAVICON_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="14" fill="#05080D"/>' +
      '<path d="M32 10 L54 48 H10 Z" fill="none" stroke="#10B981" stroke-width="5" stroke-linejoin="round"/>' +
      '<circle cx="32" cy="36" r="5" fill="#10B981"/>' +
    '</svg>',
  )

export const metadata: Metadata = {
  title: 'UprizeOS — Enterprise Workstation OS (FAIRIES Server OS)',
  description:
    'Enterprise Workstation OS enrolled in FAIRIES Server OS — full WorkOS parity (SSO/SAML/OIDC, Domain Verification, Admin Portal, SCIM/awiam, RBAC/FGA, AitherSecrets/awseal, awdit SIEM), live A2UI v0.9 / MCP-to-UI apps, and 1M-particle spatial shell.',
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
