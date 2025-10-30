import { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/shared/contexts/AuthContext';
import { User } from '@/features/profile/types';

/**
 * Steam 로그인 콜백을 처리하는 컴포넌트입니다.
 * URL에서 토큰과 사용자 정보를 파싱하여 로그인 상태를 업데이트하고,
 * 사용자를 메인 페이지로 리디렉션합니다.
 */
const SteamCallback = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    const accessToken = searchParams.get('accessToken');
    const refreshToken = searchParams.get('refreshToken');
    const userId = searchParams.get('userId');
    const steamId = searchParams.get('steamId');
    const userName = searchParams.get('userName');

    if (accessToken && refreshToken && userId && steamId && userName) {
      const user: User = {
        user_id: parseInt(userId, 10),
        steam_id: parseInt(steamId, 10),
        user_name: userName,
        // The following fields are not provided in the callback
        // and should be handled appropriately, maybe fetched later
        // or initialized with default values.
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      console.log({accessToken, refreshToken})
      login(user, accessToken, refreshToken)
        .then(() => {
          navigate('/');
        })
        .catch((err) => {
          console.error('Login failed during Steam callback', err);
          navigate('/login');
        });
    } else {
      // 토큰이나 사용자 정보가 없는 경우 에러 처리
      console.error("Steam callback is missing required parameters.");
      // 에러 페이지로 리디렉션하거나 로그인 페이지로 다시 보낼 수 있습니다.
      navigate('/login');
    }
  }, [searchParams, login, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <p className="text-lg text-text">로그인 처리 중...</p>
        <p className="text-muted-foreground">잠시만 기다려주세요.</p>
      </div>
    </div>
  );
};

export default SteamCallback;
