import { useEffect, useState, createContext, useContext, type ReactNode } from 'react';
import { setAccessToken as setApiAccessToken } from '@/api/client';
import type { User } from '@/types';

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isLoggedIn: boolean;
  login: (userData: User | null, token: string, refreshToken: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ACCESS_TOKEN_COOKIE = 'at';
const REFRESH_TOKEN_COOKIE = 'rt';
const cookieBaseOptions = 'path=/; SameSite=Lax';

const setCookie = (name: string, value: string, maxAgeSeconds?: number) => {
  if (typeof document === 'undefined') return;

  const encodedValue = encodeURIComponent(value);
  const maxAge = typeof maxAgeSeconds === 'number' ? `; Max-Age=${maxAgeSeconds}` : '';
  document.cookie = `${name}=${encodedValue}; ${cookieBaseOptions}${maxAge}`;
};

const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;

  const cookies = document.cookie ? document.cookie.split('; ') : [];
  for (const cookie of cookies) {
    const [key, ...rest] = cookie.split('=');
    if (key === name) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
};

const clearCookie = (name: string) => {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; Max-Age=0; path=/;`;
};

const decodeBase64Url = (value: string) => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? 0 : 4 - (normalized.length % 4);
  const padded = normalized + '='.repeat(padding);

  if (typeof globalThis.atob === 'function') {
    return globalThis.atob(padded);
  }

  const nodeBuffer = (globalThis as any).Buffer;
  if (typeof nodeBuffer === 'function') {
    return nodeBuffer.from(padded, 'base64').toString('utf-8');
  }

  throw new Error('Base64 decoding is not supported in this environment');
};

const extractUserFromToken = (token: string): User | null => {
  try {
    const [, payload] = token.split('.');
    if (!payload) return null;
    const json = decodeBase64Url(payload);
    const claims = JSON.parse(json) as {
      sub?: string;
      steamId?: number | string;
      userName?: string;
    };

    if (!claims || !claims.sub || !claims.userName) {
      return null;
    }

    const now = new Date().toISOString();
    return {
      user_id: Number(claims.sub),
      steam_id: Number(claims.steamId ?? 0),
      user_name: claims.userName,
      created_at: now,
      updated_at: now,
    };
  } catch (error) {
    console.warn('Failed to extract user from token', error);
    return null;
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessTokenState] = useState<string | null>(null);
  const [refreshToken, setRefreshTokenState] = useState<string | null>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    const cookieAccessToken = getCookie(ACCESS_TOKEN_COOKIE);
    const cookieRefreshToken = getCookie(REFRESH_TOKEN_COOKIE);

    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }

    if (cookieAccessToken) {
      setAccessTokenState(cookieAccessToken);
      setApiAccessToken(cookieAccessToken);

      if (!storedUser) {
        const derivedUser = extractUserFromToken(cookieAccessToken);
        if (derivedUser) {
          setUser(derivedUser);
          localStorage.setItem('user', JSON.stringify(derivedUser));
        }
      }
    }

    if (cookieRefreshToken) {
      setRefreshTokenState(cookieRefreshToken);
    }
  }, []);

  const login = (userData: User | null, token: string, refresh: string) => {
    let finalUser = userData;
    if (!finalUser) {
      finalUser = extractUserFromToken(token);
    }

    if (finalUser) {
      localStorage.setItem('user', JSON.stringify(finalUser));
      setUser(finalUser);
    } else {
      console.warn('Unable to determine user information during login');
    }

    setCookie(ACCESS_TOKEN_COOKIE, token);
    setCookie(REFRESH_TOKEN_COOKIE, refresh);

    setAccessTokenState(token);
    setRefreshTokenState(refresh);
    setApiAccessToken(token);
  };

  const logout = () => {
    localStorage.removeItem('user');
    setUser(null);

    clearCookie(ACCESS_TOKEN_COOKIE);
    clearCookie(REFRESH_TOKEN_COOKIE);

    setAccessTokenState(null);
    setRefreshTokenState(null);
    setApiAccessToken(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        refreshToken,
        isLoggedIn: Boolean(accessToken),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
