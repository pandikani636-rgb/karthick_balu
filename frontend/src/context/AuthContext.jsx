import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const ADMIN_EMAIL = 'balumuniandassociates@gmail.com';

export const isAuthorizedAdminUser = (user) =>
  Boolean(
    user &&
      user.role === 'admin' &&
      typeof user.email === 'string' &&
      user.email.trim().toLowerCase() === ADMIN_EMAIL
  );

const readStoredUser = () => {
  try {
    const saved = localStorage.getItem('bizzolution_user');
    return saved ? JSON.parse(saved) : null;
  } catch {
    localStorage.removeItem('bizzolution_user');
    return null;
  }
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem('bizzolution_token') || null);
  const [loading, setLoading] = useState(true);
  const skipNextVerifyRef = useRef(false);

  useEffect(() => {
    const verifyAuth = async () => {
      if (skipNextVerifyRef.current) {
        skipNextVerifyRef.current = false;
        setLoading(false);
        return;
      }

      if (token) {
        try {
          const res = await authService.getMe();
          if (res.success && res.user) {
            setUser(res.user);
            localStorage.setItem('bizzolution_user', JSON.stringify(res.user));
          } else {
            logout();
          }
        } catch {
          // Token invalid or expired
          logout();
        }
      }
      setLoading(false);
    };

    verifyAuth();
  }, [token]);

  const login = async (email, password) => {
    const res = await authService.login({ email: email.trim(), password });
    if (res.success && res.token) {
      skipNextVerifyRef.current = true;
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('bizzolution_token', res.token);
      localStorage.setItem('bizzolution_user', JSON.stringify(res.user));
    }
    return res;
  };

  const register = async (userData) => {
    const res = await authService.register(userData);
    if (res.success && res.token) {
      skipNextVerifyRef.current = true;
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('bizzolution_token', res.token);
      localStorage.setItem('bizzolution_user', JSON.stringify(res.user));
    }
    return res;
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('bizzolution_token');
    localStorage.removeItem('bizzolution_user');
  };

  const updateUser = (updatedUser) => {
    setUser(updatedUser);
    localStorage.setItem('bizzolution_user', JSON.stringify(updatedUser));
  };

  const isAuthenticated = Boolean(user && token);
  const isAdmin = isAuthenticated && isAuthorizedAdminUser(user);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated,
        isAdmin,
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
