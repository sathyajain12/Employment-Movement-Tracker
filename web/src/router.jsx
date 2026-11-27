import { createBrowserRouter } from 'react-router'
import { AdminOnly, AuthGate, StaffOnly, HomeRedirect, NotFound, RouteError } from './App.jsx'
import { Layout } from './components/Layout.jsx'
import AdminLogin from './pages/admin/AdminLogin.jsx'
import Dashboard from './pages/admin/Dashboard.jsx'
import Monthly from './pages/admin/Monthly.jsx'
import PrintRegister from './pages/admin/PrintRegister.jsx'
import Register from './pages/admin/Register.jsx'
import Settings from './pages/admin/Settings.jsx'
import Staff from './pages/admin/Staff.jsx'
import Login from './pages/Login.jsx'
import Privacy from './pages/Privacy.jsx'
import History from './pages/staff/History.jsx'
import StaffHome from './pages/staff/Home.jsx'

export const router = createBrowserRouter([
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  { path: '/admin/login', element: <AdminLogin />, errorElement: <RouteError /> },
  { path: '/privacy', element: <Privacy />, errorElement: <RouteError /> },
  {
    element: <AuthGate />,
    errorElement: <RouteError />,
    children: [
      // Print view sits outside the app layout so only the register is printed.
      { path: '/admin/register/print', element: <AdminOnly><PrintRegister /></AdminOnly> },
      {
        element: <Layout />,
        children: [
          { index: true, element: <HomeRedirect /> },
          { path: 'home', element: <StaffOnly><StaffHome /></StaffOnly> },
          { path: 'history', element: <StaffOnly><History /></StaffOnly> },
          {
            path: 'admin',
            element: <AdminOnly />,
            children: [
              { index: true, element: <Dashboard /> },
              { path: 'register', element: <Register /> },
              { path: 'monthly', element: <Monthly /> },
              { path: 'staff', element: <Staff /> },
              { path: 'settings', element: <Settings /> }
            ]
          },
          { path: '*', element: <NotFound /> }
        ]
      }
    ]
  }
])
