import { Link } from 'react-router-dom';
import { FaSteam } from 'react-icons/fa';

/**
 * 로그인 페이지 컴포넌트입니다.
 * 사용자에게 Steam을 통한 로그인을 안내합니다.
 */
const Login = () => {

  const handleSteamLogin = () => {
    // 백엔드의 Steam 인증 라우트로 리디렉션합니다.
    // 이 URL은 실제 백엔드 구현에 따라 달라질 수 있습니다.
    window.location.href = `${import.meta.env.VITE_API_BASE_URL}/api/auth/steam/login`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-surface p-8 rounded-xl shadow-strong text-center">
        <h1 className="text-3xl font-bold mb-2 text-primary">로그인</h1>
        <p className="text-muted-foreground mb-8">계속하려면 Steam 계정으로 로그인하세요.</p>
        
        <button
          onClick={handleSteamLogin}
          className="w-full p-4 bg-[#1b2838] text-white rounded-md font-semibold flex items-center justify-center gap-3 transition-all duration-200 ease-in-out hover:bg-[#2c435d] hover:shadow-lg hover:shadow-black/30 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-surface focus:ring-white/50"
        >
          <FaSteam className="w-6 h-6" />
          <span>Steam으로 로그인</span>
        </button>

        <p className="text-center text-muted-foreground mt-6">
          GG-less에 처음이신가요? <Link to="/" className="text-accent hover:underline">메인으로 돌아가기</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;