import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ChatPage from "./pages/ChatPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import AdminAccessPage from "./pages/AdminAccessPage.jsx";

function ProtectedRoute({ children }) {
  const { isAuthenticated, bootstrapping } = useAuth();

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <p className="text-xs font-mono text-green-600 animate-pulse">Restoring secure session…</p>
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/" replace />;
}

function AdminRoute({ children }) {
  const { isAuthenticated, user, bootstrapping } = useAuth();
  if (bootstrapping) return null;
  if (!isAuthenticated) return <Navigate to="/" replace />;
  if (user?.role !== 'admin') return <AdminAccessPage />;
  return children;
}

function AppNavbar() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const handleLogout = async () => {
    await logout();
    navigate("/", { replace: true, state: { loggedOut: true } });
  };

  return (
    <nav className="flex items-center gap-3 px-4 py-2 bg-black/80 border-b border-gray-800 z-50">
      <span className="text-xs font-mono text-green-500 tracking-widest mr-auto">
        SECURECHAT
        {user?.role && (
          <span className="ml-2 text-gray-600">· {user.role}</span>
        )}
      </span>

      <Link
        to="/chat"
        className="text-xs font-mono px-3 py-1 rounded border border-green-700 text-green-400 bg-green-900/20 hover:bg-green-900/40 transition-all"
      >
        CHAT
      </Link>

      <Link
        to="/dashboard"
        className={`text-xs font-mono px-3 py-1 rounded border transition-all ${
          isAdmin
            ? 'border-cyan-700 text-cyan-400 bg-cyan-900/20 hover:bg-cyan-900/40'
            : 'border-gray-800 text-gray-600 hover:text-gray-400'
        }`}
        title={isAdmin ? 'Security Operations Center' : 'Admin account required'}
      >
        SOC {isAdmin ? '' : '(admin)'}
      </Link>

      <button
        onClick={handleLogout}
        className="text-xs font-mono px-3 py-1 rounded border border-gray-800 text-gray-500 hover:text-red-400 hover:border-red-900 transition-all"
      >
        LOGOUT
      </button>
    </nav>
  );
}

function ProtectedLayout({ children }) {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-950">
        <AppNavbar />
        {children}
      </div>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />

          <Route
            path="/chat"
            element={
              <ProtectedLayout>
                <ChatPage />
              </ProtectedLayout>
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedLayout>
                <AdminRoute>
                  <DashboardPage />
                </AdminRoute>
              </ProtectedLayout>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}