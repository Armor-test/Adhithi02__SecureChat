import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { flushSync } from 'react-dom';
import {
  setAuthToken,
  setRefreshToken,
  clearAuthToken,
  hydrateAuthFromStorage,
  api,
} from '../services/api.js';
import { persistAuthSession, clearAuthSession } from '../services/sessionPersist.js';
import { clearSession, clearContactKeys } from '../crypto/keyStore.js';
import { disconnectSocket } from '../socket.js';

const AuthContext = createContext(null);

function saveSession({ token, refreshToken: rt, user, unknownDevice = false }) {
  setAuthToken(token);
  if (rt) setRefreshToken(rt);
  persistAuthSession({ token, refreshToken: rt, user, unknownDevice });
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unknownDevice, setUnknownDevice] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restore() {
      const saved = hydrateAuthFromStorage();
      if (!saved) {
        if (!cancelled) setBootstrapping(false);
        return;
      }

      try {
        const me = await api.getMe();
        if (cancelled) return;
        setUser(me.user);
        setUnknownDevice(saved.unknownDevice ?? false);
      } catch {
        clearAuthToken();
        if (!cancelled) {
          setUser(null);
          setUnknownDevice(false);
        }
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    }

    restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const loginSuccess = useCallback((data) => {
    saveSession({
      token: data.token,
      refreshToken: data.refreshToken,
      user: data.user,
      unknownDevice: data.unknownDevice ?? false,
    });
    setUser(data.user);
    setUnknownDevice(data.unknownDevice ?? false);
  }, []);

  const registerSuccess = useCallback((data) => {
    saveSession({
      token: data.token,
      refreshToken: data.refreshToken,
      user: data.user,
      unknownDevice: false,
    });
    setUser(data.user);
    setUnknownDevice(false);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // still clear local session
    }

    clearSession();
    clearContactKeys();
    clearAuthToken();
    clearAuthSession();
    disconnectSocket();

    flushSync(() => {
      setUser(null);
      setUnknownDevice(false);
    });
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        bootstrapping,
        unknownDevice,
        setUnknownDevice,
        loginSuccess,
        registerSuccess,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
