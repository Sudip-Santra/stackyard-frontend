import * as React from "react"
import { Loader2Icon } from "lucide-react"
import { BrowserRouter, Route, Routes } from "react-router"

import { AppShell } from "@/components/layout/app-shell"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthProvider } from "@/features/auth/auth-context"
import {
  NotFound,
  RequireAuth,
  RequirePermission,
} from "@/features/auth/guards"
import { ActivityLogPage } from "@/pages/activity-page"
import { LoginPage } from "@/pages/login-page"
import { ShuttlePage } from "@/pages/shuttle-page"
import { UsersPage } from "@/pages/users-page"
import { WarehousePage } from "@/pages/warehouse-page"

const DashboardPage = React.lazy(() => import("@/pages/dashboard-page"))

function PageLoader() {
  return (
    <div className="flex justify-center py-24">
      <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
    </div>
  )
}

export function App() {
  return (
    <TooltipProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<RequireAuth />}>
              <Route element={<AppShell />}>
                <Route index element={<WarehousePage />} />
                <Route path="shuttle" element={<ShuttlePage />} />
                <Route element={<RequirePermission permission="dashboard:view" />}>
                  <Route
                    path="dashboard"
                    element={
                      <React.Suspense fallback={<PageLoader />}>
                        <DashboardPage />
                      </React.Suspense>
                    }
                  />
                </Route>
                <Route element={<RequirePermission permission="activity:view" />}>
                  <Route path="activity" element={<ActivityLogPage />} />
                </Route>
                <Route element={<RequirePermission permission="users:manage" />}>
                  <Route path="users" element={<UsersPage />} />
                </Route>
                <Route path="*" element={<NotFound />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster position="top-center" closeButton />
      </AuthProvider>
    </TooltipProvider>
  )
}

export default App
