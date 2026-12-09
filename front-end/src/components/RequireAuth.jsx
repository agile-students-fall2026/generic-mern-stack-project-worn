import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { getToken } from '../services/authService'

// Wraps the screens that need an account. Logged-out users are sent to the
// login page, which brings them back here after they log in.
export default function RequireAuth() {
  const location = useLocation()

  if (!getToken()) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
