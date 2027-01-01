'use client'

import { OsBetaGate } from '@/components/os/os-beta-gate'
import { UprizeOsApp } from '@/components/os/apps/uprize-os-app'

export default function UprizeHomePage() {
  return (
    <main className="fixed inset-0 h-screen w-screen overflow-hidden bg-[var(--dg-bg-deep,#07080b)]">
      <OsBetaGate>
        <UprizeOsApp windowMode={false} />
      </OsBetaGate>
    </main>
  )
}
