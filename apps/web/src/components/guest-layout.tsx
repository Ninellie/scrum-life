import type { ReactNode } from "react"

import { HeaderActions } from "@/components/header-actions"

export function GuestLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <HeaderActions showLogout={false} />
      <main className="flex min-h-svh items-center justify-center p-6">
        {children}
      </main>
    </>
  )
}
