'use client'

import { UprizeOsApp } from '@/components/os/apps/uprize-os-app'

export default function UprizeHomePage() {
  return (
    <main className="fixed inset-0 h-screen w-screen overflow-hidden bg-[var(--dg-bg-deep,#07080b)]">
      <UprizeOsApp windowMode={false} />
    </main>
  )
}
