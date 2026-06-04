import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import ChatPage from "./pages/ChatPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/" replace />;
}

function AppNavbar() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <nav className="flex items-center gap-3 px-4 py-2 bg-black/80 border-b border-gray-800 z-50">
      <span className="text-xs font-mono text-green-500 tracking-widest mr-auto">
        SECURECHAT
      </span>

      <Link
        to="/chat"
        className="text-xs font-mono px-3 py-1 rounded border border-green-700 text-green-400 bg-green-900/20 hover:bg-green-900/40 transition-all"
      >
        CHAT
      </Link>

      <Link
        to="/dashboard"
        className="text-xs font-mono px-3 py-1 rounded border border-cyan-700 text-cyan-400 bg-cyan-900/20 hover:bg-cyan-900/40 transition-all"
      >
        SOC DASHBOARD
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
                <DashboardPage />
              </ProtectedLayout>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}