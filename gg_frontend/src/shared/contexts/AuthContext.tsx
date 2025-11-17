import { useEffect, useState, useCallback, createContext, useContext, type ReactNode } from 'react';
import { setAccessToken as setApiAccessToken } from '@/shared/api/client';
import type { User } from '@/features/profile/types';
import { userApi } from '@/features/profile/api/userApi';

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isLoggedIn: boolean;
  login: (userData: User | null, token: string, refreshToken: string) => Promise<void>;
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
    const initialize = async () => {
      const storedUserRaw =
        typeof window !== 'undefined' ? localStorage.getItem('user') : null;
      const cookieAccessToken = getCookie(ACCESS_TOKEN_COOKIE);
      const cookieRefreshToken = getCookie(REFRESH_TOKEN_COOKIE);

      if (cookieAccessToken) {
        setAccessTokenState(cookieAccessToken);
        setApiAccessToken(cookieAccessToken);
      }

      if (cookieRefreshToken) {
        setRefreshTokenState(cookieRefreshToken);
      }

      let resolvedUser: User | null = null;

      if (storedUserRaw) {
        try {
          resolvedUser = JSON.parse(storedUserRaw) as User;
        } catch (error) {
          console.warn('Failed to parse stored user', error);
        }
      }

      if (!resolvedUser && cookieAccessToken) {
        resolvedUser = extractUserFromToken(cookieAccessToken);
      }

      if (resolvedUser) {
        setUser(resolvedUser);
        localStorage.setItem('user', JSON.stringify(resolvedUser));

        // 프로필 이미지 가져오기 (중복 호출 방지)
        // - React StrictMode 개발 환경에서 마운트가 두 번 일어나면서 중복 호출될 수 있어
        //   전역 플래그와 로컬 저장 사용자에 avatarUrl 존재 여부로 가드합니다.
        if (cookieAccessToken) {
          const g = globalThis as any;
          const currentUserId = resolvedUser.user_id;
          const alreadyHasAvatar = Boolean((resolvedUser as any).avatarUrl);
          const fetchedForSameUser = g.__avatarFetchedForUserId === currentUserId;
          const fetchInProgress = g.__avatarFetchInProgress === true;

          if (!alreadyHasAvatar && !fetchedForSameUser && !fetchInProgress) {
            g.__avatarFetchInProgress = true;
            try {
              const avatarData = await userApi.getAvatar();
              const updatedUser = { ...resolvedUser, avatarUrl: avatarData.avatarUrl };
              setUser(updatedUser);
              localStorage.setItem('user', JSON.stringify(updatedUser));
              g.__avatarFetchedForUserId = currentUserId;
            } catch (error) {
              console.warn('Failed to fetch avatar:', error);
            } finally {
              g.__avatarFetchInProgress = false;
            }
          }
        }
      }

    };

    void initialize();
  }, []);

  const login = useCallback(
    async (userData: User | null, token: string, refresh: string) => {
      setCookie(ACCESS_TOKEN_COOKIE, token);
      setCookie(REFRESH_TOKEN_COOKIE, refresh);

      setAccessTokenState(token);
      setRefreshTokenState(refresh);
      setApiAccessToken(token);

      let finalUser = userData ?? extractUserFromToken(token);
      if (finalUser) {
        setUser(finalUser);
        localStorage.setItem('user', JSON.stringify(finalUser));

        // 라이브러리 동기화 트리거 (백그라운드)
        userApi.syncLibrary().catch((error) => {
          console.warn('Failed to sync library during login:', error);
        });
      } else {
        console.warn('Unable to determine user information during login');
      }
    },
    [],
  );

  const logout = useCallback(() => {
    localStorage.removeItem('user');
    setUser(null);

    clearCookie(ACCESS_TOKEN_COOKIE);
    clearCookie(REFRESH_TOKEN_COOKIE);

    setAccessTokenState(null);
    setRefreshTokenState(null);
    setApiAccessToken(null);
  }, []);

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
