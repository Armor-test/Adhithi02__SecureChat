import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { api, setAuthToken, getDeviceFingerprint } from '../services/api.js';
import { initSession, clearSession } from '../crypto/keyStore.js';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const { loginSuccess, registerSuccess } = useAuth();
  const navigate = useNavigate();
  const { register: formRegister, handleSubmit, formState: { errors } } = useForm();

  async function establishSession(authData, { unknownDevice = false } = {}) {
    setAuthToken(authData.token);

    if (mode === 'register') {
      registerSuccess({ token: authData.token, user: authData.user });
    } else {
      loginSuccess({ token: authData.token, user: authData.user, unknownDevice });
    }

    const keys = await initSession();

    try {
      await api.uploadMyKeys(keys.publicKey, keys.signingPublicKey);
    } catch (err) {
      clearSession();
      toast.error(err.message || 'Failed to register session keys on server');
      return false;
    }

    return true;
  }

  async function onSubmit(data) {
    setLoading(true);
    try {
      let authData;

      if (mode === 'register') {
        authData = await api.register({
          username: data.username,
          email: data.email,
          password: data.password,
        });
      } else {
        authData = await api.login(
          { email: data.email, password: data.password },
          getDeviceFingerprint()
        );
      }

      const unknownDevice = authData.unknownDevice ?? false;

      if (unknownDevice) {
        toast('⚠ Unknown device detected', {
          icon: '🔐',
          duration: 8000,
          style: { background: '#422006', color: '#fbbf24' },
        });
      }

      const ready = await establishSession(authData, { unknownDevice });
      if (!ready) return;

      toast.success('Session keys generated — forward secrecy active');
      navigate('/chat');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <Toaster position="top-right" />

      <div className="w-full max-w-md border border-green-900/40 bg-gray-900/80 rounded-xl p-8 shadow-2xl shadow-green-950/20">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full border-2 border-green-700 mb-4">
            <svg className="w-8 h-8 text-green-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-green-400 font-mono tracking-wider">SECURECHAT</h1>
          <p className="text-gray-500 text-xs font-mono mt-1 uppercase">Military-grade E2E encrypted comms</p>
        </div>

        <div className="flex mb-6 border border-gray-800 rounded overflow-hidden">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 text-xs font-mono uppercase ${mode === 'login' ? 'bg-green-900/40 text-green-400' : 'text-gray-500'}`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 text-xs font-mono uppercase ${mode === 'register' ? 'bg-green-900/40 text-green-400' : 'text-gray-500'}`}
          >
            Register
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-xs font-mono text-green-600 mb-1 uppercase">Username</label>
              <input
                {...formRegister('username', { required: 'Username required' })}
                className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 font-mono text-sm focus:border-green-600 outline-none"
              />
              {errors.username && <p className="text-red-400 text-xs mt-1">{errors.username.message}</p>}
            </div>
          )}

          <div>
            <label className="block text-xs font-mono text-green-600 mb-1 uppercase">Email</label>
            <input
              type="email"
              {...formRegister('email', { required: 'Email required' })}
              className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 font-mono text-sm focus:border-green-600 outline-none"
            />
            {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-mono text-green-600 mb-1 uppercase">Password</label>
            <input
              type="password"
              {...formRegister('password', { required: 'Password required', minLength: { value: 6, message: 'Min 6 chars' } })}
              className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 font-mono text-sm focus:border-green-600 outline-none"
            />
            {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-green-800/30 border border-green-600 text-green-400 font-mono uppercase text-sm tracking-widest hover:bg-green-800/50 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Authenticating…' : mode === 'register' ? 'Register' : 'Secure Login'}
          </button>
        </form>

        <p className="text-[10px] text-gray-600 font-mono mt-6 text-center leading-relaxed">
          Fresh RSA + ECDSA keys on every login · Private keys never leave memory
        </p>
      </div>
    </div>
  );
}
