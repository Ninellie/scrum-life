import { Navigate, Outlet } from "react-router"

import { AppLayout } from "@/components/app-layout"
import { GuestLayout } from "@/components/guest-layout"
import { Spinner } from "@/components/ui/spinner"
import { useCurrentUser } from "@/auth/use-auth"

function FullScreenSpinner() {
  return (
    <div className="flex min-h-svh items-center justify-center">
      <Spinner className="size-6" />
    </div>
  )
}

export function RequireAuth() {
  const { data: user, isPending } = useCurrentUser()

  if (isPending) {
    return <FullScreenSpinner />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <AppLayout />
}

export function RequireGuest() {
  const { data: user, isPending } = useCurrentUser()

  if (isPending) {
    return <FullScreenSpinner />
  }

  if (user) {
    return <Navigate to="/wallet" replace />
  }

  return (
    <GuestLayout>
      <Outlet />
    </GuestLayout>
  )
}
