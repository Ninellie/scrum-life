import { BrowserRouter, Navigate, Route, Routes } from "react-router"

import { AppLayout } from "@/components/app-layout"
import { WalletPage } from "@/pages/wallet-page"

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<Navigate to="/wallet" replace />} />
          <Route path="wallet" element={<WalletPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
