import { BrowserRouter, Navigate, Route, Routes } from "react-router"

import { RequireAuth, RequireGuest } from "@/auth/auth-routes"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthPage } from "@/pages/auth-page"
import { EventsPage } from "@/pages/events-page"
import { ProjectsPage } from "@/pages/projects-page"
import { SprintsPage } from "@/pages/sprints-page"
import { StatsPage } from "@/pages/stats-page"
import { TasksPage } from "@/pages/tasks-page"
import { WalletPage } from "@/pages/wallet-page"

export function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<RequireGuest />}>
            <Route
              path="login"
              element={<AuthPage key="login" mode="login" />}
            />
            <Route
              path="register"
              element={<AuthPage key="register" mode="register" />}
            />
          </Route>
          <Route element={<RequireAuth />}>
            <Route index element={<Navigate to="/wallet" replace />} />
            <Route path="wallet" element={<WalletPage />} />
            <Route path="stats" element={<StatsPage />} />
            <Route path="events" element={<EventsPage />} />
            <Route path="quests" element={<TasksPage />} />
            <Route path="tasks" element={<Navigate to="/quests" replace />} />
            <Route path="sprints" element={<SprintsPage />} />
            <Route path="sprints/:id" element={<SprintsPage />} />
            <Route path="projects" element={<ProjectsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  )
}

export default App
