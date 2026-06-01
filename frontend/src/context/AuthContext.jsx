import { createContext, useContext, useState, useCallback } from 'react';
import { setAuthToken, clearAuthToken } from '../services/api.js';
import { logout as authLogout } from '../services/authService.js';
import { disconnectSocket } from '../socket.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [unknownDevice, setUnknownDevice] = useState(false);

  const loginSuccess = useCallback((data) => {
    setAuthToken(data.token);
    setUser(data.user);
    setUnknownDevice(data.unknownDevice ?? false);
  }, []);

  const registerSuccess = useCallback((data) => {
    setAuthToken(data.token);
    setUser(data.user);
    setUnknownDevice(false);
  }, []);

  const logout = useCallback(() => {
    authLogout();
    clearAuthToken();
    disconnectSocket();
    setUser(null);
    setUnknownDevice(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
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
