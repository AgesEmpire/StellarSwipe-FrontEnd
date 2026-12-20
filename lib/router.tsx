import React from 'react';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouteObject,
  useLocation,
} from 'react-router-dom';

/**
 * Route metadata used by providers and navigation components.
 */
export interface RouteMeta {
  path: string;
  label: string;
  requiresAuth: boolean;
  hidden?: boolean;
}

export const routeMeta: RouteMeta[] = [
  { path: '/', label: 'Home', requiresAuth: false },
  { path: '/login', label: 'Login', requiresAuth: false },
  { path: '/register', label: 'Register', requiresAuth: false },
  { path: '/dashboard', label: 'Dashboard', requiresAuth: true },
  { path: '/projects', label: 'Projects', requiresAuth: true },
  { path: '/settings', label: 'Settings', requiresAuth: true },
  { path: '/profile', label: 'Profile', requiresAuth: true },
];

/**
 * Auth state accessor. Consumers can override this via `setAuthGetter`
 * so the router can read the current authentication state without
 * coupling to a specific store implementation.
 */
export type AuthGetter = () => boolean;

let authGetter: AuthGetter = () => {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(window.localStorage.getItem('auth_token'));
  } catch {
    return false;
  }
};

export function setAuthGetter(getter: AuthGetter): void {
  authGetter = getter;
}

export function isAuthenticated(): boolean {
  return authGetter();
}

/**
 * Layout wrapper for authenticated pages. Redirects unauthenticated
 * users to /login, preserving the attempted location for post-login redirect.
 */
export function ProtectedLayout(): React.ReactElement {
  const location = useLocation();

  if (!isAuthenticated()) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return <Outlet />;
}

/**
 * Simple 404 page rendered for unknown paths.
 */
export function NotFound(): React.ReactElement {
  return (
    <div className="not-found" role="alert">
      <h1>404</h1>
      <p>The page you are looking for does not exist.</p>
      <a href="/">Go back home</a>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page components                                                     */
/* ------------------------------------------------------------------ */

function HomePage(): React.ReactElement {
  return <div className="page-home">Home</div>;
}

function LoginPage(): React.ReactElement {
  return <div className="page-login">Login</div>;
}

function RegisterPage(): React.ReactElement {
  return <div className="page-register">Register</div>;
}

function DashboardPage(): React.ReactElement {
  return <div className="page-dashboard">Dashboard</div>;
}

function ProjectsPage(): React.ReactElement {
  return <div className="page-projects">Projects</div>;
}

function SettingsPage(): React.ReactElement {
  return <div className="page-settings">Settings</div>;
}

function ProfilePage(): React.ReactElement {
  return <div className="page-profile">Profile</div>;
}

/* ------------------------------------------------------------------ */
/* Route configuration                                                 */
/* ------------------------------------------------------------------ */

export const routes: RouteObject[] = [
  { path: '/', element: <HomePage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    element: <ProtectedLayout />,
    children: [
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/projects', element: <ProjectsPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '/profile', element: <ProfilePage /> },
    ],
  },
  { path: '*', element: <NotFound /> },
];

export const router = createBrowserRouter(routes);

export default router;