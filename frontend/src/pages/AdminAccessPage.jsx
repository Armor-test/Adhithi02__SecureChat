import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminAccessPage() {
  const { user } = useAuth();

  return (
    <div className="max-w-lg mx-auto mt-16 p-8 border border-cyan-900/50 rounded-lg bg-gray-900/80">
      <h2 className="text-lg font-mono text-cyan-400 tracking-widest mb-3">SOC DASHBOARD — ADMIN ONLY</h2>
      <p className="text-sm font-mono text-gray-400 leading-relaxed mb-4">
        You are signed in as <span className="text-green-400">{user?.username}</span> with role{' '}
        <span className="text-amber-400">{user?.role || 'user'}</span>. The Security Operations Center is
        restricted to administrators.
      </p>
      <div className="text-xs font-mono text-gray-500 space-y-2 mb-6 border border-gray-800 rounded p-4 bg-black/40">
        <p>
          <strong className="text-gray-400">New registrations</strong> always get role{' '}
          <code className="text-green-600">user</code> — chat and E2E encryption only.
        </p>
        <p>
          <strong className="text-gray-400">SOC access</strong> — log in with the seeded admin account
          (created on first backend start):
        </p>
        <p className="text-cyan-600">admin@securechat.local</p>
        <p className="text-gray-600">Password: value of ADMIN_SEED_PASSWORD in backend/.env (default Admin@1234)</p>
      </div>
      <Link
        to="/chat"
        className="inline-block text-xs font-mono px-4 py-2 border border-green-700 text-green-400 rounded hover:bg-green-900/30"
      >
        ← Back to Chat
      </Link>
    </div>
  );
}
