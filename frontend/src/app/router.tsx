import { createBrowserRouter } from 'react-router-dom'
import { AppLayout } from '../components/layout/AppLayout'
import { RequireRole } from '../features/auth/components/RequireRole'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { EmployeeDashboardPage } from '../features/employee/pages/EmployeeDashboardPage'
import { ManagerDashboardPage } from '../features/manager/pages/ManagerDashboardPage'
import { NotFoundPage } from '../pages/NotFoundPage'

export const router = createBrowserRouter([{
  element: <AppLayout />,
  children: [
    { path: '/', element: <LoginPage /> },
    { element: <RequireRole role="manager" />, children: [{ path: '/manager', element: <ManagerDashboardPage /> }] },
    { element: <RequireRole role="employee" />, children: [{ path: '/employee', element: <EmployeeDashboardPage /> }] },
    { path: '*', element: <NotFoundPage /> },
  ],
}])
