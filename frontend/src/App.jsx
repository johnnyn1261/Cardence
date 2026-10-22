import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const CollectionDetailPage = lazy(() => import('./pages/CollectionDetailPage'));
const DeckDetailPage = lazy(() => import('./pages/DeckDetailPage'));
const StudyPage = lazy(() => import('./pages/StudyPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));

function PublicRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

function ThemeManager({ children }) {
  const { user } = useAuth();
  const location = useLocation();

  useEffect(() => {
    // Public auth/landing pages ALWAYS use default Dark mode & Teal-Navy accent
    const isPublicAuthPage = ['/', '/login', '/register'].includes(location.pathname);
    if (isPublicAuthPage) {
      document.documentElement.setAttribute('data-theme', 'dark');
      document.documentElement.setAttribute('data-color', 'teal-navy');
      return;
    }

    // Per-user Theme Keys
    const userKey = user?.username ? `-${user.username}` : '';
    const themeColor = localStorage.getItem(`pref-theme-color${userKey}`) || localStorage.getItem('pref-theme-color') || 'teal-navy';
    const themeMode = localStorage.getItem(`pref-theme-mode${userKey}`) || localStorage.getItem('pref-theme-mode') || 'system';
    const cardFont = localStorage.getItem(`pref-card-font${userKey}`) || localStorage.getItem('pref-card-font') || 'sans';

    document.documentElement.setAttribute('data-color', themeColor);

    const fontFamilies = {
      sans: "var(--font-family)",
      serif: "'Playfair Display', 'Georgia', serif, var(--emoji-font-family)",
      dyslexic: "'Comic Sans MS', 'Dyslexic-accessible sans', sans-serif, var(--emoji-font-family)",
      mono: "'Fira Code', 'Courier New', monospace, var(--emoji-font-family)"
    };
    document.documentElement.style.setProperty('--card-font-family', fontFamilies[cardFont] || fontFamilies.sans);

    const applyThemeMode = () => {
      let resolvedTheme = themeMode;
      if (themeMode === 'system') {
        const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        resolvedTheme = systemDark ? 'dark' : 'light';
      }
      document.documentElement.setAttribute('data-theme', resolvedTheme);
    };

    applyThemeMode();

    if (themeMode === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyThemeMode();
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    }
  }, [user, location.pathname]);

  return children;
}

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <ThemeManager>
              <Suspense fallback={null}>
                <Routes>
                  <Route path="/" element={
                    <PublicRoute><LandingPage /></PublicRoute>
                  } />
                  <Route path="/login" element={
                    <PublicRoute><Login /></PublicRoute>
                  } />
                  <Route path="/register" element={
                    <PublicRoute><Register /></PublicRoute>
                  } />
                  <Route path="/dashboard" element={
                    <ProtectedRoute><DashboardPage /></ProtectedRoute>
                  } />
                  <Route path="/collections/:collectionId" element={
                    <ProtectedRoute><CollectionDetailPage /></ProtectedRoute>
                  } />
                  <Route path="/decks/:deckId" element={
                    <ProtectedRoute><DeckDetailPage /></ProtectedRoute>
                  } />
                  <Route path="/decks/:deckId/study" element={
                    <ProtectedRoute><StudyPage /></ProtectedRoute>
                  } />
                  <Route path="/settings" element={
                    <ProtectedRoute><SettingsPage /></ProtectedRoute>
                  } />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </ThemeManager>
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
