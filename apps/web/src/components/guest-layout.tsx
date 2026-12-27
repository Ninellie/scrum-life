import type { ReactNode } from "react"

import { BrandEmblem } from "@/components/brand-emblem"
import { HeaderActions } from "@/components/header-actions"

export function GuestLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <HeaderActions showLogout={false} />
      <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
        <div className="flex items-center gap-3">
          <BrandEmblem imgClassName="size-10" />
          <span className="text-xl font-semibold tracking-tight">Scrum Life</span>
        </div>
        {children}
      </main>
    </>
  )
}
