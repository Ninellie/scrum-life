import type { ReactNode } from "react"
import { CalendarCheckIcon } from "lucide-react"

import { BrandEmblem } from "@/components/brand-emblem"
import { HeaderActions } from "@/components/header-actions"

export function GuestLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <BrandEmblem
        to="/login"
        className="fixed top-3 left-3 z-10"
        imgClassName="size-14 md:size-16"
      />
      <HeaderActions showLogout={false} />
      <main className="flex min-h-svh flex-col items-center justify-center gap-6 p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <CalendarCheckIcon className="size-5" />
          </span>
          <span className="text-xl font-semibold tracking-tight">Scrum Life</span>
        </div>
        {children}
      </main>
    </>
  )
}
