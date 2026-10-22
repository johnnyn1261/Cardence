import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // On mount, check for existing token and validate it
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchCurrentUser(token)
        .then(userData => setUser({ ...userData, token }))
        .catch(() => localStorage.removeItem('token'))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (username, password) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Invalid username or password');
    }

    const data = await response.json();
    localStorage.setItem('token', data.token);
    setUser({ username: data.username, email: data.email, displayName: data.displayName, avatar: data.avatar, token: data.token });
    return data;
  }, []);

  const register = useCallback(async (username, email, password, displayName) => {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, email, password, displayName }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Registration failed');
    }

    const data = await response.json();
    localStorage.setItem('token', data.token);
    setUser({ username: data.username, email: data.email, displayName: data.displayName, avatar: data.avatar, token: data.token });
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (username, email, displayName, currentPassword, newPassword, avatar) => {
    const response = await fetch('/api/auth/profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify({ username, email, displayName, currentPassword, newPassword, avatar }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Failed to update profile');
    }

    const data = await response.json();
    localStorage.setItem('token', data.token);
    setUser({ username: data.username, email: data.email, displayName: data.displayName, avatar: data.avatar, token: data.token });
    return data;
  }, []);

  const loginWithGoogle = useCallback(async (idToken) => {
    const response = await fetch('/api/auth/google', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.message || 'Google authentication failed');
    }

    const data = await response.json();
    localStorage.setItem('token', data.token);
    setUser({ username: data.username, email: data.email, displayName: data.displayName, avatar: data.avatar, token: data.token });
    return data;
  }, []);

  const contextValue = useMemo(
    () => ({ user, loading, login, register, logout, updateProfile, loginWithGoogle }),
    [user, loading, login, register, logout, updateProfile, loginWithGoogle]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

async function fetchCurrentUser(token) {
  const response = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error('Token invalid');
  return response.json();
}
