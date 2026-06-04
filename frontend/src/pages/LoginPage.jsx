import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useLocation } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { api, setAuthToken, setRefreshToken, getDeviceFingerprint } from '../services/api.js';
import { initSession, clearSession } from '../crypto/keyStore.js';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [loading, setLoading] = useState(false);
  const [mfaPending, setMfaPending] = useState(null);
  const { loginSuccess, registerSuccess, isAuthenticated, user, bootstrapping } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const skipRedirectRef = useRef(false);

  useEffect(() => {
    if (location.state?.loggedOut) {
      skipRedirectRef.current = true;
      navigate('/', { replace: true, state: {} });
      return;
    }
    if (skipRedirectRef.current) return;
    if (!bootstrapping && isAuthenticated && user) {
      navigate(user.role === 'admin' ? '/dashboard' : '/chat', { replace: true });
    }
  }, [bootstrapping, isAuthenticated, user, navigate, location.state]);
  const { register: formRegister, handleSubmit, formState: { errors } } = useForm();

  async function establishSession(authData, { unknownDevice = false } = {}) {
    setAuthToken(authData.token);
    if (authData.refreshToken) setRefreshToken(authData.refreshToken);

    const sessionPayload = {
      token: authData.token,
      refreshToken: authData.refreshToken,
      user: authData.user,
      unknownDevice,
    };

    if (mode === 'register') {
      registerSuccess(sessionPayload);
    } else {
      loginSuccess(sessionPayload);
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

      if (authData.requiresMFA && !authData.token) {
        setMfaPending({
          userId: authData.userId,
          user: authData.user,
          unknownDevice: authData.unknownDevice ?? false,
          otpDeliveryHint: authData.otpDeliveryHint || 'Check your email for the 6-digit code.',
        });
        const isDevAdmin = (authData.user?.email || '').includes('@securechat.local');
        toast(
          isDevAdmin
            ? 'OTP printed in the backend terminal (admin has no real inbox)'
            : 'Verification code sent to your email',
          { duration: 8000, icon: isDevAdmin ? '🖥️' : '📧' }
        );
        return;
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

      if (authData.mfaEnabled) {
        toast('MFA is enabled for new accounts — check email on each login', { duration: 6000 });
      }

      toast.success('Session keys generated — forward secrecy active');
      if (mode === 'register') {
        toast(
          authData.user?.role === 'admin'
            ? 'Admin account — SOC dashboard available'
            : 'Registered as user — use admin@securechat.local for SOC dashboard',
          { duration: 7000, icon: 'ℹ️' }
        );
      }
      navigate(authData.user?.role === 'admin' ? '/dashboard' : '/chat');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function onVerifyOtp(otp) {
    if (!mfaPending) return;
    setLoading(true);
    try {
      const authData = await api.verifyOtp(mfaPending.userId, otp.trim());

      const unknownDevice = mfaPending.unknownDevice;
      if (unknownDevice) {
        toast('⚠ Unknown device detected', {
          icon: '🔐',
          duration: 8000,
          style: { background: '#422006', color: '#fbbf24' },
        });
      }

      const ready = await establishSession(authData, { unknownDevice });
      if (!ready) return;

      setMfaPending(null);
      toast.success('MFA verified — session established');
      navigate(authData.user?.role === 'admin' ? '/dashboard' : '/chat');
    } catch (err) {
      toast.error(err.message || 'Invalid verification code');
    } finally {
      setLoading(false);
    }
  }

  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <p className="text-xs font-mono text-green-600 animate-pulse">Loading…</p>
      </div>
    );
  }

  if (mfaPending) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <Toaster position="top-right" />
        <div className="w-full max-w-md border border-cyan-900/40 bg-gray-900/80 rounded-xl p-8">
          <h1 className="text-lg font-mono text-cyan-400 tracking-widest mb-2">EMAIL VERIFICATION</h1>
          <p className="text-xs font-mono text-gray-500 mb-4">
            Account: <span className="text-gray-400">{mfaPending.user?.email || mfaPending.user?.username}</span>
          </p>
          <p className="text-xs font-mono text-amber-500/90 mb-6 leading-relaxed border border-amber-900/40 bg-amber-950/30 rounded p-3">
            {mfaPending.otpDeliveryHint ||
              'Enter the 6-digit code from your email or the backend terminal.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const otp = e.target.otp.value;
              onVerifyOtp(otp);
            }}
            className="space-y-4"
          >
            <input
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              required
              placeholder="000000"
              className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-3 font-mono text-center text-lg tracking-[0.4em] focus:border-cyan-600 outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-cyan-900/30 border border-cyan-600 text-cyan-400 font-mono uppercase text-sm tracking-widest hover:bg-cyan-900/50 disabled:opacity-50"
            >
              {loading ? 'Verifying…' : 'Verify & Continue'}
            </button>
            <button
              type="button"
              onClick={() => setMfaPending(null)}
              className="w-full py-2 text-xs font-mono text-gray-500 hover:text-gray-300"
            >
              ← Back to login
            </button>
          </form>
        </div>
      </div>
    );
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
          <br />
          MFA via email when SMTP is configured in backend .env
          <br />
          <span className="text-cyan-800">SOC dashboard → admin@securechat.local (seeded admin)</span>
        </p>
      </div>
    </div>
  );
}
