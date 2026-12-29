export type OSAppId = string

export interface OSAppProps {
  windowMode?: boolean
}

export interface OsTierLadderEntry {
  stage: 1 | 2 | 3 | 4
  id: 'hearth' | 'aitheros' | 'uprizeos' | 'fairies'
  label: string
  role: string
  domain: string
}

export const OS_TIER_LADDER: readonly OsTierLadderEntry[] = [
  {
    stage: 1,
    id: 'hearth',
    label: 'HomeOS',
    role: 'Consumer & Family Desktop',
    domain: 'Calm everyday home assistant, private family spaces, local-only GobboNet',
  },
  {
    stage: 2,
    id: 'aitheros',
    label: 'AitherOS',
    role: 'Sovereign AI Operator Workstation',
    domain: 'DarkGlass multi-agent cockpit, AitherShell, awcopilot & companion fairies',
  },
  {
    stage: 3,
    id: 'uprizeos',
    label: 'UprizeOS',
    role: 'Enterprise & SMB Business Workstation OS',
    domain: 'WorkOS parity (SSO/AuthKit/Radar/SIEM), SalesCompel CRM, Backends, Proton & Spatial XR',
  },
  {
    stage: 4,
    id: 'fairies',
    label: 'FAIRIES',
    role: 'Server & Supercomputer Cluster OS',
    domain: 'Dual-Plane: Server OS Control Plane (AitherIdentity/Vault/Registry) + HPC Compute Plane (awzeal-3fs/MoLoRA/PXE)',
  },
]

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

