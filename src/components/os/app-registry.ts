export type OSAppId = string

export interface OSAppProps {
  windowMode?: boolean
}

export interface OSAppRegistryEntry {
  id: OSAppId
  title: string
  subtitle: string
  category: 'core' | 'enterprise' | 'security' | 'productivity'
  edition?: 'uprizeos' | 'fairies' | 'all'
}

export const UPRIZE_OS_APP_REGISTRY: readonly OSAppRegistryEntry[] = [
  {
    id: 'browser',
    title: 'Browser',
    subtitle: 'Sovereign web browser window',
    category: 'core',
    edition: 'all',
  },
  {
    id: 'terminal',
    title: 'Terminal',
    subtitle: 'Interactive UprizeOS command shell',
    category: 'core',
    edition: 'all',
  },
  {
    id: 'files',
    title: 'Files',
    subtitle: 'Local documents & workspace',
    category: 'core',
    edition: 'all',
  },
  {
    id: 'settings',
    title: 'Settings',
    subtitle: 'Workstation preferences & posture',
    category: 'core',
    edition: 'all',
  },
  {
    id: 'workos',
    title: 'Enterprise Identity & Trust',
    subtitle: 'WorkOS Parity — SSO, Domain Verification, Admin Portal, IAM, RBAC/FGA, Vault & Audit',
    category: 'enterprise',
    edition: 'uprizeos',
  },
  {
    id: 'zeroauthy',
    title: 'ZeroAuthy Identity',
    subtitle: 'Sovereign OIDC PKCE & discovery inspector',
    category: 'security',
    edition: 'uprizeos',
  },
  {
    id: 'salescompel',
    title: 'SalesCompel CRM',
    subtitle: 'Open-source deals pipeline & accounts',
    category: 'enterprise',
    edition: 'uprizeos',
  },
  {
    id: 'proton',
    title: 'Proton Sovereign Suite',
    subtitle: 'Encrypted Mail, Pass SoD, Drive Escrow, VPN & Lumo AI',
    category: 'security',
    edition: 'uprizeos',
  },
]

