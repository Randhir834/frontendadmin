'use client';

import { useState, useEffect, useCallback } from 'react';

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const storedUser = localStorage.getItem('admin:user');
        const token = localStorage.getItem('admin:token');
        
        if (storedUser && token) {
          try {
            const userData = JSON.parse(storedUser);
            setUser(userData);
            setIsAuthenticated(true);
            // Set auth session if user is already logged in
            sessionStorage.setItem('admin:auth_session', 'active');
          } catch (parseError) {
            // Invalid stored user data - clear it
            localStorage.removeItem('admin:user');
            localStorage.removeItem('admin:token');
            localStorage.removeItem('admin:sessionToken');
            sessionStorage.removeItem('admin:auth_session');
            setUser(null);
            setIsAuthenticated(false);
          }
        } else {
          setUser(null);
          setIsAuthenticated(false);
        }
      } catch (error) {
        console.error('Auth initialization error:', error);
        setUser(null);
        setIsAuthenticated(false);
      } finally {
        setLoading(false);
      }
    };

    initAuth();
  }, []);

  const login = useCallback((userData: User, token: string, sessionToken?: string) => {
    localStorage.setItem('admin:token', token);
    localStorage.setItem('admin:user', JSON.stringify(userData));
    if (sessionToken) {
      localStorage.setItem('admin:sessionToken', sessionToken);
    }
    // Set auth session to prevent redirect loops
    sessionStorage.setItem('admin:auth_session', 'active');
    setUser(userData);
    setIsAuthenticated(true);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('admin:token');
    localStorage.removeItem('admin:user');
    localStorage.removeItem('admin:sessionToken');
    sessionStorage.removeItem('admin:auth_session');
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  return { user, loading, login, logout, isAuthenticated };
}
