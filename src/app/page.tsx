'use client'

import { UprizeOsApp } from '@/components/os/apps/uprize-os-app'

export default function UprizeHomePage() {
  return (
    <main className="fixed inset-0 h-screen w-screen overflow-hidden bg-[#030508]">
      <UprizeOsApp windowMode={false} />
    </main>
  )
}
